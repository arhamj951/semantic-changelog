import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { ChangelogDraft, Provider } from '../types.js';

const DraftSchema = z.object({
  summary: z.string(),
  bullets: z.array(z.string()),
});

export interface AnthropicProviderOptions {
  /** An Anthropic client. Defaults to `new Anthropic()`, which reads ANTHROPIC_API_KEY or an `ant auth login` profile. */
  client?: Anthropic;
  /** Defaults to "claude-opus-5-5". */
  model?: string;
  /** Thinking effort. Changelog wording is a light task, so the default is "low". */
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  maxTokens?: number;
}

/**
 * Claude provider using structured outputs, so the reply is schema-valid JSON.
 * Import from "semantic-changelog/anthropic" (needs @anthropic-ai/sdk and zod installed).
 */
export function anthropicProvider(opts: AnthropicProviderOptions = {}): Provider {
  const client = opts.client ?? new Anthropic();
  return async ({ system, user, signal }): Promise<ChangelogDraft> => {
    const response = await client.messages.parse(
      {
        model: opts.model ?? 'claude-opus-5-5',
        max_tokens: opts.maxTokens ?? 2000,
        system,
        messages: [{ role: 'user', content: user }],
        output_config: { effort: opts.effort ?? 'low', format: zodOutputFormat(DraftSchema) },
      },
      { signal },
    );
    if (response.stop_reason === 'refusal') throw new Error('model declined the request');
    if (!response.parsed_output) throw new Error('model returned no structured output');
    return response.parsed_output;
  };
}

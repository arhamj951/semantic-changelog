# semantic-changelog

Turn two versions of a structured document into a short, human changelog.

You tell it which lists matter (steps, sections, plans, tasks) and which fields on them matter.
It works out exactly what was added, removed and changed, then has an LLM word that into a summary and a few bullets.
If the model fails, you still get a plain, deterministic changelog.

See it in an app: **[Release Notes Writer live demo](https://arhamj951.github.io/release-notes-writer/)**. I built this feature in production; this is a standalone rewrite from scratch.

```ts
import { diffDocuments, generateChangelog, toMarkdown } from 'semantic-changelog';
import { anthropicProvider } from 'semantic-changelog/anthropic';

const changes = diffDocuments(oldVersion, newVersion, [
  { name: 'step', items: (d) => d.steps, fields: ['title', 'body', 'owner'] },
]);

const notes = await generateChangelog(changes, {
  provider: anthropicProvider(),
  audience: 'the support team',
  subject: 'onboarding flow',
});

console.log(notes ?? toMarkdown(changes)); // null means "use the fallback"
```

## Why it's built this way

**The diff is code, not AI.** Finding what changed is a precise job, so it's done deterministically: items are matched by stable id (reordering is not a change), and only the fields you list are compared (dragging a box on a canvas is not a change). The model never has to spot differences itself, so it can't miss one or imagine one.

**The model only does the wording.** It gets a compact list like `CHANGED step "Verify email"  owner: Ops -> Support` and is told to describe only what's listed, without ids, field names or JSON.

**Failure is quiet and safe.** `generateChangelog` never throws. Timeouts, provider errors, refusals and malformed output all return `null`, and `toMarkdown()` gives you a no-AI changelog to use instead. Nothing changed? It returns early without calling the model at all.

**Prompts stay bounded.** Long values are clipped and the number of changes sent is capped (the rest are counted), so one huge field can't blow up a request.

## API

| Function | What it does |
|---|---|
| `diffDocuments(before, after, collections)` | Returns a `ChangeSet`: `changes`, `stats`, `isEmpty`, `warnings` (duplicate or missing ids). |
| `generateChangelog(changeSet, { provider, audience?, subject?, maxBullets?, timeoutMs?, onError? })` | Model-worded `{ summary, bullets, source }`, or `null`. |
| `toMarkdown(changeSet)` | Deterministic markdown fallback. |
| `buildPrompt(changeSet, options)` | The exact `{ system, user }` sent to the model, for inspection or your own client. |
| `draftToMarkdown(draft)` | Render a draft as markdown. |
| `htmlToText(html)` | Clean rich-text HTML fields before diffing them. |

A collection spec is `{ name, items(doc), fields, id?(item), label?(item) }`. Fields accept dot paths like `meta.owner`. `id` defaults to `item.id`, `label` to `title`, `name` or `label`.

## Providers

A provider is any function `({ system, user, signal }) => Promise<string | { summary, bullets }>`. Text replies have their JSON extracted (code fences and chatter are fine) and validated.

`semantic-changelog/anthropic` ships a Claude provider that uses structured outputs, so replies are schema-valid. Install the optional peers first:

```sh
npm i semantic-changelog @anthropic-ai/sdk zod
```

It reads `ANTHROPIC_API_KEY` (or an `ant auth login` profile). Options: `client`, `model` (default `claude-opus-5-5`), `effort` (default `low`), `maxTokens`.

Using another model is a few lines: call it with `system` and `user`, pass `signal` through, and return its text.

## Try it

```sh
npm install
npm test
npm run example   # offline, uses a fake model
```

## License

MIT

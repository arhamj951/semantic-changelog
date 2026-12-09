import { describe, expect, it, vi } from 'vitest';
import { buildPrompt, diffDocuments, extractJson, generateChangelog, htmlToText, toMarkdown, type CollectionSpec, type Provider } from '../src/index.js';

type Doc = { items: { id: string; title: string; price?: number }[] };
const spec: CollectionSpec<Doc> = { name: 'plan', items: (d) => d.items, fields: ['title', 'price'] };
const set = diffDocuments<Doc>({ items: [{ id: 'p', title: 'Pro', price: 10 }] }, { items: [{ id: 'p', title: 'Pro', price: 12 }, { id: 't', title: 'Team' }] }, [spec]);

describe('buildPrompt', () => {
  it('lists every change in plain lines and forbids invention', () => {
    const { system, user } = buildPrompt(set, { audience: 'customers', subject: 'pricing page' });
    expect(system).toContain('Never invent');
    expect(system).toContain('customers');
    expect(user).toContain('ADDED plan "Team"');
    expect(user).toContain('price: 10 -> 12');
  });

  it('caps the number of changes sent and says how many were hidden', () => {
    const { user } = buildPrompt(set, { maxChanges: 1 });
    expect(user).toContain('(+1 more changes not listed)');
  });
});

describe('generateChangelog', () => {
  it('returns a validated draft from raw model text, even inside a code fence', async () => {
    const provider: Provider = async () => 'Sure!\n```json\n{"summary":"Pro costs more; Team is new.","bullets":["- Pro now $12","Team plan added"]}\n```';
    const out = await generateChangelog(set, { provider });
    expect(out).toEqual({ summary: 'Pro costs more; Team is new.', bullets: ['Pro now $12', 'Team plan added'], source: 'model' });
  });

  it('accepts an already-parsed draft and trims to maxBullets', async () => {
    const provider: Provider = async () => ({ summary: 'S', bullets: ['a', 'b', 'c'] });
    expect((await generateChangelog(set, { provider, maxBullets: 2 }))?.bullets).toEqual(['a', 'b']);
  });

  it('never calls the model when nothing changed', async () => {
    const provider = vi.fn<Provider>();
    const empty = diffDocuments<Doc>({ items: [] }, { items: [] }, [spec]);
    expect(await generateChangelog(empty, { provider })).toMatchObject({ source: 'empty' });
    expect(provider).not.toHaveBeenCalled();
  });

  it('returns null (not a throw) on bad output, provider errors and timeouts', async () => {
    const onError = vi.fn();
    expect(await generateChangelog(set, { provider: async () => 'no json here', onError })).toBeNull();
    expect(await generateChangelog(set, { provider: async () => '{"summary":5}', onError })).toBeNull();
    expect(await generateChangelog(set, { provider: async () => { throw new Error('503'); }, onError })).toBeNull();
    const slow: Provider = ({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
    expect(await generateChangelog(set, { provider: slow, timeoutMs: 20, onError })).toBeNull();
    expect(onError).toHaveBeenCalledTimes(4);
  });
});

describe('helpers', () => {
  it('extractJson finds the object in chatter', () => {
    expect(extractJson('here you go: {"a":1} thanks')).toEqual({ a: 1 });
  });
  it('toMarkdown gives a deterministic fallback', () => {
    expect(toMarkdown(set)).toBe('- Updated plan **Pro** (price: 10 → 12)\n- Added plan **Team**');
  });
  it('htmlToText makes release-note HTML readable', () => {
    expect(htmlToText('<p>New <b>Team</b> plan &amp; more</p><ul><li>Faster</li><li>Cheaper</li></ul>')).toBe('New Team plan & more\n\n- Faster\n- Cheaper');
  });
});

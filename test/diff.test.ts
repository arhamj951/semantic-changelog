import { describe, expect, it } from 'vitest';
import { diffDocuments, stableStringify, type CollectionSpec } from '../src/index.js';

type Doc = { steps: { id: string; title: string; body?: string; x?: number; meta?: { owner?: string } }[] };
const steps: CollectionSpec<Doc> = { name: 'step', items: (d) => d.steps, fields: ['title', 'body', 'meta.owner'] };

describe('diffDocuments', () => {
  it('detects added, removed and changed items by id', () => {
    const before: Doc = { steps: [{ id: 'a', title: 'Sign up' }, { id: 'b', title: 'Verify email' }] };
    const after: Doc = { steps: [{ id: 'a', title: 'Create account' }, { id: 'c', title: 'Pick a plan' }] };
    const set = diffDocuments(before, after, [steps]);
    expect(set.stats).toEqual({ added: 1, removed: 1, changed: 1 });
    const changed = set.changes.find((c) => c.kind === 'changed');
    expect(changed).toMatchObject({ id: 'a', label: 'Create account', fields: [{ field: 'title', before: 'Sign up', after: 'Create account' }] });
  });

  it('ignores fields that are not listed (layout, colours)', () => {
    const set = diffDocuments({ steps: [{ id: 'a', title: 'A', x: 10 }] }, { steps: [{ id: 'a', title: 'A', x: 999 }] }, [steps]);
    expect(set.isEmpty).toBe(true);
  });

  it('survives reordering: matching is by id, not position', () => {
    const a = [{ id: '1', title: 'One' }, { id: '2', title: 'Two' }];
    const set = diffDocuments({ steps: a }, { steps: [...a].reverse() }, [steps]);
    expect(set.isEmpty).toBe(true);
  });

  it('compares nested fields via dot paths', () => {
    const set = diffDocuments({ steps: [{ id: 'a', title: 'A', meta: { owner: 'Sam' } }] }, { steps: [{ id: 'a', title: 'A', meta: { owner: 'Ana' } }] }, [steps]);
    expect(set.changes[0]).toMatchObject({ kind: 'changed', fields: [{ field: 'meta.owner', before: 'Sam', after: 'Ana' }] });
  });

  it('warns about duplicate and missing ids instead of throwing', () => {
    const set = diffDocuments({ steps: [] }, { steps: [{ id: 'a', title: 'A' }, { id: 'a', title: 'B' }, { title: 'no id' } as any] }, [steps]);
    expect(set.warnings).toHaveLength(2);
    expect(set.stats.added).toBe(1);
  });

  it('handles missing collections as empty', () => {
    const set = diffDocuments({} as Doc, { steps: [{ id: 'a', title: 'A' }] }, [{ ...steps, items: (d) => d.steps }]);
    expect(set.stats.added).toBe(1);
  });
});

describe('stableStringify', () => {
  it('is key-order independent', () => {
    expect(stableStringify({ a: 1, b: { c: 2, d: 3 } })).toBe(stableStringify({ b: { d: 3, c: 2 }, a: 1 }));
  });
});

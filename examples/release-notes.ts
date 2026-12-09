/**
 * Run: npm run example
 * Uses a fake provider so it works offline. Swap in anthropicProvider() for real wording.
 */
import { diffDocuments, draftToMarkdown, generateChangelog, toMarkdown, type CollectionSpec, type Provider } from '../src/index.js';

type Checklist = { tasks: { id: string; title: string; owner?: string; due?: string; x: number; y: number }[] };

const before: Checklist = {
  tasks: [
    { id: 't1', title: 'Create account', owner: 'Ops', x: 0, y: 0 },
    { id: 't2', title: 'Send welcome email', owner: 'Ops', x: 200, y: 0 },
    { id: 't3', title: 'Book intro call', owner: 'Sales', x: 400, y: 0 },
  ],
};
const after: Checklist = {
  tasks: [
    { id: 't1', title: 'Create account', owner: 'Ops', x: 40, y: 80 }, // moved on the canvas only: ignored
    { id: 't2', title: 'Send welcome email', owner: 'Support', due: 'Day 1', x: 200, y: 0 },
    { id: 't4', title: 'Share the starter guide', owner: 'Support', x: 600, y: 0 },
  ],
};

const tasks: CollectionSpec<Checklist> = { name: 'task', items: (d) => d.tasks, fields: ['title', 'owner', 'due'] };
const changes = diffDocuments(before, after, [tasks]);

console.log('Deterministic fallback:\n' + toMarkdown(changes) + '\n');

const fakeModel: Provider = async ({ user }) => {
  console.log('--- what the model sees ---\n' + user + '\n---------------------------\n');
  return JSON.stringify({
    summary: 'Support now owns the welcome steps, and the intro call is gone.',
    bullets: ['Welcome email moves to Support and is due on day 1', 'New step: share the starter guide', 'Removed the intro call booking'],
  });
};

const draft = await generateChangelog(changes, { provider: fakeModel, audience: 'the onboarding team', subject: 'onboarding checklist' });
console.log('AI-worded changelog:\n' + (draft ? draftToMarkdown(draft) : toMarkdown(changes)));

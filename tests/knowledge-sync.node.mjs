import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KNOWLEDGE } from '../netlify/functions/lib/knowledge.mjs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const requiredFacts = [
  'Etnyre',
  'Siva Info',
  'American Chemical Society',
  'dhawanpranav02@gmail.com',
  '245 of 350',
  'Cybersecurity and Digital Forensics',
  'Naperville',
  '96.98% F1',
  '97.32% recall',
  '9,571 examples',
  '0.03160',
  '0.02939',
  'https://github.com/pranavdhawann/Final-Project-Group4',
  'https://github.com/pranavdhawann/spring-2026-group4'
];

test('knowledge base stays in sync with the page content', () => {
  for (const fact of requiredFacts) {
    assert.ok(html.includes(fact), `index.html no longer mentions "${fact}" — update this guard`);
    assert.ok(KNOWLEDGE.includes(fact), `knowledge base is missing "${fact}"`);
  }
});

test('knowledge base contains the verified career and education facts', () => {
  const verifiedFacts = [
    'Independent Contractor - AI',
    'AI Workplace Engineer Intern',
    'Lumina Datamatics | Chennai, India',
    'May 2020 to May 2024',
    'GPA 8.51/10.0',
    'GWU team capstone',
    'Greater Chicago Area',
    'December 7, 2026',
    'December 4, 2026',
    'autonomously resolved',
    '16% relative'
  ];

  for (const fact of verifiedFacts) {
    assert.ok(KNOWLEDGE.includes(fact), `knowledge base is missing verified fact: ${fact}`);
  }
});

test('chat uses the approved project evidence and avoids private or unsupported claims', () => {
  assert.doesNotMatch(KNOWLEDGE, /\b(?:founder|CEO|CTO|thesis|published paper|ONNX|SHAP|LIME)\b|\.pdf\b|98\.1%|54 entity|87%/i);
});

function currentRolesOnPage(pageHtml) {
  return pageHtml
    .split('class="timeline-item"')
    .slice(1)
    .filter((item) => item.includes('current-badge'))
    .map((item) => {
      const role = item.match(/<h3>([^<]+)</);
      const org = item.match(/<h4>([\s\S]+?)<\/h4>/);
      return {
        role: role ? role[1].trim() : null,
        org: org ? org[1].replace(/<[^>]+>/g, '').split('|')[0].trim() : null,
      };
    });
}

test('every role the page badges as Current is in the chat knowledge base', () => {
  const current = currentRolesOnPage(html);
  const roles = KNOWLEDGE.split('\n').filter(line => line.startsWith('CURRENT ROLE'));
  assert.equal(current.length, 2);
  assert.equal(roles.length, current.length);

  for (const { role, org } of current) {
    assert.ok(org, `a Current timeline item has no <h4> organisation: ${JSON.stringify({ role, org })}`);
    assert.ok(
      roles.some(line => line.includes(org) && line.includes(role)),
      `index.html advertises "${role} at ${org}" as a current role but the knowledge base never mentions "${org}" — the Ask Pranav bot will give a stale answer about what Pranav does now`
    );
  }
});

test('every section the chat can cite exists on the page', async () => {
  const { PAGE_SOURCES } = await import('../netlify/functions/lib/sources.mjs');
  for (const id of Object.keys(PAGE_SOURCES)) {
    assert.ok(html.includes(`id="${id}"`), `chat can cite #${id} but index.html has no element with that id`);
  }
});

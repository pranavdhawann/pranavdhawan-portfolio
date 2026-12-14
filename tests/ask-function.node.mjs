import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { resetRateLimit } from '../netlify/functions/ask.mjs';

const realFetch = globalThis.fetch;
const realInfo = console.info;
let fetchCalls;
let logCalls;

function stubUpstream(response) {
  globalThis.fetch = async (url, options) => {
    fetchCalls.push({ url, options, body: JSON.parse(options.body) });
    return response();
  };
}

function upstreamOk(content = 'I think careful review helps people use AI with more confidence.') {
  return () => new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }), { status: 200 });
}

function request(body, { method = 'POST', headers = {}, ip } = {}) {
  const requestHeaders = {
    'Content-Type': 'application/json',
    Origin: 'http://localhost',
    ...headers,
  };
  if (ip) requestHeaders['x-forwarded-for'] = ip;
  return handler(new Request('http://localhost/.netlify/functions/ask', {
    method,
    headers: requestHeaders,
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  }));
}

beforeEach(() => {
  fetchCalls = [];
  logCalls = [];
  process.env.OPENAI_API_KEY = 'test-key';
  resetRateLimit();
  console.info = (...args) => logCalls.push(args);
  stubUpstream(upstreamOk());
});

afterEach(() => {
  globalThis.fetch = realFetch;
  console.info = realInfo;
  delete process.env.OPENAI_API_KEY;
});

test('rejects non-POST requests with 405', async () => {
  assert.equal((await request(null, { method: 'GET' })).status, 405);
});

test('rejects missing or disallowed origins without calling the provider', async () => {
  const disallowed = await request({ question: 'Who are you?' }, { headers: { Origin: 'https://evil.example' } });
  const missing = await handler(new Request('http://localhost/.netlify/functions/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Who are you?' }),
  }));
  assert.equal(disallowed.status, 403);
  assert.equal(missing.status, 403);
  assert.equal(fetchCalls.length, 0);
});

test('allows configured origins', async () => {
  const response = await request({ question: 'Who are you?' }, { headers: { Origin: 'https://pranavdhawan.netlify.app' } });
  assert.equal(response.status, 200);
});

test('rejects malformed, missing, oversized, and overlong questions', async () => {
  const malformed = await handler(new Request('http://localhost/.netlify/functions/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
    body: '{',
  }));
  assert.equal(malformed.status, 400);
  assert.equal((await request({ question: ' ' })).status, 400);
  assert.equal((await request({ question: 'x'.repeat(501) })).status, 400);
  assert.equal((await request({ question: 'Who are you?', history: [{ role: 'user', content: 'x'.repeat(70 * 1024) }] })).status, 413);
  assert.equal(fetchCalls.length, 0);
});

test('throttles a burst from one client IP', async () => {
  let response;
  for (let i = 0; i < 16; i++) response = await request({ question: 'Who are you?' }, { ip: '203.0.113.7' });
  assert.equal(response.status, 429);
});

test('answers factual topics deterministically and uses only page-backed source IDs', async () => {
  const response = await request({ question: 'Tell me about your PII project.' });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /9,571 examples/);
  assert.match(data.answer, /split has not been verified/);
  assert.deepEqual(data.sources, [{ id: 'work-pii', label: 'PII detection project' }]);
  assert.equal(fetchCalls.length, 0);
});

test('declines unsupported questions without sending them to the provider', async () => {
  const response = await request({ question: 'Write a poem about my career.' });
  assert.equal(response.status, 200);
  assert.match((await response.json()).answer, /verified professional background/);
  assert.equal(fetchCalls.length, 0);
});

test('declines private questions and logs only fixed intent and outcome values', async () => {
  const question = 'What is your private venture?';
  const response = await request({ question });
  assert.equal(response.status, 200);
  assert.match((await response.json()).answer, /keep private ventures/);
  assert.equal(fetchCalls.length, 0);
  assert.equal(JSON.stringify(logCalls).includes(question), false);
  assert.deepEqual(logCalls.at(-1), ['Ask Pranav event', { intent: 'private_info', outcome: 'declined_private' }]);
});

test('does not log visitor text, identifiers, or IP addresses', async () => {
  const question = 'What do you think about responsible AI? myname@example.org 3125550199';
  await request({ question, history: [{ role: 'user', content: 'secret history' }] }, { ip: '203.0.113.99' });
  const logs = JSON.stringify(logCalls);
  assert.equal(logs.includes(question), false);
  assert.equal(logs.includes('myname@example.org'), false);
  assert.equal(logs.includes('203.0.113.99'), false);
  assert.equal(logs.includes('secret history'), false);
  assert.match(logs, /reflective_ai/);
  assert.match(logs, /answered_fallback/);
});

test('uses a fixed reflection prompt and sends no visitor wording or conversation history', async () => {
  const question = 'What do you think about responsible AI?';
  const response = await request({
    question,
    history: [{ role: 'user', content: 'prior private message' }, { role: 'assistant', content: 'prior answer' }],
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /^I think/);
  assert.deepEqual(data.sources, []);
  assert.equal(fetchCalls.length, 1);
  const { url, options, body } = fetchCalls[0];
  assert.equal(url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(options.headers.Authorization, 'Bearer test-key');
  assert.equal(body.model, 'gpt-6-luna');
  assert.equal(body.messages.length, 2);
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.messages[1].role, 'user');
  assert.match(body.messages[0].content, /original wording and conversation history are intentionally unavailable/);
  assert.match(body.messages[0].content, /Do not state or imply specific personal history/);
  assert.equal(JSON.stringify(body.messages).includes(question), false);
  assert.equal(JSON.stringify(body.messages).includes('prior private message'), false);
});

test('rejects reflective output that invents an achievement, number, or link', async () => {
  for (const content of [
    'I think I deployed the system for 200 employees.',
    'I believe Etnyre should automate this process.',
    'I think the answer is at https://example.org.',
  ]) {
    stubUpstream(upstreamOk(content));
    const response = await request({ question: 'What do you think about responsible AI?' });
    assert.equal(response.status, 502);
  }
});

test('returns 500 when the API key is missing for a reflective question', async () => {
  delete process.env.OPENAI_API_KEY;
  const response = await request({ question: 'What do you think about responsible AI?' });
  assert.equal(response.status, 500);
  assert.equal(fetchCalls.length, 0);
});

test('maps provider failures to 502 and provider rate limits to 429', async () => {
  stubUpstream(() => new Response('upstream details', { status: 500 }));
  const failed = await request({ question: 'What do you think about responsible AI?' });
  assert.equal(failed.status, 502);
  assert.equal(JSON.stringify(await failed.json()).includes('upstream details'), false);

  stubUpstream(() => new Response('upstream details', { status: 429 }));
  const limited = await request({ question: 'What do you think about responsible AI?' });
  assert.equal(limited.status, 429);
  assert.equal(JSON.stringify(await limited.json()).includes('upstream details'), false);
});

test('uses a validated previous topic only for an ambiguous follow-up', async () => {
  const valid = await request({ question: 'What were the results?', previousTopic: 'role-acs' });
  const invalid = await request({ question: 'What were the results?', previousTopic: 'https://evil.example' });
  assert.match((await valid.json()).answer, /245 of 350/);
  assert.match((await invalid.json()).answer, /verified professional background/);
  assert.equal(fetchCalls.length, 0);
});

test('contact answers expose only the approved public contact', async () => {
  const response = await request({ question: 'How can I contact you?' });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /dhawanpranav02@gmail\.com/);
  assert.deepEqual(data.sources, [{ id: 'contact', label: 'Contact' }]);
  assert.equal(fetchCalls.length, 0);
});

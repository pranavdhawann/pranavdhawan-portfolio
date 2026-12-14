import { ANSWERS, FALLBACKS, PRIVATE_ANSWER, UNSUPPORTED_ANSWER } from './lib/answers.mjs';
import { INTENTS, resolveIntent } from './lib/intents.mjs';
import { PAGE_SOURCES, sourcesFor, stripSourcesLine } from './lib/sources.mjs';
import { KNOWLEDGE } from './lib/knowledge.mjs';

const UPSTREAM_URL = 'https://api.openai.com/v1/chat/completions';
const MODEL = 'gpt-6-luna';
const MAX_QUESTION_LENGTH = 500;
const FRIENDLY_ERROR = "I couldn't answer right now — try again in a moment, or reach Pranav through the contact section.";

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://pranavdhawan.com,https://www.pranavdhawan.com,https://pranavdhawan.netlify.app')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;
const recentHits = new Map();

export const config = {
  path: '/.netlify/functions/ask',
  rateLimit: {
    windowLimit: 15,
    windowSize: 60,
    aggregateBy: ['ip'],
  },
};

const LOG_INTENTS = new Set(Object.values(INTENTS));
const LOG_OUTCOMES = new Set([
  'answered_deterministic',
  'answered_fallback',
  'declined_private',
  'declined_unsupported',
  'invalid_request',
  'rejected',
  'rate_limited',
  'upstream_failed',
]);

// Application logs contain only these fixed enums. Never add visitor text,
// history, IP addresses, provider content, or generated identifiers here.
const logEvent = (intent, outcome) => console.info('Ask Pranav event', {
  intent: LOG_INTENTS.has(intent) ? intent : INTENTS.UNSUPPORTED,
  outcome: LOG_OUTCOMES.has(outcome) ? outcome : 'rejected',
});

const isAllowedOrigin = (request) => {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  try {
    return origin === new URL(request.url).origin;
  } catch {
    return false;
  }
};

const clientIp = (request) =>
  request.headers.get('x-nf-client-connection-ip') ||
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
  'unknown';

const isRateLimited = (ip) => {
  const now = Date.now();
  const hits = (recentHits.get(ip) || []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
  hits.push(now);
  recentHits.set(ip, hits);
  for (const [key, times] of recentHits) {
    if (key !== ip && times[times.length - 1] < now - RATE_LIMIT_WINDOW_MS) {
      recentHits.delete(key);
    }
  }
  return hits.length > RATE_LIMIT_MAX;
};

export const resetRateLimit = () => recentHits.clear();

const EMAIL = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi;
const PHONE = /(?:\+?\d[\s().-]*){9,14}\d/g;
const LINK = /(?:https?:\/\/|www\.|github\.com\/|linkedin\.com\/|pranavdhawan\.com\/)[^\s<>"']+/gi;
const FILE_LINK = /\b[\w.-]+\.pdf\b/i;
const PUBLIC_CONTACTS = new Set([
  ...(KNOWLEDGE.match(EMAIL) ?? []),
  ...(KNOWLEDGE.match(LINK) ?? []),
]);

const hasOnlyPublicContacts = (answer) => {
  for (const contact of [...answer.matchAll(EMAIL), ...answer.matchAll(LINK)]) {
    if (!PUBLIC_CONTACTS.has(contact[0].replace(/[.,;:!?)]+$/, ''))) return false;
  }
  return true;
};

const isSafeAnswer = (answer) => {
  if (!answer || answer.includes('```') || /^#{1,6}\s/m.test(answer)) return false;
  if (answer.match(PHONE) || FILE_LINK.test(answer) || !hasOnlyPublicContacts(answer)) return false;
  const sentences = answer.match(/[.!?](?:\s|$)/g) || [];
  return sentences.length <= 12;
};

const FALLBACK_OPENING = /^(?:I think|I believe|For me|My view is|I'd say|I’d say)\b/i;
const FALLBACK_CLAIM = /\b(?:built|developed|created|designed|implemented|deployed|led|managed|authored|launched|shipped|founded|improved|achieved|increased|reduced|resolved|processed|worked at|interned at|hired|promoted|won|published|production|award|patent|employer|internship|project)\b/i;
const FALLBACK_PROPER_NOUN = /\b(?:Pranav|Etnyre|Siva|ACS|American Chemical Society|HCLTech|Lumina|Copilot|Microsoft|DeBERTa|GWU|George Washington|Manipal|SideQuest)\b/i;

const isSafeFallback = (answer) => {
  if (!isSafeAnswer(answer) || !FALLBACK_OPENING.test(answer)) return false;
  if (/\d|%|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)\b/i.test(answer)) return false;
  if (FALLBACK_CLAIM.test(answer) || FALLBACK_PROPER_NOUN.test(answer)) return false;
  if (/\b(?:SOURCES:|https?:|www\.|@|email|phone|address)\b/i.test(answer)) return false;
  return true;
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const MAX_BODY_BYTES = 64 * 1024;
const UPSTREAM_TIMEOUT_MS = 30_000;

const getPreviousTopic = (value) =>
  typeof value === 'string' && Object.hasOwn(PAGE_SOURCES, value) ? value : undefined;

const systemPromptFor = (fallback) => `You are writing a short first-person reflective reply for Pranav Dhawan's professional portfolio.
The visitor's original wording and conversation history are intentionally unavailable. Reply only to the fixed topic prompt provided. Use only this verified professional context: ${fallback.context}
Do not state or imply specific personal history, achievements, employers, dates, numbers, credentials, adoption, deployment, or outcomes. Do not mention names, sources, links, contact details, private work, or make up biographical facts. Phrase the answer as a general personal perspective, not as a claim about something Pranav did.
Return one or two short sentences of plain text, warm and conversational, starting with "I think", "I believe", "For me", "My view is", or "I'd say". No headings, bullets, markdown, or SOURCES line.`;

export default async function handler(request) {
  if (request.method !== 'POST') {
    logEvent(INTENTS.UNSUPPORTED, 'invalid_request');
    return json({ error: 'Method not allowed.' }, 405);
  }

  if (!isAllowedOrigin(request)) {
    logEvent(INTENTS.UNSUPPORTED, 'rejected');
    return json({ error: 'Forbidden.' }, 403);
  }

  if (isRateLimited(clientIp(request))) {
    logEvent(INTENTS.UNSUPPORTED, 'rate_limited');
    return json({ error: "I'm getting a lot of questions right now — give it a few seconds and ask again." }, 429);
  }

  let payload;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      logEvent(INTENTS.UNSUPPORTED, 'invalid_request');
      return json({ error: 'Payload too large.' }, 413);
    }
    payload = JSON.parse(raw);
  } catch {
    logEvent(INTENTS.UNSUPPORTED, 'invalid_request');
    return json({ error: 'Invalid JSON body.' }, 400);
  }

  const question = typeof payload?.question === 'string' ? payload.question.trim() : '';
  if (!question || question.length > MAX_QUESTION_LENGTH) {
    logEvent(INTENTS.UNSUPPORTED, 'invalid_request');
    return json({ error: question ? `Questions are limited to ${MAX_QUESTION_LENGTH} characters.` : 'Question is required.' }, 400);
  }

  const intent = resolveIntent(question, getPreviousTopic(payload.previousTopic));

  if (intent === INTENTS.PRIVATE) {
    logEvent(intent, 'declined_private');
    return json({ answer: PRIVATE_ANSWER, sources: [] });
  }

  if (intent === INTENTS.UNSUPPORTED) {
    logEvent(intent, 'declined_unsupported');
    return json({ answer: UNSUPPORTED_ANSWER, sources: [] });
  }

  const deterministic = ANSWERS[intent];
  if (deterministic) {
    if (!isSafeAnswer(deterministic.answer)) {
      logEvent(intent, 'rejected');
      return json({ error: FRIENDLY_ERROR }, 502);
    }
    logEvent(intent, 'answered_deterministic');
    return json({ answer: deterministic.answer, sources: sourcesFor(deterministic.sourceIds) });
  }

  const fallback = FALLBACKS[intent];
  if (!fallback) {
    logEvent(INTENTS.UNSUPPORTED, 'declined_unsupported');
    return json({ answer: UNSUPPORTED_ANSWER, sources: [] });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    logEvent(intent, 'upstream_failed');
    return json({ error: FRIENDLY_ERROR }, 500);
  }

  let upstreamResponse;
  try {
    upstreamResponse = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: systemPromptFor(fallback) },
          { role: 'user', content: fallback.prompt },
        ],
        temperature: 0.4,
        reasoning_effort: 'none',
        max_completion_tokens: 180,
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    logEvent(intent, 'upstream_failed');
    return json({ error: FRIENDLY_ERROR }, 502);
  }

  if (upstreamResponse.status === 429) {
    logEvent(intent, 'rate_limited');
    return json({ error: "I'm getting a lot of questions right now — give it a few seconds and ask again." }, 429);
  }
  if (!upstreamResponse.ok) {
    logEvent(intent, 'upstream_failed');
    return json({ error: FRIENDLY_ERROR }, 502);
  }

  const data = await upstreamResponse.json().catch(() => null);
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  const answer = stripSourcesLine(typeof content === 'string' ? content : '');
  if (!answer || choice.finish_reason === 'length' || !isSafeFallback(answer)) {
    logEvent(intent, 'upstream_failed');
    return json({ error: FRIENDLY_ERROR }, 502);
  }

  logEvent(intent, 'answered_fallback');
  return json({ answer, sources: [] });
}

// Local concurrency simulation. Never contacts a real PDS or uses credentials.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createInboxHandler } from '../api/inbox.ts';

const originalFetch = globalThis.fetch;
let upstream = 0;
let active = 0;
let peak = 0;
globalThis.fetch = async () => {
  upstream++; active++; peak = Math.max(peak, active);
  await new Promise(resolve => setTimeout(resolve, 5));
  active--;
  return new Response(JSON.stringify({ feed: Array.from({ length: 50 }, (_, i) => ({
    post: { uri: `at://did:plc:author${i}/app.bsky.feed.post/test`,
      author: { did: `did:plc:author${i}` }, record: { text: 'Local load fixture' } },
  })) }), { status: 200 });
};

async function scenario(name, count, contexts, expectedCalls, expectedRejected = 0) {
  upstream = 0; active = 0; peak = 0;
  const backend = createInboxHandler();
  const began = performance.now();
  const codes = await Promise.all(Array.from({ length: count }, async (_, i) => {
    let code = 200;
    const res = { status(value) { code = value; return this; }, setHeader() {}, json() {} };
    await backend.handler({ method: 'POST', body: { pdsUrl: 'https://bsky.social', targetUnique: 40 },
      headers: { authorization: `Bearer local-fixture-${i % contexts}` } }, res);
    return code;
  }));
  const rejected = codes.filter(code => code === 503).length;
  assert.equal(upstream, expectedCalls);
  assert.equal(rejected, expectedRejected);
  assert.equal(codes.filter(code => code === 200).length, count - expectedRejected);
  assert.equal(backend.getStats().pending, 0);
  return { name, requests: count, contexts, success: count - rejected, rejected,
    upstreamCalls: upstream, peakUpstream: peak, durationMs: Math.round(performance.now() - began), cache: backend.getStats() };
}

try {
  const results = [];
  results.push(await scenario('same session burst', 1000, 1, 1));
  results.push(await scenario('isolated sessions burst', 400, 16, 16));
  results.push(await scenario('bounded overload', 128, 128, 64, 64));
  console.log(JSON.stringify({ mode: 'in-process mocked upstream; no network', results }, null, 2));
} finally { globalThis.fetch = originalFetch; }

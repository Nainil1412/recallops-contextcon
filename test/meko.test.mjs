import test from 'node:test';
import assert from 'node:assert/strict';
import { Meko } from '../src/meko.mjs';
test('SSE accepts CRLF delimiters split across transport chunks', async () => {
  const fetcher = async (url, request) => {
    const body = JSON.parse(request.body);
    return new Response(
      new ReadableStream({
        start(controller) {
          const frame = `data: ${JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { ok: true } })}\r\n\r\n`;
          for (const character of frame)
            controller.enqueue(new TextEncoder().encode(character));
          controller.close();
        },
      }),
      { headers: { 'content-type': 'text/event-stream' } },
    );
  };
  const meko = new Meko({ key: 'test', datapack: 'test', fetcher });
  assert.deepEqual(await meko.request('tools/list', {}), { ok: true });
});
test('nested live Meko result envelope is decoded', async () => {
  const meko = new Meko({ key: 'test', datapack: 'test' });
  meko.request = async () => ({
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          result: JSON.stringify({ conversation_id: 'abc' }),
        }),
      },
    ],
  });
  assert.deepEqual(await meko.call('conversation_create', {}), {
    conversation_id: 'abc',
  });
});
test('tool errors are not valid retrieval evidence', async () => {
  const meko = new Meko({ key: 'test', datapack: 'test' });
  meko.request = async () => ({ isError: true });
  await assert.rejects(meko.call('context_search', {}), /failed/);
});
test('streamable HTTP handles SSE frames without waiting for stream closure', async () => {
  const fetcher = async (url, request) => {
    const body = JSON.parse(request.body);
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              `event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { ok: true } })}\r\n\r\n`,
            ),
          );
        },
      }),
      { headers: { 'content-type': 'text/event-stream' } },
    );
  };
  const meko = new Meko({ key: 'test', datapack: 'test', fetcher });
  assert.deepEqual(await meko.request('tools/list', {}), { ok: true });
});
test('transport retries only pre-request connection timeouts and never ambiguous mutation failures', async () => {
  let calls = 0;
  const meko = new Meko({
    key: 'test',
    datapack: 'test',
    fetcher: async (url, request) => {
      calls++;
      if (calls === 1)
        throw Object.assign(new TypeError('fetch failed'), {
          cause: { code: 'UND_ERR_CONNECT_TIMEOUT' },
        });
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: JSON.parse(request.body).id,
          result: { ok: true },
        }),
      );
    },
  });
  assert.deepEqual(await meko.request('tools/call', { name: 'memory_add' }), {
    ok: true,
  });
  assert.equal(calls, 2);
  for (const code of [
    'UND_ERR_SOCKET',
    'UND_ERR_HEADERS_TIMEOUT',
    'ECONNRESET',
  ]) {
    let attempts = 0;
    const failing = new Meko({
      key: 'test',
      datapack: 'test',
      fetcher: async () => {
        attempts++;
        throw Object.assign(new TypeError('fetch failed'), { cause: { code } });
      },
    });
    await assert.rejects(failing.request('tools/call', { name: 'memory_add' }));
    assert.equal(attempts, 1);
  }
});
test('connection retry count is bounded', async () => {
  let attempts = 0;
  const meko = new Meko({
    key: 'test',
    datapack: 'test',
    fetcher: async () => {
      attempts++;
      throw Object.assign(new TypeError('fetch failed'), {
        cause: { code: 'UND_ERR_CONNECT_TIMEOUT' },
      });
    },
  });
  await assert.rejects(meko.request('tools/list', {}));
  assert.equal(attempts, 3);
});

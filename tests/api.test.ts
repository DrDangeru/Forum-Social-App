import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { ApiError, api, apiErrorMessage } from '../src/lib/api';

type FetchInput = RequestInfo | URL;
type FetchStub = typeof fetch;

interface RecordedCall {
  input: FetchInput;
  init: RequestInit;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain' }
  });
}

function mockFetch(t: TestContext, stub: FetchStub): RecordedCall[] {
  const calls: RecordedCall[] = [];
  t.mock.method(globalThis, 'fetch', (input: FetchInput, init?: RequestInit) => {
    calls.push({ input, init: init ?? {} });
    return stub(input, init);
  });
  return calls;
}

function pendingUntilAbort(t: TestContext): RecordedCall[] {
  return mockFetch(t, (_input, init) => {
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => {
      if (!signal) {
        reject(new Error('no signal passed to fetch'));
        return;
      }
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  });
}

test('GET returns parsed JSON and sends method, credentials, no body or headers', async (t) => {
  const calls = mockFetch(t, () => Promise.resolve(jsonResponse({ ok: true })));

  const data = await api.get('/api/example');

  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].input, '/api/example');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.credentials, 'include');
  assert.equal(calls[0].init.body, undefined);
  assert.equal(calls[0].init.headers, undefined);
});

test('JSON methods serialize the body and set the content-type header', async (t) => {
  const cases = [
    { method: 'POST', invoke: api.post },
    { method: 'PUT', invoke: api.put },
    { method: 'PATCH', invoke: api.patch },
    { method: 'DELETE', invoke: api.delete }
  ];

  for (const { method, invoke } of cases) {
    await t.test(method, async (sub) => {
      const calls = mockFetch(sub, () => Promise.resolve(jsonResponse({ ok: true })));

      await invoke('/api/example', { a: 1 });

      assert.equal(calls[0].init.method, method);
      assert.equal(calls[0].init.body, JSON.stringify({ a: 1 }));
      assert.deepEqual(calls[0].init.headers, { 'Content-Type': 'application/json' });
    });
  }
});

test('POST FormData passes the same object and sets no content-type header', async (t) => {
  const calls = mockFetch(t, () => Promise.resolve(jsonResponse({ ok: true })));
  const form = new FormData();
  form.append('field', 'value');

  await api.post('/api/upload', form);

  assert.equal(calls[0].init.body, form);
  assert.equal(calls[0].init.headers, undefined);
});

test('text/plain success response returns the raw text', async (t) => {
  mockFetch(t, () => Promise.resolve(textResponse('hello world')));

  const data = await api.get('/api/text');

  assert.equal(data, 'hello world');
});

test('empty 204 response returns undefined', async (t) => {
  mockFetch(t, () => Promise.resolve(new Response(null, { status: 204 })));

  const data = await api.get('/api/nothing');

  assert.equal(data, undefined);
});

test('JSON error rejects with ApiError preserving status, data and messages', async (t) => {
  mockFetch(t, () =>
    Promise.resolve(jsonResponse({ error: 'Not authenticated' }, 401))
  );

  const error = await api.get('/api/me').then(
    () => assert.fail('expected rejection'),
    (caught: unknown) => caught
  );

  assert.ok(error instanceof ApiError);
  assert.equal(error.name, 'ApiError');
  assert.equal(error.status, 401);
  assert.deepEqual(error.data, { error: 'Not authenticated' });
  assert.equal(error.serverMessage, 'Not authenticated');
  assert.equal(error.message, 'Not authenticated');
});

test('plain-text error falls back to generic message and keeps text data', async (t) => {
  mockFetch(t, () => Promise.resolve(textResponse('boom', 500)));

  const error = await api.get('/api/broken').then(
    () => assert.fail('expected rejection'),
    (caught: unknown) => caught
  );

  assert.ok(error instanceof ApiError);
  assert.equal(error.status, 500);
  assert.equal(error.data, 'boom');
  assert.equal(error.serverMessage, undefined);
  assert.equal(error.message, 'Request failed with status 500');
});

test('apiErrorMessage prefers the server message, otherwise the fallback', async (t) => {
  mockFetch(t, () =>
    Promise.resolve(jsonResponse({ error: 'Nope from server' }, 403))
  );

  const message = await api
    .get('/api/x')
    .then(() => 'no error', (error: unknown) => apiErrorMessage(error, 'fallback'));

  assert.equal(message, 'Nope from server');
  assert.equal(apiErrorMessage(new ApiError(500, 'text'), 'fallback'), 'fallback');
  assert.equal(apiErrorMessage(new ApiError(400, {}), 'fallback'), 'fallback');
  assert.equal(apiErrorMessage(new Error('generic'), 'fallback'), 'fallback');
  assert.equal(apiErrorMessage('string error', 'fallback'), 'fallback');
  assert.equal(apiErrorMessage(undefined, 'fallback'), 'fallback');
});

test('malformed application/json response rejects with SyntaxError', async (t) => {
  mockFetch(t, () =>
    Promise.resolve(
      new Response('this is not json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    )
  );

  await assert.rejects(api.get('/api/bad-json'), SyntaxError);
});

test('network errors from fetch propagate unchanged', async (t) => {
  const failure = new TypeError('fetch failed');
  mockFetch(t, () => Promise.reject(failure));

  await assert.rejects(api.get('/api/down'), (error: unknown) => {
    assert.equal(error, failure);
    return true;
  });
});

test('external AbortController aborts a pending request with the same reason', async (t) => {
  const calls = pendingUntilAbort(t);
  const controller = new AbortController();
  const reason = new Error('Cancelled');

  const promise = api.get('/api/slow', { signal: controller.signal });
  controller.abort(reason);

  await assert.rejects(promise, (error: unknown) => {
    assert.equal(error, reason);
    return true;
  });
  assert.equal(calls[0].init.signal?.aborted, true);
});

test('an already-aborted external signal rejects immediately', async (t) => {
  pendingUntilAbort(t);
  const controller = new AbortController();
  const reason = new Error('Already aborted');
  controller.abort(reason);

  await assert.rejects(api.get('/api/slow', { signal: controller.signal }), (error) => {
    assert.equal(error, reason);
    return true;
  });
});

test('timeoutMs wires AbortSignal.timeout into the fetch signal', async (t) => {
  const timeoutController = new AbortController();
  let timeoutArg: number | undefined;
  t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    timeoutArg = ms;
    return timeoutController.signal;
  });
  const calls = pendingUntilAbort(t);

  const promise = api.post('/api/slow', { a: 1 }, { timeoutMs: 30000 });
  assert.equal(timeoutArg, 30000);

  const reason = new DOMException('Timed out', 'TimeoutError');
  timeoutController.abort(reason);

  await assert.rejects(promise, (error: unknown) => {
    assert.equal(error, reason);
    return true;
  });
  assert.equal(calls[0].init.signal?.aborted, true);
});

test('non-positive or non-finite timeoutMs is ignored', async (t) => {
  let timeoutCalled = false;
  t.mock.method(AbortSignal, 'timeout', () => {
    timeoutCalled = true;
    return new AbortController().signal;
  });
  mockFetch(t, () => Promise.resolve(jsonResponse({ ok: true })));

  for (const invalidTimeout of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
    await api.get('/api/example', { timeoutMs: invalidTimeout });
  }

  assert.equal(timeoutCalled, false);
});

test('external signal and timeout each abort the combined signal', async (t) => {
  for (const source of ['external', 'timeout'] as const) {
    await t.test(source, async (sub) => {
      const timeoutController = new AbortController();
      const externalController = new AbortController();
      sub.mock.method(AbortSignal, 'timeout', () => timeoutController.signal);
      const calls = pendingUntilAbort(sub);

      const promise = api.get('/api/slow', {
        signal: externalController.signal,
        timeoutMs: 5000
      });

      const reason = new Error(`aborted by ${source}`);
      const active = source === 'external' ? externalController : timeoutController;
      const dormant = source === 'external' ? timeoutController : externalController;
      active.abort(reason);

      await assert.rejects(promise, (error: unknown) => {
        assert.equal(error, reason);
        return true;
      });
      const signal = calls[0].init.signal;
      assert.equal(signal?.aborted, true);
      assert.equal(signal?.reason, reason);
      assert.equal(dormant.signal.aborted, false);
    });
  }
});

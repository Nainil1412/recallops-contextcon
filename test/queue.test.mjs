import test from 'node:test';
import assert from 'node:assert/strict';
import { MutationQueue } from '../src/mutation-queue.mjs';
test('bounded mutation queue serializes writes and rejects overload explicitly', async () => {
  const queue = new MutationQueue({ capacity: 1 });
  const first = await queue.acquire();
  let entered = false;
  const second = queue.acquire().then((release) => {
    entered = true;
    return release;
  });
  await assert.rejects(queue.acquire(), /queue is full/);
  assert.equal(entered, false);
  first();
  const release = await second;
  assert.equal(entered, true);
  release();
  release();
  assert.equal(queue.busy, false);
});
test('timed-out waiters do not keep later requests blocked', async () => {
  const queue = new MutationQueue({ timeoutMs: 10 });
  const release = await queue.acquire();
  await assert.rejects(queue.acquire(), /timed out/);
  release();
  const next = await queue.acquire();
  next();
  assert.equal(queue.busy, false);
});

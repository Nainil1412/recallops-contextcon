import test from 'node:test';
import assert from 'node:assert/strict';
import { Auth, passwordRecord } from '../src/auth.mjs';
const account = (username, role, tenant) => ({
  username,
  role,
  tenant,
  ...passwordRecord('a-test-password-with-entropy'),
});
test('sessions expire, logout revokes them, and credentials are verified', () => {
  let now = 0;
  const auth = new Auth([account('reviewer', 'reviewer', 'A')], {
    now: () => now,
    ttl: 1000,
  });
  assert.throws(
    () => auth.login('reviewer', 'incorrect'),
    /Invalid credentials/,
  );
  const first = auth.login('reviewer', 'a-test-password-with-entropy');
  const req = { headers: { cookie: `recallops_session=${first.token}` } };
  assert.equal(auth.get(req).username, 'reviewer');
  assert.match(auth.cookie(first.token), /HttpOnly; SameSite=Strict/);
  now = 1001;
  assert.equal(auth.get(req), null);
  const second = auth.login('reviewer', 'a-test-password-with-entropy');
  req.headers.cookie = `recallops_session=${second.token}`;
  auth.logout(req);
  assert.equal(auth.get(req), null);
});
test('reviewer role and tenant are mandatory for approval authority', () => {
  const auth = new Auth([account('operator', 'operator', 'A')]);
  const memory = { tenant: 'A' };
  assert.throws(
    () => auth.requireReviewer({ role: 'operator', tenant: 'A' }, memory),
    /Reviewer permission/,
  );
  assert.throws(
    () => auth.requireReviewer({ role: 'reviewer', tenant: 'B' }, memory),
    /not found/,
  );
  assert.doesNotThrow(() =>
    auth.requireReviewer({ role: 'reviewer', tenant: 'A' }, memory),
  );
});
test('repeated invalid credentials are rate limited', () => {
  const auth = new Auth([account('operator', 'operator', 'A')]);
  for (let i = 0; i < 5; i++)
    assert.throws(
      () => auth.login('missing', 'bad', 'client'),
      /Invalid credentials/,
    );
  assert.throws(
    () => auth.login('operator', 'a-test-password-with-entropy', 'client'),
    /Too many/,
  );
});

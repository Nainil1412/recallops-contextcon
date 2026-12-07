import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
const html = await readFile(
  new URL('../public/index.html', import.meta.url),
  'utf8',
);
const code = await readFile(
  new URL('../public/app.js', import.meta.url),
  'utf8',
);
async function render(role) {
  const { window } = parseHTML(html);
  window.document.getElementById('custom-ticket').value =
    'private customer draft';
  window.document.getElementById('reviewer').value = 'private reviewer';
  const principal = role ? { username: role, role } : null;
  const calls = [];
  const state = {
    mode: 'offline',
    agentMode: 'local',
    principal,
    csrf: 'test',
    tickets: [],
    memories: [
      {
        id: 'm1',
        status: 'pending',
        issue: 'webhook',
        learnedFrom: 'CUSTOM-1',
        source: 'KB-101',
        version: '1',
        tenant: 'demo-studio',
        steps: ['Check the signature'],
      },
    ],
    runs: [
      {
        id: 'r1',
        ticket: { id: 'CUSTOM-1', text: '<script>alert(1)</script>' },
        status: 'proposed',
        issue: 'webhook',
        proposal: { source: 'KB-101', steps: ['Check the signature'] },
        usage: { input_tokens: 42, estimated: false },
        latencyMs: 10,
        trace: [],
      },
    ],
  };
  const fetch = async (path, options) => {
    calls.push({ path, options });
    return {
      ok: true,
      json: async () =>
        path === '/api/session' ? { authRequired: true, principal } : state,
    };
  };
  const context = vm.createContext({
    document: window.document,
    fetch,
    console,
  });
  vm.runInContext(code, context);
  await new Promise((resolve) => setImmediate(resolve));
  return { document: window.document, calls };
}
test('reviewers can inspect proposed steps and choose confirmation or rejection', async () => {
  const { document, calls } = await render('reviewer');
  assert.match(
    document.getElementById('decision').textContent,
    /Check the signature/,
  );
  const confirm = [...document.querySelectorAll('button')].find(
    (b) => b.textContent === 'Confirm resolution',
  );
  assert.ok(confirm);
  await confirm.onclick();
  assert.equal(
    calls.find((c) => c.path === '/api/confirm').options.method,
    'POST',
  );
  assert.ok(
    [...document.querySelectorAll('button')].some(
      (b) => b.textContent === 'Reject learning',
    ),
  );
  assert.equal(document.querySelectorAll('#decision script').length, 0);
});
test('operators see proposed evidence without approval controls', async () => {
  const { document } = await render('operator');
  assert.match(
    document.getElementById('decision').textContent,
    /Check the signature/,
  );
  assert.equal(
    [...document.querySelectorAll('button')].some((b) =>
      /Confirm resolution|Reject learning|Escalate this proposal/.test(
        b.textContent,
      ),
    ),
    false,
  );
});
test('signed-out workspace hides and clears private evidence', async () => {
  const { document } = await render(null);
  assert.equal(document.getElementById('login-panel').hidden, false);
  assert.equal(document.getElementById('decision').textContent, '');
  assert.ok(document.body.classList.contains('signed-out'));
  assert.equal(document.getElementById('custom-ticket').value, '');
  assert.equal(document.getElementById('reviewer').value, '');
});

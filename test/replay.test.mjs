import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
test('recorded replay compares the same ticket and exposes actual sanitized trace events', async () => {
  const root = new URL('../docs/replay/', import.meta.url);
  const { window } = parseHTML(
    await readFile(new URL('index.html', root), 'utf8'),
  );
  const context = vm.createContext({ window, document: window.document });
  vm.runInContext(await readFile(new URL('data.js', root), 'utf8'), context);
  vm.runInContext(await readFile(new URL('app.js', root), 'utf8'), context);
  const select = window.document.getElementById('ticket');
  const option = [...select.children].find((o) => o.value === 'T-1007');
  option.setAttribute('selected', '');
  select.onchange();
  assert.match(
    window.document.getElementById('result').textContent,
    /FULL SOURCE CONTEXT/,
  );
  const before = window.document.getElementById('ticket-text').textContent;
  const base = window.document.querySelector('input[value="baseline"]');
  const shared = window.document.querySelector('input[value="shared"]');
  base.removeAttribute('checked');
  shared.setAttribute('checked', '');
  shared.onchange();
  assert.equal(
    window.document.getElementById('ticket-text').textContent,
    before,
  );
  assert.match(
    window.document.getElementById('result').textContent,
    /VERIFIED MEMORY REUSED|REVIEWED MEMORY USED/,
  );
  assert.ok(window.document.querySelectorAll('#result details').length >= 5);
  assert.match(
    window.document.body.textContent,
    /Recorded v0.1.2 rules-mode benchmark|Final acceptance guard replayed/,
  );
});

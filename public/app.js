let state;
let selected;
let working = false;
const $ = (id) => document.getElementById(id);
const node = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
};
async function refresh() {
  const session = await (await fetch('/api/session')).json();
  document.body.classList.toggle(
    'signed-out',
    session.authRequired && !session.principal,
  );
  $('login-panel').hidden = !(session.authRequired && !session.principal);
  $('logout').hidden = !session.principal;
  if (session.authRequired && !session.principal) {
    state = undefined;
    $('decision').replaceChildren();
    $('memories').replaceChildren();
    $('runs').replaceChildren();
    $('ticket').replaceChildren();
    $('custom-ticket').value = '';
    $('reviewer').value = '';
    $('reviewer').readOnly = false;
    for (const id of ['resolved', 'reused', 'approved'])
      $(id).textContent = '0';
    $('notice').textContent = '';
    selected = undefined;
    return;
  }
  const r = await fetch('/api/state');
  if (!r.ok) throw new Error('Could not load workspace');
  state = await r.json();
  render();
}
async function action(path, body) {
  if (working) return;
  working = true;
  $('solve').disabled = true;
  $('notice').textContent = 'Working through the evidence…';
  try {
    const r = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-RecallOps-Token': state.csrf,
      },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) {
      if (r.status === 401) await refresh();
      throw new Error(data.error);
    }
    if (path === '/api/solve') selected = data.id;
    await refresh();
    $('notice').textContent =
      path === '/api/approve'
        ? 'Fix approved. Another ticket can now reuse this learning.'
        : path === '/api/revoke'
          ? 'Memory revoked. Future resolutions will reject it.'
          : path === '/api/reject-resolution'
            ? 'Proposal escalated for further human review.'
            : path === '/api/reject'
              ? 'Learning rejected. The ticket requires further review.'
              : path === '/api/confirm'
                ? 'Resolution confirmed by the reviewer.'
                : path === '/api/correct'
                  ? 'Correction recorded. Inspect the learning before approving it for reuse.'
                  : data.status === 'proposed'
                    ? 'Proposal ready. A reviewer must confirm the resolution.'
                    : 'Review complete. Follow the evidence below.';
  } catch (e) {
    $('notice').textContent = e.message;
  } finally {
    working = false;
    $('solve').disabled = false;
  }
}
function render() {
  $('mode').textContent =
    state.mode === 'live'
      ? 'MEKO CONNECTED · FREE MODE'
      : 'OFFLINE FIXTURE · NO MEKO';
  if (state.agentMode === 'local') $('mode').textContent += ' · LOCAL AI';
  $('agent-kind').textContent =
    state.agentMode === 'local'
      ? 'Free local model · measured usage'
      : 'Free deterministic rules';
  if (state.principal) {
    $('reviewer').value = state.principal.username;
    $('reviewer').readOnly = true;
  }
  const canReview = !state.principal || state.principal.role === 'reviewer';
  if (!$('ticket').options.length)
    for (const t of state.tickets) {
      const o = node('option', `${t.id} · ${t.text}`);
      o.value = t.id;
      $('ticket').append(o);
    }
  $('resolved').textContent = state.runs.filter(
    (r) => r.status === 'resolved',
  ).length;
  $('reused').textContent = state.runs.filter((r) => r.reused).length;
  $('approved').textContent = state.memories.filter(
    (m) => m.status === 'approved',
  ).length;
  $('runs').replaceChildren();
  for (const r of state.runs.slice(-8).reverse()) {
    const b = node('button', undefined, 'run-button');
    b.append(
      node('span', `${r.ticket.id} · ${r.issue}`),
      node(
        'small',
        `${r.status.toUpperCase()}${r.reused ? ' · MEMORY REUSED' : ''}`,
      ),
    );
    b.onclick = () => {
      selected = r.id;
      renderDecision();
    };
    $('runs').append(b);
  }
  if (!state.runs.length)
    $('runs').append(node('p', 'Your first resolution starts here.', 'empty'));
  $('memory-count').textContent = `${state.memories.length} LEARNINGS`;
  $('memories').replaceChildren();
  for (const m of state.memories.slice().reverse()) {
    const card = node('article', undefined, 'memory-card');
    card.append(
      node('span', m.status.toUpperCase(), `pill ${m.status}`),
      node('h3', m.issue[0].toUpperCase() + m.issue.slice(1) + ' resolution'),
      node(
        'p',
        `Learned from ${m.learnedFrom} · ${m.source}\nVersion ${m.version} · ${m.tenant}`,
      ),
      node('p', m.steps.join(' ')),
    );
    if (m.status === 'pending' && canReview) {
      const b = node('button', 'Confirm resolution and approve learning');
      b.onclick = () => {
        if (!$('reviewer').value.trim()) {
          $('notice').textContent = 'Enter the reviewer name before approving.';
          $('reviewer').focus();
          return;
        }
        action('/api/approve', { id: m.id, reviewer: $('reviewer').value });
      };
      card.append(b);
      const reason = node('textarea');
      reason.placeholder = 'Why is this learning incorrect?';
      reason.setAttribute('aria-label', 'Rejection reason');
      reason.maxLength = 400;
      const reject = node('button', 'Reject learning');
      reject.onclick = () =>
        action('/api/reject', {
          id: m.id,
          reviewer: $('reviewer').value,
          reason: reason.value,
        });
      card.append(reason, reject);
    }
    if (m.status === 'approved') {
      card.append(
        node(
          'p',
          `Approved by ${m.reviewer} · expires ${new Date(m.expiresAt).toLocaleDateString()}`,
        ),
      );
      const b = node('button', 'Revoke memory');
      b.disabled = !canReview;
      b.onclick = () => action('/api/revoke', { id: m.id });
      card.append(b);
    }
    $('memories').append(card);
  }
  if (!state.memories.length)
    $('memories').append(
      node('p', 'Resolve an issue to propose the first learning.', 'empty'),
    );
  renderDecision();
}
function renderDecision() {
  const r = state.runs.find((r) => r.id === selected) || state.runs.at(-1);
  if (!r) return;
  const root = $('decision');
  root.replaceChildren(
    node('h3', r.ticket.text, 'trace-title'),
    node(
      'span',
      `${r.ticket.id} · ${r.usage.estimated ? 'RULES FIXTURE' : 'LOCAL AI'} · ${r.status.toUpperCase()} · ${r.status !== 'resolved' ? 'HUMAN REVIEW REQUIRED' : r.reused ? 'REUSED VERIFIED FIX' : 'FIRST-PASS RESOLUTION'}`,
      'pill',
    ),
  );
  const resolution = node('div', undefined, 'resolution');
  resolution.append(
    node(
      'h3',
      ['resolved', 'proposed'].includes(r.status)
        ? `Source: ${r.proposal.source || 'No verified source'}`
        : 'No approved resolution — human review required',
    ),
  );
  const list = node('ol');
  if (['resolved', 'proposed'].includes(r.status))
    for (const s of r.proposal.steps) list.append(node('li', s));
  resolution.append(list);
  root.append(resolution);
  if (
    r.status === 'proposed' &&
    (!state.principal || state.principal.role === 'reviewer')
  ) {
    const confirm = node('button', 'Confirm resolution');
    confirm.onclick = () =>
      action('/api/confirm', { id: r.id, reviewer: $('reviewer').value });
    root.append(confirm);
    const reason = node('textarea');
    reason.placeholder = 'Why does this proposal need escalation?';
    reason.setAttribute('aria-label', 'Resolution rejection reason');
    reason.maxLength = 400;
    const reject = node('button', 'Escalate this proposal');
    reject.onclick = () =>
      action('/api/reject-resolution', {
        id: r.id,
        reviewer: $('reviewer').value,
        reason: reason.value,
      });
    root.append(reason, reject);
  }
  if (
    ['proposed', 'escalated'].includes(r.status) &&
    (!state.principal || state.principal.role === 'reviewer') &&
    (state.sources || []).length
  ) {
    const form = node('div', undefined, 'resolution');
    form.append(node('h3', 'Correct the diagnosis'));
    const source = node('select');
    source.setAttribute('aria-label', 'Correct source');
    const placeholder = node(
      'option',
      'Choose the current authoritative source',
    );
    placeholder.value = '';
    source.append(placeholder);
    for (const book of state.sources) {
      const option = node('option', `${book.id} · ${book.title}`);
      option.value = book.id;
      source.append(option);
    }
    const note = node('textarea');
    note.placeholder = 'Explain the evidence for your correction';
    note.maxLength = 400;
    note.setAttribute('aria-label', 'Correction evidence');
    const save = node('button', 'Record human correction');
    save.onclick = () =>
      action('/api/correct', {
        id: r.id,
        source: source.value,
        note: note.value,
        reviewer: $('reviewer').value,
      });
    form.append(source, note, save);
    root.append(form);
  }
  root.append(
    node(
      'p',
      `${r.latencyMs.toLocaleString()} ms end-to-end · ${r.usage.input_tokens.toLocaleString()} ${r.usage.estimated ? 'estimated input tokens (bytes ÷ 4; rules mode)' : 'measured local-model input tokens (no paid API)'}`,
      'description',
    ),
  );
  for (const t of r.trace) {
    const details = node('details', undefined, 'trace-item');
    details.append(node('summary', `${t.agent} / ${t.action}`));
    const d = t.detail;
    let text =
      t.action === 'Validate evidence'
        ? `${d.eligible.length} eligible · ${new Set([...d.rejected, ...(d.registryRejections || [])].map((item) => item.id)).size} rejected`
        : t.action === 'Decision'
          ? JSON.stringify(d.output)
          : d.reason
            ? d.reason
            : `Retrieved from ${d.backend}`;
    details.append(node('p', text), node('pre', JSON.stringify(d, null, 2)));
    root.append(details);
  }
}
$('solve').onclick = () =>
  action('/api/solve', {
    ticketId: $('ticket').value,
    shared: $('shared').checked,
    text: $('custom-ticket').value.trim() || undefined,
  });
$('logout').onclick = async () => {
  await action('/api/logout', {});
};
$('login-form').onsubmit = async (event) => {
  event.preventDefault();
  try {
    const r = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: $('username').value,
        password: $('password').value,
      }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    $('password').value = '';
    $('login-error').textContent = '';
    await refresh();
  } catch (error) {
    $('login-error').textContent = error.message;
  }
};
refresh().catch((e) => ($('notice').textContent = e.message));

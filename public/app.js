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
    if (!r.ok) throw new Error(data.error);
    if (path === '/api/solve') selected = data.id;
    await refresh();
    $('notice').textContent =
      path === '/api/approve'
        ? 'Fix approved. Another ticket can now reuse this learning.'
        : path === '/api/revoke'
          ? 'Memory revoked. Future resolutions will reject it.'
          : 'Resolution complete. Follow the evidence below.';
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
      node('small', r.reused ? '↗ MEMORY REUSED' : r.status.toUpperCase()),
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
    if (m.status === 'pending') {
      const b = node('button', 'Approve for reuse');
      b.onclick = () => {
        if (!$('reviewer').value.trim()) {
          $('notice').textContent = 'Enter the reviewer name before approving.';
          $('reviewer').focus();
          return;
        }
        action('/api/approve', { id: m.id, reviewer: $('reviewer').value });
      };
      card.append(b);
    }
    if (m.status === 'approved') {
      card.append(
        node(
          'p',
          `Approved by ${m.reviewer} · expires ${new Date(m.expiresAt).toLocaleDateString()}`,
        ),
      );
      const b = node('button', 'Revoke memory');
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
      `${r.ticket.id} · ${r.status.toUpperCase()} · ${r.status !== 'resolved' ? 'HUMAN REVIEW REQUIRED' : r.reused ? 'REUSED VERIFIED FIX' : 'FIRST-PASS RESOLUTION'}`,
      'pill',
    ),
  );
  const resolution = node('div', undefined, 'resolution');
  resolution.append(
    node(
      'h3',
      r.status === 'resolved'
        ? `Source: ${r.proposal.source || 'No verified source'}`
        : 'No approved resolution — human review required',
    ),
  );
  const list = node('ol');
  if (r.status === 'resolved')
    for (const s of r.proposal.steps) list.append(node('li', s));
  resolution.append(list);
  root.append(resolution);
  root.append(
    node(
      'p',
      `${r.latencyMs.toLocaleString()} ms end-to-end · ${r.usage.input_tokens.toLocaleString()} estimated input tokens (bytes ÷ 4; no model API used)`,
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
  });
refresh().catch((e) => ($('notice').textContent = e.message));

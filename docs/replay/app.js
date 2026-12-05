const { report, traces } = window.REPLAY;
const $ = (id) => document.getElementById(id);
const node = (tag, text) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
const ids = [...new Set(traces.map((r) => r.ticket.id))].sort();
for (const id of ids) {
  const option = node('option', id);
  option.value = id;
  $('ticket').append(option);
}
function render() {
  const shared =
    document.querySelector('input[name="arm"]:checked').value === 'shared';
  const run = traces.find(
    (r) => r.ticket.id === ($('ticket').value || ids[0]) && r.shared === shared,
  );
  if (!run) return;
  $('ticket-text').textContent = run.ticket.text;
  const root = $('result');
  root.replaceChildren();
  const status = node(
    'span',
    run.reused
      ? 'VERIFIED MEMORY REUSED'
      : shared
        ? 'NO ELIGIBLE MEMORY · SOURCE FALLBACK'
        : 'FULL SOURCE CONTEXT',
  );
  status.className = 'badge';
  root.append(status, node('h2', run.proposal.source + ' · ' + run.issue));
  const meta = node(
    'p',
    `${(run.latencyMs / 1000).toFixed(2)} s recorded task latency · ${run.usage.input_tokens} estimated input tokens`,
  );
  meta.className = 'meta';
  root.append(meta);
  const list = node('ol', '');
  for (const step of run.proposal.steps) list.append(node('li', step));
  root.append(list, node('h3', 'Decision trace'));
  for (const event of run.trace) {
    const details = node('details', '');
    details.append(
      node('summary', event.agent + ' / ' + event.action),
      node('pre', JSON.stringify(event.detail, null, 2)),
    );
    root.append(details);
  }
  root.append(
    node(
      'p',
      'Recorded ' +
        new Date(report.generatedAt).toISOString().slice(0, 10) +
        ' · Deterministic stages · Synthetic reviewer',
    ),
  );
}
$('ticket').onchange = render;
for (const input of document.querySelectorAll('input[name="arm"]'))
  input.onchange = render;
render();

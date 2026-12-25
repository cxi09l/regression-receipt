'use strict';
const byId = (id) => document.getElementById(id);
const runs = ['before', 'after'];
const values = ['expected', ...runs];
const form = byId('workspace');
const preview = byId('preview');
const feedback = byId('feedback');
const fields = ['title', 'command', ...values];
const statuses = {waiting:'Not compared', missing:'Not compared', match:'Matches', diff:'Differs'};
const normalize = (text) => text.replace(/\r\n?/g, '\n');

function readValue(id) {
  if (byId(`${id}-empty`).checked) return '';
  const text = normalize(byId(id).value);
  return text === '' ? null : text;
}

function firstDifference(expected, observed) {
  const wanted = Array.from(expected), actual = Array.from(observed);
  let line = 1, column = 1;
  for (let i = 0; i < Math.max(wanted.length, actual.length); i += 1) {
    if (wanted[i] !== actual[i]) {
      const end = wanted[i] === undefined ? ' (end of expected output)' : actual[i] === undefined ? ' (end of observed output)' : '';
      return `Line ${line}, character ${column}${end}`;
    }
    if (wanted[i] === '\n') { line += 1; column = 1; }
    else column += 1;
  }
  return 'None';
}

function compare(expected, observed) {
  if (expected === null) return ['waiting', 'Need expected output'];
  if (observed === null) return ['missing', 'Need observed output'];
  if (expected === observed) return ['match', 'None'];
  return ['diff', firstDifference(expected, observed)];
}

function overall(before, after) {
  if ([before, after].some((status) => status === 'missing' || status === 'waiting')) return ['Awaiting input', ''];
  if (before === 'diff' && after === 'match') return ['Before differs · after matches', 'good'];
  if (after === 'diff') return ['After still differs', 'bad'];
  return ['Both runs match', ''];
}

function fenced(text) {
  const ticks = (text.match(/`+/g) || []).reduce((max, run) => Math.max(max, run.length), 2);
  const fence = '`'.repeat(ticks + 1);
  return `${fence}\n${text}${text.endsWith('\n') ? '' : '\n'}${fence}`;
}
function section(label, text) {
  if (text === null) return `### ${label}\n\n_Not supplied_`;
  if (text === '') return `### ${label}\n\n_(intentionally empty)_`;
  const end = text.endsWith('\n') ? 'Yes' : 'No';
  return `### ${label}\n\n${fenced(text)}\n\nEnds with a newline: ${end}`;
}
function makeReport(data, result, comparisons) {
  const table = runs.map((id) => `| ${id === 'before' ? 'Before' : 'After'} | ${statuses[comparisons[id][0]]} | ${comparisons[id][1]} |`);
  const title = byId('title').value.trim();
  const command = normalize(byId('command').value);
  return [
    '# Regression receipt',
    ...(title ? [`**Check**\n\n${fenced(title)}`] : []),
    `**Comparison:** ${result}.`,
    'User-supplied outputs; this tool compares pasted text only. It does not run the check or verify either build.',
    ['| Run | Against expected | First difference |', '| --- | --- | --- |', ...table].join('\n'),
    ...(command ? [`### Command or manual steps\n\n${fenced(command)}`] : []),
    section('Expected output', data.expected), section('Before output', data.before), section('After output', data.after), '',
  ].join('\n\n');
}

function update() {
  const data = Object.fromEntries(values.map((id) => [id, readValue(id)]));
  for (const id of values) {
    byId(id).readOnly = byId(`${id}-empty`).checked;
    byId(`${id}-empty`).disabled = byId(id).value !== '';
  }
  const comparisons = Object.fromEntries(runs.map((id) => [id, compare(data.expected, data[id])]));
  for (const id of runs) {
    const [state, detail] = comparisons[id];
    byId(`${id}-status`).textContent = statuses[state];
    byId(`${id}-detail`).textContent = detail;
  }
  const [status, style] = overall(comparisons.before[0], comparisons.after[0]);
  const seal = byId('outcome');
  if (seal.textContent !== status) seal.textContent = status;
  seal.className = `seal ${style}`;
  const any = fields.some((id) => byId(id).value !== '') || values.some((id) => byId(`${id}-empty`).checked);
  preview.value = any ? makeReport(data, status, comparisons) : '';
  byId('copy').disabled = byId('download').disabled = !any;
  if (!any) preview.placeholder = 'Add one or more fields to see the report here.';
}
form.addEventListener('input', () => { feedback.textContent = ''; update(); });
form.addEventListener('submit', (event) => event.preventDefault());
byId('sample').addEventListener('click', () => {
  if (preview.value && !window.confirm('Replace the current fields with the example?')) return;
  form.reset();
  Object.entries({title:'Keep two decimal places on receipts',command:'Print a receipt for an item priced at 12.50.',expected:'Total: 12.50\n',before:'Total: 12.5\n',after:'Total: 12.50\n'}).forEach(([id, text]) => { byId(id).value = text; });
  update();
  feedback.textContent = 'Example loaded.';
});
byId('clear').addEventListener('click', () => {
  if (preview.value && !window.confirm('Clear all pasted evidence from this tab?')) return;
  form.reset(); update(); feedback.textContent = ''; byId('title').focus();
});
byId('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(preview.value); feedback.textContent = 'Copied the Markdown receipt.'; }
  catch { preview.focus(); preview.select(); feedback.textContent = 'Clipboard unavailable. The text is selected; copy it manually or use Download .md.'; }
});
byId('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([preview.value], {type:'text/markdown;charset=utf-8'}));
  const link = Object.assign(document.createElement('a'), {href:url, download:'regression-receipt.md'});
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  feedback.textContent = 'Downloaded the Markdown receipt.';
});
update();

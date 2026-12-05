const input = document.getElementById('input');
const output = document.getElementById('output');
const status = document.getElementById('status');
const compact = document.getElementById('compact');
const extraStyle = document.createElement('style');
extraStyle.textContent = '.output.notice{color:#f5c16c;font-family:Inter,system-ui,sans-serif;font-size:1rem}.status.warn{color:#f5c16c}';
document.head.appendChild(extraStyle);

const SAMPLE = `Sure! Here's the data you asked for:

\`\`\`json
{
  name: 'Jillali Sassi',
  role: "AI Video Editor",
  skills: ['video editing', 'python', 'prompt design',],
  available: True,
  rate_usd: 25,
  portfolio: None, // fill this in later
  links: [
    {label: 'github', url: "https://github.com/aeerisoma-cmyk",},
  ],
}
\`\`\`

Hope that helps! Let me know if you want it as YAML instead.`;

function run() {
  const text = input.value;
  if (!text.trim()) {
    output.textContent = 'Paste something first.';
    output.className = 'output error';
    status.textContent = '';
    return;
  }
  try {
    const obj = window.DeFluff.repair(text);
    output.textContent = JSON.stringify(obj, null, compact.checked ? 0 : 2);
    output.className = 'output';
    status.textContent = 'valid JSON ✓';
    status.className = 'status ok';
  } catch (e) {
    if (/no JSON object or array found/.test(e.message)) {
      output.textContent = 'No JSON found in this reply.\n\n' +
        'DeFluff cleans up JSON data (anything shaped like { ... } or [ ... ]) hidden inside an AI reply. ' +
        'Your text is plain prose, so there is nothing to extract.\n\n' +
        'To see it work, click "Load sample". Or ask your AI: "Answer only as JSON", then paste that reply here.';
      output.className = 'output notice';
      status.textContent = 'no JSON found';
      status.className = 'status warn';
    } else {
      output.textContent = 'Found something that looks like JSON, but it is too broken to repair.\n\n(' + e.message + ')';
      output.className = 'output error';
      status.textContent = 'not repairable';
      status.className = 'status err';
    }
  }
}

document.getElementById('defluff-btn').addEventListener('click', () => {
  run();
  // On phones the result pane sits below the button: bring it into view.
  output.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
compact.addEventListener('change', () => { if (!output.classList.contains('empty')) run(); });
input.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') run();
});

document.getElementById('sample-btn').addEventListener('click', () => {
  input.value = SAMPLE;
  run();
});

document.getElementById('clear-btn').addEventListener('click', () => {
  input.value = '';
  output.textContent = 'Your clean JSON appears here.';
  output.className = 'output empty';
  status.textContent = '';
  input.focus();
});

document.getElementById('copy-btn').addEventListener('click', async () => {
  if (output.classList.contains('empty') || output.classList.contains('error')) return;
  try {
    await navigator.clipboard.writeText(output.textContent);
    status.textContent = 'copied ✓';
    status.className = 'status ok';
  } catch (e) {
    const range = document.createRange();
    range.selectNodeContents(output);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('copy');
    sel.removeAllRanges();
    status.textContent = 'copied ✓';
    status.className = 'status ok';
  }
});


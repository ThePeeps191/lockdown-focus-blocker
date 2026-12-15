const $ = (id) => document.getElementById(id);
const send = (msg) => chrome.runtime.sendMessage(msg);

let minutes = 60;
let state = null;
let clockDelta = 0; // trusted time minus local time
let ticker = null;

function fmtDuration(m) {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${h}h ${String(mm).padStart(2, '0')}m`;
}
function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function setMinutes(m, fromInputs) {
  minutes = Math.max(0, Math.min(24 * 60, Math.round(m)));
  $('durLabel').textContent = fmtDuration(minutes);
  if (!fromInputs) {
    $('hours').value = Math.floor(minutes / 60);
    $('mins').value = minutes % 60;
  }
  document.querySelectorAll('#presets .chip').forEach((c) => c.classList.toggle('on', Number(c.dataset.m) === minutes));
  updateStartButton();
}

function updateStartButton() {
  const ok = minutes >= 1 && $('confirm').checked && state && state.incognitoAllowed;
  $('start').disabled = !ok;
}

function showError(text) {
  $('err').textContent = text;
  $('err').hidden = !text;
}

function render() {
  const active = state.session && state.session.active;
  $('idle').hidden = active;
  $('running').hidden = !active;
  $('status').textContent = active ? '' : 'Not running';
  const n = (state.lists.sites || []).length, g = (state.lists.games || []).length, c = (state.lists.custom || []).length;
  $('counts').textContent = `${n} sites · ${g} games` + (c ? ` · ${c} custom` : '');
  $('editLists').textContent = active ? 'Add sites' : 'Edit block list';

  if (!active) {
    $('incogWarn').hidden = !!state.incognitoAllowed;
    updateStartButton();
    clearInterval(ticker);
    return;
  }
  const { startTime, endTime } = state.session;
  const end = new Date(endTime - clockDelta);
  $('endsAt').textContent = `Unlocks at ${end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` +
    (end.toDateString() !== new Date().toDateString() ? ' tomorrow' : '');
  const update = () => {
    const now = Date.now() + clockDelta;
    $('remaining').textContent = fmtClock(endTime - now);
    $('progress').style.width = `${Math.min(100, ((now - startTime) / (endTime - startTime)) * 100)}%`;
    if (now >= endTime) setTimeout(refresh, 1500);
  };
  update();
  clearInterval(ticker);
  ticker = setInterval(update, 1000);
}

async function refresh() {
  state = await send({ type: 'getState' });
  clockDelta = state.now - Date.now();
  render();
}

document.querySelectorAll('#presets .chip').forEach((c) =>
  c.addEventListener('click', () => setMinutes(Number(c.dataset.m))));
['hours', 'mins'].forEach((id) => $(id).addEventListener('input', () => {
  const h = Math.max(0, Math.min(24, Number($('hours').value) || 0));
  const m = Math.max(0, Math.min(59, Number($('mins').value) || 0));
  setMinutes(h * 60 + m, true);
}));
$('confirm').addEventListener('change', updateStartButton);

$('start').addEventListener('click', async () => {
  showError('');
  $('start').disabled = true;
  $('start').textContent = 'Starting…';
  const res = await send({ type: 'start', minutes });
  $('start').textContent = 'Start lockdown';
  if (res && res.error) {
    showError(res.error === 'incognito' ? 'Turn on “Allow in Incognito” first.' : res.error);
    await refresh();
    return;
  }
  await refresh();
});

document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => {
  await send({ type: 'extend', minutes: Number(b.dataset.add) });
  await refresh();
}));

function customMsg(text, ok) {
  $('customMsg').textContent = text;
  $('customMsg').className = 'small ' + (ok ? 'ok' : 'bad');
}

async function addCustom(url) {
  const res = await send({ type: 'addCustom', url, wholeSite: true });
  if (res.error) { customMsg(res.error, false); return; }
  customMsg(`Blocked ${res.entry} completely.`, true);
  $('customInput').value = '';
  await refresh();
  setupCurrentTab();
}

$('customForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('customInput').value.trim()) addCustom($('customInput').value);
});

async function setupCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = '';
  try {
    const u = new URL(tab && tab.url);
    if (/^https?:$/.test(u.protocol)) host = u.hostname.replace(/^www\./, '');
  } catch (_) {}
  const already = host && (state.lists.custom || []).includes(host);
  $('blockCurrent').hidden = !host || already;
  $('blockCurrent').textContent = `+ Block ${host} (this tab)`;
  $('blockCurrent').onclick = () => addCustom(host);
}

$('openExt').addEventListener('click', () => send({ type: 'openExtensionSettings' }));
$('editLists').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });

setMinutes(60);
refresh().then(setupCurrentTab);

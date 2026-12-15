const $ = (id) => document.getElementById(id);
const send = (msg) => chrome.runtime.sendMessage(msg);
const toLines = (arr) => (arr || []).join('\n');
const fromLines = (s) => s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

let active = false;
let custom = [];

function renderCustom() {
  const ul = $('customList');
  ul.innerHTML = '';
  $('customEmpty').hidden = custom.length > 0;
  for (const entry of custom) {
    const li = document.createElement('li');
    const left = document.createElement('span');
    const code = document.createElement('code');
    code.textContent = entry;
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = entry.includes('/') ? 'this page and below' : 'whole site';
    left.append(code, tag);
    const rm = document.createElement('button');
    rm.className = 'rm';
    rm.textContent = '×';
    rm.disabled = active;
    rm.title = active ? 'Locked until the session ends' : `Unblock ${entry}`;
    rm.setAttribute('aria-label', rm.title);
    rm.addEventListener('click', async () => {
      const res = await send({ type: 'removeCustom', entry });
      if (res.error) return customMsg(res.error, false);
      custom = res.custom;
      renderCustom();
      customMsg(`Removed ${entry}.`, true);
    });
    li.append(left, rm);
    ul.append(li);
  }
}

function customMsg(text, ok) {
  $('customMsg').textContent = text;
  $('customMsg').style.color = ok ? 'var(--ok)' : 'var(--accent-2)';
}

$('customForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = $('customInput').value.trim();
  if (!url) return;
  const res = await send({ type: 'addCustom', url, wholeSite: $('customScope').value === 'site' });
  if (res.error) return customMsg(res.error, false);
  custom = res.custom;
  $('customInput').value = '';
  renderCustom();
  customMsg(`Blocked ${res.entry}.`, true);
});

async function load() {
  const st = await send({ type: 'getState' });
  active = !!(st.session && st.session.active);
  $('sites').value = toLines(st.lists.sites);
  $('games').value = toLines(st.lists.games);
  $('gameDetection').checked = st.settings.gameDetection !== false;
  $('searchFilter').checked = st.settings.searchFilter !== false;
  $('activeNote').hidden = !active;
  custom = st.lists.custom || [];
  renderCustom();
  $('reset').disabled = active;
  $('reset').style.opacity = active ? .4 : 1;
  // Turning extra blocking off isn't allowed mid-session.
  $('gameDetection').disabled = active && $('gameDetection').checked;
  $('searchFilter').disabled = active && $('searchFilter').checked;
}

$('save').addEventListener('click', async () => {
  const res = await send({
    type: 'saveLists',
    sites: fromLines($('sites').value),
    games: fromLines($('games').value),
    settings: { gameDetection: $('gameDetection').checked, searchFilter: $('searchFilter').checked }
  });
  if (res.error) { $('saved').textContent = res.error; return; }
  $('saved').textContent = res.removalsIgnored
    ? 'Saved. Removed sites stay blocked until the session ends.'
    : 'Saved.';
  setTimeout(() => ($('saved').textContent = ''), 4000);
  await load();
});

$('reset').addEventListener('click', async () => {
  if (!confirm('Reset both lists and settings to the defaults?')) return;
  await send({ type: 'resetDefaults' });
  await load();
  $('saved').textContent = 'Reset to defaults.';
});

load();

const $ = (id) => document.getElementById(id);
const send = (msg) => chrome.runtime.sendMessage(msg);
const toLines = (arr) => (arr || []).join('\n');
const fromLines = (s) => s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

let active = false;

async function load() {
  const st = await send({ type: 'getState' });
  active = !!(st.session && st.session.active);
  $('sites').value = toLines(st.lists.sites);
  $('games').value = toLines(st.lists.games);
  $('gameDetection').checked = st.settings.gameDetection !== false;
  $('searchFilter').checked = st.settings.searchFilter !== false;
  $('activeNote').hidden = !active;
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

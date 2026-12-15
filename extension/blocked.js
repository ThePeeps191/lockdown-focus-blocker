const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const reason = params.get('r') || 'site';
const why = params.get('why');
let original = location.hash.slice(1) || '';
try { original = decodeURIComponent(original); } catch (_) {}

const TITLES = {
  site: 'This site is blocked',
  game: 'No games right now',
  search: 'That search is blocked',
  locked: 'Extensions are locked',
  custom: 'You blocked this site'
};
const SUBS = {
  site: 'You chose to focus. Future you says thanks.',
  game: why ? `Detected: ${why}` : 'Games are blocked until your session ends.',
  search: 'Game searches are off until your session ends.',
  locked: "You can't turn off Lockdown during a session.",
  custom: "It's on your custom block list."
};
const QUOTES = [
  'Do the hard thing first.',
  'One focused hour beats three distracted ones.',
  "You won't remember the scroll. You'll remember the work.",
  'Discipline is choosing what you want most over what you want now.',
  'Close the tab. Open the work.'
];

$('title').textContent = TITLES[reason] || TITLES.site;
$('sub').textContent = SUBS[reason] || SUBS.site;
$('quote').textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
if (original && reason !== 'locked') {
  try { $('site').textContent = new URL(original).hostname.replace(/^www\./, ''); } catch (_) {}
}
document.title = `${TITLES[reason] || 'Blocked'} – Lockdown`;

function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

let ticker;
async function refresh() {
  const st = await chrome.runtime.sendMessage({ type: 'getState' });
  const delta = st.now - Date.now();
  if (!st.session || !st.session.active) {
    $('title').textContent = 'Session over';
    $('sub').textContent = 'You made it. Everything is unblocked.';
    $('remaining').textContent = '00:00:00';
    $('progress').style.width = '100%';
    clearInterval(ticker);
    return;
  }
  const { startTime, endTime } = st.session;
  const update = () => {
    const now = Date.now() + delta;
    $('remaining').textContent = fmt(endTime - now);
    $('progress').style.width = `${Math.min(100, ((now - startTime) / (endTime - startTime)) * 100)}%`;
    if (now >= endTime + 2000) refresh();
  };
  update();
  clearInterval(ticker);
  ticker = setInterval(update, 1000);
}
refresh();

import { DEFAULT_SITES, DEFAULT_GAME_SITES, SEARCH_KEYWORDS, searchPattern } from './defaults.js';

const ALARM = 'lockdown-tick';
const MAX_MINUTES = 24 * 60;
const BLOCK_PAGE = chrome.runtime.getURL('blocked.html');
const GUARDED_PAGES = [/^chrome:\/\/extensions/i, /^chrome:\/\/extensions-frame/i];
const DEFAULT_SETTINGS = { gameDetection: true, searchFilter: true };

let ending = false;
let memGuard = null;          // in-memory copy of the running session (tamper guard)
let compiledSearch = null;    // JS RegExp versions of search patterns

/* ---------------- storage ---------------- */

async function load() {
  const d = await chrome.storage.local.get(['session', 'lists', 'settings', 'timeOffset', 'lastVerify']);
  return {
    session: d.session || { active: false },
    lists: d.lists || { sites: DEFAULT_SITES, games: DEFAULT_GAME_SITES },
    settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) },
    timeOffset: d.timeOffset || 0,
    lastVerify: d.lastVerify || 0
  };
}

const trustedNow = (offset) => Date.now() + (offset || 0);
const isActive = (st) => !!(st.session && st.session.active);

/* ---------------- trusted time (defeats changing the system clock) ---------------- */

async function fetchServerOffset() {
  const urls = [
    'https://www.google.com/generate_204',
    'https://www.cloudflare.com/cdn-cgi/trace',
    'https://www.microsoft.com/',
    'https://www.apple.com/'
  ];
  for (const url of urls) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const t0 = Date.now();
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store', signal: ctrl.signal });
      const t1 = Date.now();
      clearTimeout(timer);
      const ms = Date.parse(res.headers.get('date') || '');
      if (!isNaN(ms)) return ms + 500 - (t0 + t1) / 2; // header has 1s resolution
    } catch (_) { /* try next */ }
  }
  return null;
}

async function syncTime() {
  const offset = await fetchServerOffset();
  if (offset === null) return null;
  await chrome.storage.local.set({ timeOffset: offset, lastVerify: Date.now() });
  return offset;
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((r) => setTimeout(() => r(null), ms))]);
}

/* ---------------- lists & rules ---------------- */

function normalize(e) {
  return String(e).trim().toLowerCase()
    .replace(/^[a-z]+:\/\//, '').replace(/^www\./, '')
    .replace(/[?#].*$/, '').replace(/\/+$/, '');
}

export function cleanList(arr) {
  return [...new Set((arr || []).map(normalize).filter((e) => /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/.test(e)))];
}

async function supportedSearchPatterns() {
  // Chrome's regex engine has a size limit per rule, so build small chunks and verify each.
  const out = [];
  const chunks = [];
  for (let i = 0; i < SEARCH_KEYWORDS.length; i += 3) chunks.push(SEARCH_KEYWORDS.slice(i, i + 3));
  for (const chunk of chunks) {
    const p = searchPattern(chunk);
    const ok = await chrome.declarativeNetRequest.isRegexSupported({ regex: p, isCaseSensitive: false });
    if (ok.isSupported) { out.push(p); continue; }
    for (const k of chunk) {
      const single = searchPattern([k]);
      const ok1 = await chrome.declarativeNetRequest.isRegexSupported({ regex: single, isCaseSensitive: false });
      if (ok1.isSupported) out.push(single);
    }
  }
  return out;
}

function getCompiledSearch() {
  if (!compiledSearch) {
    compiledSearch = [];
    for (const k of SEARCH_KEYWORDS) {
      try { compiledSearch.push(new RegExp(searchPattern([k]), 'i')); } catch (_) {}
    }
  }
  return compiledSearch;
}

async function buildRules(lists, settings) {
  let id = 1;
  const rules = [];
  const group = (entries, reason) => {
    const domains = entries.filter((e) => !e.includes('/'));
    const paths = entries.filter((e) => e.includes('/'));
    if (domains.length) {
      rules.push({
        id: id++, priority: 1,
        action: { type: 'redirect', redirect: { regexSubstitution: `${BLOCK_PAGE}?r=${reason}#\\1` } },
        condition: { regexFilter: '^(.*)$', requestDomains: domains, resourceTypes: ['main_frame'] }
      });
      rules.push({
        id: id++, priority: 1, action: { type: 'block' },
        condition: { requestDomains: domains, resourceTypes: ['sub_frame'] }
      });
    }
    for (const p of paths) {
      rules.push({
        id: id++, priority: 1,
        action: { type: 'redirect', redirect: { extensionPath: `/blocked.html?r=${reason}` } },
        condition: { urlFilter: '||' + p, isUrlFilterCaseSensitive: false, resourceTypes: ['main_frame'] }
      });
      rules.push({
        id: id++, priority: 1, action: { type: 'block' },
        condition: { urlFilter: '||' + p, isUrlFilterCaseSensitive: false, resourceTypes: ['sub_frame'] }
      });
    }
  };
  group(cleanList(lists.sites), 'site');
  group(cleanList(lists.games), 'game');
  if (settings.searchFilter) {
    for (const p of await supportedSearchPatterns()) {
      rules.push({
        id: id++, priority: 2,
        action: { type: 'redirect', redirect: { extensionPath: '/blocked.html?r=search' } },
        condition: { regexFilter: p, isUrlFilterCaseSensitive: false, resourceTypes: ['main_frame'] }
      });
    }
  }
  return rules;
}

async function applyRules(active, lists, settings) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  if (!active) {
    if (removeRuleIds.length) await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds });
    return;
  }
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules: await buildRules(lists, settings) });
  } catch (err) {
    // A bad custom entry must never leave you unblocked: fall back to the defaults.
    console.warn('Rule update failed, falling back to defaults', err);
    const fallback = await buildRules({ sites: DEFAULT_SITES, games: DEFAULT_GAME_SITES }, settings);
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules: fallback });
  }
}

async function ensureRules(st) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const expected = await buildRules(st.lists, st.settings);
  if (existing.length !== expected.length) await applyRules(true, st.lists, st.settings);
}

/* ---------------- matching open tabs ---------------- */

function hostMatches(host, domain) {
  return host === domain || host.endsWith('.' + domain);
}

function matchesList(u, entries) {
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.toLowerCase();
  for (const e of cleanList(entries)) {
    const slash = e.indexOf('/');
    if (slash === -1) { if (hostMatches(host, e)) return true; continue; }
    const d = e.slice(0, slash), p = e.slice(slash);
    if (hostMatches(host, d) && (path === p || path.startsWith(p.endsWith('/') ? p : p + '/') || path.startsWith(p))) return true;
  }
  return false;
}

function reasonFor(url, st) {
  if (!url) return null;
  if (GUARDED_PAGES.some((r) => r.test(url))) return 'locked';
  let u;
  try { u = new URL(url); } catch (_) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  if (matchesList(u, st.lists.sites)) return 'site';
  if (matchesList(u, st.lists.games)) return 'game';
  if (st.settings.searchFilter && getCompiledSearch().some((r) => r.test(url))) return 'search';
  return null;
}

async function redirectTab(tabId, reason, originalUrl, why) {
  let target = `${BLOCK_PAGE}?r=${reason}`;
  if (why) target += `&why=${encodeURIComponent(why)}`;
  if (originalUrl && reason !== 'locked') target += `#${originalUrl}`;
  try {
    await chrome.tabs.update(tabId, { url: target });
  } catch (_) {
    try { await chrome.tabs.remove(tabId); } catch (_) {}
  }
}

async function sweepTabs(st) {
  const tabs = await chrome.tabs.query({});
  for (const t of tabs) {
    const r = reasonFor(t.url || t.pendingUrl, st);
    if (r) redirectTab(t.id, r, t.url);
  }
}

/* ---------------- session lifecycle ---------------- */

async function saveSession(session) {
  memGuard = session;
  await chrome.storage.session.set({ guard: session });
  await chrome.storage.local.set({ session });
}

async function updateBadge(st) {
  if (!isActive(st)) { await chrome.action.setBadgeText({ text: '' }); return; }
  const mins = Math.max(0, (st.session.endTime - trustedNow(st.timeOffset)) / 60000);
  const text = mins >= 60 ? `${(mins / 60).toFixed(mins >= 600 ? 0 : 1)}h` : `${Math.ceil(mins)}m`;
  await chrome.action.setBadgeBackgroundColor({ color: '#e5484d' });
  await chrome.action.setBadgeText({ text });
}

async function startSession(minutes) {
  const st = await load();
  if (isActive(st)) return { error: 'A session is already running.' };
  minutes = Math.round(Number(minutes));
  if (!(minutes >= 1 && minutes <= MAX_MINUTES)) return { error: 'Pick between 1 minute and 24 hours.' };
  if (!(await chrome.extension.isAllowedIncognitoAccess())) return { error: 'incognito' };

  const offset = (await withTimeout(syncTime(), 3000)) ?? st.timeOffset;
  const now = trustedNow(offset);
  const session = { active: true, startTime: now, endTime: now + minutes * 60000 };
  await saveSession(session);
  const fresh = await load();
  await chrome.storage.session.set({ guardLists: fresh.lists, guardSettings: fresh.settings });
  await applyRules(true, fresh.lists, fresh.settings);
  await sweepTabs(fresh);
  await updateBadge(fresh);
  return { ok: true, session };
}

async function extendSession(minutes) {
  const st = await load();
  if (!isActive(st)) return { error: 'No session running.' };
  minutes = Math.round(Number(minutes));
  if (!(minutes > 0)) return { error: 'Invalid amount.' };
  const now = trustedNow(st.timeOffset);
  const endTime = Math.min(st.session.endTime + minutes * 60000, now + MAX_MINUTES * 60000);
  const session = { ...st.session, endTime: Math.max(endTime, st.session.endTime) };
  await saveSession(session);
  await updateBadge({ ...st, session });
  return { ok: true, session };
}

async function endSession() {
  ending = true;
  try {
    memGuard = null;
    await chrome.storage.session.remove(['guard', 'guardLists', 'guardSettings']);
    const st = await load();
    await chrome.storage.local.set({ session: { active: false, lastEnded: st.session.endTime } });
    await applyRules(false);
    await chrome.action.setBadgeText({ text: '' });
    chrome.notifications.create({
      type: 'basic', iconUrl: 'icons/icon128.png',
      title: 'Focus session complete',
      message: 'Nice work. Everything is unblocked again.'
    });
  } finally {
    ending = false;
  }
}

async function tick() {
  const st = await load();
  if (!isActive(st)) {
    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    if (existing.length) await applyRules(false);
    await chrome.action.setBadgeText({ text: '' });
    return;
  }
  memGuard = memGuard || st.session;
  await ensureRules(st);

  let offset = st.timeOffset;
  if (trustedNow(offset) >= st.session.endTime) {
    // Only end once the time is confirmed with a real server, so
    // pushing the computer clock forward does nothing.
    const verified = await syncTime();
    if (verified !== null && trustedNow(verified) >= st.session.endTime) {
      await endSession();
      return;
    }
    if (verified !== null) offset = verified;
  } else if (Date.now() - st.lastVerify > 5 * 60000) {
    const v = await syncTime();
    if (v !== null) offset = v;
  }
  await updateBadge({ ...st, timeOffset: offset });
}

/* ---------------- tamper guard ---------------- */

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || ending) return;
  const g = await chrome.storage.session.get(['guard', 'guardLists', 'guardSettings']);
  const guard = [g.guard, memGuard].filter(Boolean).sort((a, b) => b.endTime - a.endTime)[0];
  if (!guard || !guard.active) return;
  const st = await load();
  if (trustedNow(st.timeOffset) >= guard.endTime) return;

  if (changes.session) {
    const nv = changes.session.newValue;
    if (!nv || !nv.active || nv.endTime < guard.endTime) {
      await chrome.storage.local.set({ session: guard });
      await applyRules(true, st.lists, st.settings);
    }
  }
  if (changes.lists && g.guardLists) {
    const merged = {
      sites: cleanList([...(g.guardLists.sites || []), ...(st.lists.sites || [])]),
      games: cleanList([...(g.guardLists.games || []), ...(st.lists.games || [])])
    };
    const lost = merged.sites.length !== cleanList(st.lists.sites).length || merged.games.length !== cleanList(st.lists.games).length;
    await chrome.storage.session.set({ guardLists: merged });
    if (lost) await chrome.storage.local.set({ lists: merged });
  }
  if (changes.settings && g.guardSettings) {
    const s = st.settings, gs = g.guardSettings;
    if ((gs.gameDetection && !s.gameDetection) || (gs.searchFilter && !s.searchFilter)) {
      await chrome.storage.local.set({ settings: { gameDetection: gs.gameDetection || s.gameDetection, searchFilter: gs.searchFilter || s.searchFilter } });
    }
  }
});

/* ---------------- events ---------------- */

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  const url = info.url || (info.status === 'loading' ? tab.url : null);
  if (!url || url.startsWith(BLOCK_PAGE)) return;
  const st = await load();
  if (!isActive(st)) return;
  const r = reasonFor(url, st);
  if (r) redirectTab(tabId, r, url);
});

chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) tick(); });

async function init(details) {
  const d = await chrome.storage.local.get(['lists', 'settings']);
  if (!d.lists) await chrome.storage.local.set({ lists: { sites: DEFAULT_SITES, games: DEFAULT_GAME_SITES } });
  if (!d.settings) await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  const alarm = await chrome.alarms.get(ALARM);
  if (!alarm) await chrome.alarms.create(ALARM, { periodInMinutes: 0.5 });
  await tick();
  if (details && details.reason === 'install') chrome.runtime.openOptionsPage();
}

chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(() => init());
init();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handle(msg, sender).then(sendResponse).catch((e) => sendResponse({ error: String(e && e.message || e) }));
  return true;
});

async function handle(msg, sender) {
  switch (msg && msg.type) {
    case 'getState': {
      let st = await load();
      if (isActive(st) && Date.now() - st.lastVerify > 60000) {
        await withTimeout(syncTime(), 2500);
        st = await load();
      }
      return {
        session: st.session, now: trustedNow(st.timeOffset), lists: st.lists, settings: st.settings,
        incognitoAllowed: await chrome.extension.isAllowedIncognitoAccess(), extensionId: chrome.runtime.id
      };
    }
    case 'start': return startSession(msg.minutes);
    case 'extend': return extendSession(msg.minutes);
    case 'openExtensionSettings': {
      const st = await load();
      if (isActive(st)) return { error: 'Locked during a session.' };
      await chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
      return { ok: true };
    }
    case 'saveLists': {
      const st = await load();
      let sites = cleanList(msg.sites), games = cleanList(msg.games);
      let settings = { ...DEFAULT_SETTINGS, ...(msg.settings || {}) };
      let removalsIgnored = false;
      if (isActive(st)) {
        const before = cleanList(st.lists.sites).length + cleanList(st.lists.games).length;
        sites = cleanList([...st.lists.sites, ...sites]);
        games = cleanList([...st.lists.games, ...games]);
        removalsIgnored = cleanList(msg.sites).length + cleanList(msg.games).length < before;
        settings = {
          gameDetection: st.settings.gameDetection || settings.gameDetection,
          searchFilter: st.settings.searchFilter || settings.searchFilter
        };
        await chrome.storage.session.set({ guardLists: { sites, games }, guardSettings: settings });
      }
      await chrome.storage.local.set({ lists: { sites, games }, settings });
      if (isActive(st)) {
        const fresh = await load();
        await applyRules(true, fresh.lists, fresh.settings);
        await sweepTabs(fresh);
      }
      return { ok: true, lists: { sites, games }, settings, removalsIgnored, active: isActive(st) };
    }
    case 'resetDefaults': {
      const st = await load();
      if (isActive(st)) return { error: 'Locked during a session.' };
      await chrome.storage.local.set({ lists: { sites: DEFAULT_SITES, games: DEFAULT_GAME_SITES }, settings: DEFAULT_SETTINGS });
      return { ok: true };
    }
    case 'gameDetected': {
      const st = await load();
      if (!isActive(st) || !st.settings.gameDetection || !sender.tab) return { ok: false };
      await redirectTab(sender.tab.id, 'game', sender.tab.url, (msg.reasons || []).join(', '));
      return { ok: true };
    }
    default:
      return { error: 'Unknown message' };
  }
}

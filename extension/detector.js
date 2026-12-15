// Game detector: runs on every page (and iframe) but does nothing unless a
// focus session is active. Catches games hosted on Google Sites, GitHub Pages,
// Netlify, etc. without blocking those platforms entirely.
(() => {
  if (window.__lockdownDetector) return;
  window.__lockdownDetector = true;
  if (!/^https?:$/.test(location.protocol)) return;

  const isTop = window === window.top;
  const host = location.hostname.toLowerCase();

  // Free hosting platforms where "unblocked games" sites live.
  const GENERIC_HOSTS = [
    /(^|\.)sites\.google\.com$/, /\.googleusercontent\.com$/, /\.github\.io$/, /\.gitlab\.io$/,
    /\.netlify\.app$/, /\.vercel\.app$/, /\.pages\.dev$/, /\.workers\.dev$/, /\.web\.app$/,
    /\.firebaseapp\.com$/, /\.glitch\.me$/, /\.weebly\.com$/, /\.wixsite\.com$/, /\.blogspot\.com$/,
    /\.replit\.(app|dev)$/, /\.repl\.co$/, /\.onrender\.com$/, /\.herokuapp\.com$/, /\.surge\.sh$/,
    /\.neocities\.org$/, /\.wordpress\.com$/, /\.carrd\.co$/, /\.webflow\.io$/, /\.csb\.app$/,
    /\.codesandbox\.io$/, /\.itch\.zone$/, /\.s3\.amazonaws\.com$/, /\.amplifyapp\.com$/, /\.fly\.dev$/
  ];
  const isGeneric = GENERIC_HOSTS.some((r) => r.test(host));

  const STRONG = /unblocked|unbl0cked|classroom\s*6x|tyrone'?s\s*(unblocked\s*)?games|\bubg\s*\d{2,3}\b/i;
  const GAME_WORD = /\b(games?|arcade|gaming|minigames?)\b/i;

  const TITLES = [
    'slope\\s*(game|run|unblocked|\\d)', 'retro bowl', 'geometry dash', 'subway surfers', 'cookie clicker',
    '1v1\\.?lol', 'run 3', 'moto x3m', 'basketball stars', 'drift hunters', 'tunnel rush', 'eggy car',
    'bitlife', "papa'?s \\w+ria", 'fnaf', 'five nights at freddy', 'snow rider', 'smash karts', 'krunker',
    'shell shockers', 'paper\\.io', 'fireboy (and|&) watergirl', 'happy wheels', 'temple run', '2048',
    'tetris', 'pac-?man', 'minesweeper', 'solitaire', 'flappy bird', 'doodle jump', 'crossy road',
    'stickman \\w+', 'bloons', 'btd ?\\d', "baldi'?s basics", 'among us', 'minecraft', 'slither\\.io',
    'agar\\.io', 'bloxd', 'getaway shootout', 'rooftop snipers', 'idle breakout', 'dino game',
    'chrome dino', 'vex \\d', 'monkey mart', 'cut the rope', 'bad ice cream', 'hill climb racing',
    'gun mayhem', 'madalin stunt', 'bob the robber', 'wordle', 'stumble guys', 'friday night funkin',
    'fnf', 'territorial\\.io', 'zombsroyale', 'surviv\\.io', 'cluster rush', 'jetpack joyride',
    'super mario', 'pokemon', 'sonic', 'gta', 'roblox', 'fortnite', 'helix jump', 'stack ball'
  ];
  const TITLE_RE = new RegExp('\\b(' + TITLES.join('|') + ')\\b', 'i');
  const TITLE_RE_G = new RegExp('\\b(' + TITLES.join('|') + ')\\b', 'gi');

  // Fingerprints of game engines, emulators and game ad SDKs.
  const ENGINE = [
    [/UnityLoader|createUnityInstance|\.unityweb|unityframework|Build\/[^"'\s]*\.loader\.js/i, 'Unity game', 2],
    [/ruffle|\.swf(\?|$|["'\s])/i, 'Flash game', 2],
    [/c3runtime|c2runtime|construct\s?3|cr_createRuntime/i, 'Construct game', 2],
    [/phaser(\.min)?\.js|new\s+Phaser\.Game/i, 'Phaser game', 2],
    [/\bgdjs\b|gdevelop/i, 'GDevelop game', 2],
    [/godot(\.\w+)?\.js|engine\.startGame/i, 'Godot game', 2],
    [/gamedistribution|gamemonetize|gamepix|crazygames-sdk|poki-sdk|game-cdn\.poki|gamesnacks|cpmstar|ludigames|famobi/i, 'game ad SDK', 3],
    [/emulatorjs|nostalgist|jsnes|retroarch|\.(nes|gba|gbc|smc|sfc|n64|z64)(\?|$|["'\s])/i, 'emulator', 2],
    [/turbowarp|scratch\.mit\.edu\/projects\/\d+\/embed/i, 'Scratch game', 1],
    [/eaglercraft/i, 'Eaglercraft', 3]
  ];
  const GAME_HOSTS = /(^|\.)(poki|crazygames|coolmathgames|coolmath-games|miniclip|kongregate|armorgames|y8|friv|addictinggames|kizi|agame|newgrounds|itch|gamejolt|silvergames|lagged|gameflare|gamedistribution|gamemonetize|gamepix|gamesnacks|now|nowgg|1v1|krunker|slither|agar|bloxd|smashkarts|shellshock)\.(com|io|lol|gg|me|zone|co)$/i;

  const hostOf = (u) => { try { return new URL(u, location.href).hostname; } catch (_) { return ''; } };
  const safeDecode = (s) => { try { return decodeURIComponent(s); } catch (_) { return s; } };

  function score() {
    let s = 0;
    const why = [];
    const title = document.title || '';
    const urlText = safeDecode(location.href).replace(/[-_+]/g, ' ');
    const ctx = urlText + ' ' + title;

    if (STRONG.test(ctx)) { s += 3; why.push('unblocked-games site'); }
    if (isGeneric && GAME_WORD.test(ctx)) { s += 2; why.push('"games" on a free hosting site'); }
    if (TITLE_RE.test(title) || TITLE_RE.test(safeDecode(location.pathname).replace(/[-_+]/g, ' '))) {
      s += isGeneric ? 2 : 1; why.push('game title');
    }

    const srcs = [];
    document.querySelectorAll('script[src],iframe[src],embed[src],object[data],link[href],source[src]').forEach((el) => {
      srcs.push(el.src || el.data || el.href || '');
    });
    let inline = '';
    let n = 0;
    for (const sc of document.scripts) {
      if (!sc.src && n < 40) { inline += (sc.textContent || '').slice(0, 20000) + '\n'; n++; }
    }
    const blob = srcs.join('\n') + '\n' + inline;
    let eng = 0;
    for (const [re, label, pts] of ENGINE) if (re.test(blob)) { eng += pts; why.push(label); }
    s += Math.min(eng, 4);

    for (const f of document.querySelectorAll('iframe[src],embed[src],object[data]')) {
      const u = f.src || f.data || '';
      if (GAME_HOSTS.test(hostOf(u)) || STRONG.test(safeDecode(u))) { s += 3; why.push('embedded game'); break; }
    }

    const vw = innerWidth, vh = innerHeight;
    if (vw > 200 && vh > 150) {
      for (const c of document.querySelectorAll('canvas')) {
        const r = c.getBoundingClientRect();
        if (r.width * r.height >= 0.45 * vw * vh) { s += 1; why.push('full-screen canvas'); break; }
      }
    }

    const text = ((document.body && document.body.innerText) || '').slice(0, 60000);
    const found = new Set((text.match(TITLE_RE_G) || []).map((x) => x.toLowerCase()));
    if (found.size >= 4) { s += isGeneric ? 2 : 1; why.push('lists many games'); }

    return { s, why };
  }

  const threshold = isTop ? (isGeneric ? 2 : 3) : (isGeneric ? 3 : 4);
  let reported = false;
  let timer = null;
  let observer = null;

  function scan() {
    if (reported) return;
    const { s, why } = score();
    if (s >= threshold) {
      reported = true;
      if (observer) observer.disconnect();
      try { chrome.runtime.sendMessage({ type: 'gameDetected', reasons: why, url: location.href }); } catch (_) {}
    }
  }

  function scheduleScan() {
    clearTimeout(timer);
    timer = setTimeout(scan, 700);
  }

  function watch() {
    scan();
    if (reported || observer) return;
    observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    // Pages finish loading games late; keep watching for a while, then re-check occasionally.
    setTimeout(() => { if (observer) { observer.disconnect(); observer = null; } }, 30000);
    setInterval(() => { if (!reported) scan(); }, 15000);
  }

  async function isActive() {
    try {
      const d = await chrome.storage.local.get(['session', 'settings']);
      return !!(d.session && d.session.active) && !(d.settings && d.settings.gameDetection === false);
    } catch (_) { return false; }
  }

  isActive().then((on) => { if (on) watch(); });
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.session && changes.session.newValue && changes.session.newValue.active) {
        isActive().then((on) => { if (on) watch(); });
      }
    });
  } catch (_) {}
})();

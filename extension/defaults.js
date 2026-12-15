// Default block lists. Everything here can be edited on the options page
// (before a session starts; during a session you can only ADD).

export const DEFAULT_SITES = [
  'x.com', 'twitter.com', 'reddit.com', 'instagram.com', 'tiktok.com',
  'facebook.com', 'threads.net', 'snapchat.com', 'pinterest.com', 'tumblr.com',
  'bsky.app', '9gag.com', 'youtube.com', 'twitch.tv', 'kick.com',
  'netflix.com', 'primevideo.com', 'disneyplus.com', 'hulu.com', 'crunchyroll.com',
  'discord.com', 'neal.fun', 'boredbutton.com'
];

export const DEFAULT_GAME_SITES = [
  // big browser-game portals
  'poki.com', 'crazygames.com', 'coolmathgames.com', 'coolmath-games.com', 'miniclip.com',
  'kongregate.com', 'armorgames.com', 'y8.com', 'friv.com', 'addictinggames.com',
  'kizi.com', 'agame.com', 'newgrounds.com', 'itch.io', 'itch.zone', 'gamejolt.com',
  'silvergames.com', 'lagged.com', 'gameflare.com', 'mathplayground.com', 'hoodamath.com',
  'primarygames.com', 'kbhgames.com', 'yiv.com', 'gamesgames.com', 'arkadium.com',
  'pogo.com', 'playhop.com', 'html5games.com', 'iogames.space', 'twoplayergames.org',
  // game hosting / ad SDK CDNs (these get embedded on random sites)
  'gamedistribution.com', 'gamemonetize.com', 'gamemonetize.co', 'gamepix.com', 'gamesnacks.com',
  // cloud gaming / launchers / stores
  'roblox.com', 'now.gg', 'nowgg.me', 'xbox.com/play', 'store.steampowered.com',
  'steamcommunity.com', 'epicgames.com',
  // .io games and other popular ones
  '1v1.lol', 'krunker.io', 'slither.io', 'agar.io', 'diep.io', 'shellshock.io',
  'bloxd.io', 'smashkarts.io', 'zombsroyale.io', 'play2048.co', 'chess.com', 'lichess.org',
  // games sections of otherwise-normal sites
  'nytimes.com/games', 'nytimes.com/crosswords', 'yandex.com/games', 'msn.com/en-us/play'
];

// Search queries that get blocked on Google / Bing / DuckDuckGo / Yahoo / Brave
// (catches Google's built-in Snake, Pac-Man, Solitaire, etc. too).
const SP = '(?:\\+|%20|-)';
export const SEARCH_KEYWORDS = [
  'unblocked', 'coolmath', 'poki\\b', `crazy${SP}?games`, `(?:online|free|fun|io|html5)${SP}games`,
  `games${SP}(?:online|unblocked)`, `play${SP}games`, `snake${SP}game`, 'pac-?man', 'solitaire',
  'minesweeper', `tic${SP}tac${SP}toe`, `retro${SP}bowl`, `geometry${SP}dash`, `cookie${SP}clicker`,
  `subway${SP}surfers`, '1v1', 'krunker', `slope${SP}(?:game|unblocked)`, 'friv', 'miniclip',
  `dino${SP}game`, `doodle${SP}games?`, 'roblox', 'fortnite', `moto${SP}x3m`, `drift${SP}hunters`,
  'bitlife', `basketball${SP}stars`, `smash${SP}karts`, `shell${SP}shockers`, 'slither\\.?io', `agar\\.?io`,
  `run${SP}3\\b`, `tunnel${SP}rush`, `eggy${SP}car`, `snow${SP}rider`, `monkey${SP}mart`
];

const SEARCH_PREFIX =
  '^https?://(?:[a-z0-9-]+\\.)*(?:google|bing|duckduckgo|yahoo|brave)\\.[a-z.]+/[^?#]*\\?(?:[^#]*&)?(?:q|p)=[^&#]*';

export function searchPattern(keywords) {
  return `${SEARCH_PREFIX}(?:${keywords.join('|')})`;
}

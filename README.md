# Lockdown – Focus Blocker

A Chrome extension that blocks distracting sites and browser games for a set time, from 1 minute to 24 hours. There's no pause button.

- **Download:** [`Lockdown.zip`](Lockdown.zip)
- **Source code:** [`extension/`](extension)
- **Website:** this repo's GitHub Pages site ([`index.html`](index.html))

## Install
1. Download `Lockdown.zip` and unzip it somewhere permanent.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `lockdown` folder.
4. Click **Details** and turn on **Allow in Incognito**. A session won't start without it.

---

# Everything that gets blocked

During a session, Lockdown blocks things in seven ways:

| # | What | How |
|---|------|-----|
| 1 | [Distracting sites](#1-distracting-sites-23) | Fixed list, editable |
| 2 | [Game sites](#2-game-sites-59) | Fixed list, editable |
| 3 | [Games on any other site](#3-game-detection-on-any-site) | Scans each page for signs of a game |
| 4 | [Game searches](#4-game-searches) | Search keywords on Google, Bing, DuckDuckGo, Yahoo and Brave |
| 5 | [Embedded games](#5-embedded-games) | Blocked sites shown inside other pages |
| 6 | [Ways to turn it off](#6-ways-to-turn-it-off) | The extensions page, clock changes, incognito, editing settings |
| 7 | [Your custom URLs](#7-custom-blocked-urls) | Any URL you add, blocked completely |

A domain like `reddit.com` also blocks every subdomain (`www.`, `old.`, `m.` and so on). An entry with a path, like `nytimes.com/games`, blocks only that section of the site.

## 1. Distracting sites (23)
- `x.com`
- `twitter.com`
- `reddit.com`
- `instagram.com`
- `tiktok.com`
- `facebook.com`
- `threads.net`
- `snapchat.com`
- `pinterest.com`
- `tumblr.com`
- `bsky.app`
- `9gag.com`
- `youtube.com`
- `twitch.tv`
- `kick.com`
- `netflix.com`
- `primevideo.com`
- `disneyplus.com`
- `hulu.com`
- `crunchyroll.com`
- `discord.com`
- `neal.fun`
- `boredbutton.com`

> YouTube and Discord are included by default. Remove them on the options page before a session if you need them for school.

## 2. Game sites (59)
- `poki.com`
- `crazygames.com`
- `coolmathgames.com`
- `coolmath-games.com`
- `miniclip.com`
- `kongregate.com`
- `armorgames.com`
- `y8.com`
- `friv.com`
- `addictinggames.com`
- `kizi.com`
- `agame.com`
- `newgrounds.com`
- `itch.io`
- `itch.zone`
- `gamejolt.com`
- `silvergames.com`
- `lagged.com`
- `gameflare.com`
- `mathplayground.com`
- `hoodamath.com`
- `primarygames.com`
- `kbhgames.com`
- `yiv.com`
- `gamesgames.com`
- `arkadium.com`
- `pogo.com`
- `playhop.com`
- `html5games.com`
- `iogames.space`
- `twoplayergames.org`
- `gamedistribution.com`
- `gamemonetize.com`
- `gamemonetize.co`
- `gamepix.com`
- `gamesnacks.com`
- `roblox.com`
- `now.gg`
- `nowgg.me`
- `xbox.com/play`
- `store.steampowered.com`
- `steamcommunity.com`
- `epicgames.com`
- `1v1.lol`
- `krunker.io`
- `slither.io`
- `agar.io`
- `diep.io`
- `shellshock.io`
- `bloxd.io`
- `smashkarts.io`
- `zombsroyale.io`
- `play2048.co`
- `chess.com`
- `lichess.org`
- `nytimes.com/games`
- `nytimes.com/crosswords`
- `yandex.com/games`
- `msn.com/en-us/play`

These include game portals, .io games, cloud gaming, game stores, and the games sections of normal sites like NYT and MSN. They also include the ad networks and content servers that games use (`gamedistribution.com`, `gamemonetize.com`, `gamepix.com`, `gamesnacks.com`). That way, a game copied onto a random site still fails to load.

## 3. Game detection on any site
This catches games that aren't on a list, like "unblocked games" sites on Google Sites. It runs in every page and every embedded frame. It looks for clues and adds up points, and blocks the tab once the total reaches the limit.

| Clue | Points |
|------|--------|
| "Unblocked", "classroom 6x", "Tyrone's games" or "UBG 66" in the URL or title | 3 |
| Game ad SDK on the page (GameDistribution, GameMonetize, GamePix, Poki SDK, CrazyGames SDK, GameSnacks, CPMStar, Famobi) | 3 |
| Eaglercraft (browser Minecraft) | 3 |
| Page embeds a known game site in a frame | 3 |
| Unity WebGL game (`UnityLoader`, `createUnityInstance`, `.unityweb`) | 2 |
| Flash game (Ruffle, `.swf` files) | 2 |
| Construct 2/3, Phaser, GDevelop or Godot game engine | 2 |
| Console emulator (EmulatorJS, Nostalgist, JSNES, RetroArch, ROM files like `.nes` `.gba` `.n64`) | 2 |
| "games", "arcade" or "gaming" in the URL or title **on a free hosting site** | 2 |
| Name of a popular game in the title or URL (2 points on free hosting, 1 elsewhere) | 1–2 |
| Page lists 4 or more popular game names (2 points on free hosting, 1 elsewhere) | 1–2 |
| Scratch project embed / TurboWarp | 1 |
| A canvas filling most of the screen | 1 |

Engine and SDK points stop adding up at 4.

**When a tab gets blocked**

| Where | Main page | Embedded frame |
|-------|-----------|----------------|
| Free hosting site | 2 points | 3 points |
| Any other site | 3 points | 4 points |

**Free hosting sites** (stricter, because that's where "unblocked games" copies live): Google Sites (`sites.google.com`, `*.googleusercontent.com`), GitHub Pages, GitLab Pages, Netlify, Vercel, Cloudflare Pages/Workers, Firebase, Glitch, Weebly, Wix, Blogspot, Replit, Render, Heroku, Surge, Neocities, WordPress.com, Carrd, Webflow, CodeSandbox, itch.zone, Amazon S3, AWS Amplify and Fly.io.

A normal Google Site, like a teacher's class page, gets 0 points and stays open. One named "Unblocked Games 66", or one running a Unity game, gets blocked.

**Game names it recognizes:** Slope, Retro Bowl, Geometry Dash, Subway Surfers, Cookie Clicker, 1v1.lol, Run 3, Moto X3M, Basketball Stars, Drift Hunters, Tunnel Rush, Eggy Car, BitLife, Papa's (Pizzeria, Freezeria…), FNAF / Five Nights at Freddy's, Snow Rider, Smash Karts, Krunker, Shell Shockers, Paper.io, Fireboy and Watergirl, Happy Wheels, Temple Run, 2048, Tetris, Pac-Man, Minesweeper, Solitaire, Flappy Bird, Doodle Jump, Crossy Road, Stickman games, Bloons / BTD, Baldi's Basics, Among Us, Minecraft, Slither.io, Agar.io, Bloxd, Getaway Shootout, Rooftop Snipers, Idle Breakout, Chrome Dino, Vex, Monkey Mart, Cut the Rope, Bad Ice Cream, Hill Climb Racing, Gun Mayhem, Madalin Stunt Cars, Bob the Robber, Wordle, Stumble Guys, Friday Night Funkin' / FNF, Territorial.io, ZombsRoyale, Surviv.io, Cluster Rush, Jetpack Joyride, Super Mario, Pokémon, Sonic, GTA, Roblox, Fortnite, Helix Jump and Stack Ball.

You can turn game detection on or off on the options page, but only when no session is running.

## 4. Game searches
Searches on **Google, Bing, DuckDuckGo, Yahoo and Brave Search** are blocked if they contain any of these. Spaces, `+` and `-` between words all count. This also stops Google's built-in search games, like Snake, Pac-Man, Solitaire, Minesweeper, Tic Tac Toe and the Dino game.

- unblocked
- coolmath
- poki
- crazy games / crazygames
- (online / free / fun / io / html5) games
- games (online / unblocked)
- play games
- snake game
- pac-man / pacman
- solitaire
- minesweeper
- tic tac toe
- retro bowl
- geometry dash
- cookie clicker
- subway surfers
- 1v1
- krunker
- slope (game / unblocked)
- friv
- miniclip
- dino game
- doodle game / doodle games
- roblox
- fortnite
- moto x3m
- drift hunters
- bitlife
- basketball stars
- smash karts
- shell shockers
- slither.io
- agar.io
- run 3
- tunnel rush
- eggy car
- snow rider
- monkey mart

Normal searches like "game theory" or "physics simulation" still work. You can turn this off on the options page, but only when no session is running.

## 5. Embedded games
Every site in lists 1 and 2 is also blocked when another page shows it inside a frame. For example, a Google Site that embeds a Poki game gets an empty frame, and game detection then blocks the whole tab.

## 6. Ways to turn it off
These are locked while a session is running:

| Escape route | What Lockdown does |
|--------------|--------------------|
| Pausing, stopping or shortening the timer | Not possible. The only option is adding more time. |
| Opening `chrome://extensions` to disable or remove it | That page is blocked during the session. |
| Changing the computer's clock | The end time is checked against internet time (Google, Cloudflare, Microsoft, Apple). |
| Using an incognito window | A session won't start until "Allow in Incognito" is on. |
| Removing sites from the list | Removed sites stay blocked until the session ends. Adding sites still works. |
| Removing a custom URL | The remove (×) button is locked until the session ends. |
| Turning off game detection or search blocking | Not possible mid-session. |
| Editing the extension's saved data | The session and lists are restored. |
| Tabs that were already open | Every open tab is checked when the session starts. |

## 7. Custom blocked URLs
Add any URL yourself, from the popup (**Block a site completely**, or **+ Block this tab's site**) or from the options page. Paste a full URL or just a domain. `https://www.example.com/some/page?x=1` becomes `example.com`.

| Option | Blocks |
|--------|--------|
| **Whole site** (default) | The domain and every subdomain |
| **Only this page and below** | Just that path, like `wikipedia.org/wiki/cat` and anything under it |

Custom URLs are blocked **completely**, which is stricter than the built-in lists:
- The site won't open in a tab.
- Nothing from it loads inside other pages either: frames, videos, images, scripts and background requests.

You can add custom URLs any time, including during a session. You can only remove them (with the × button) when no session is running. Custom URLs are kept when you use **Reset to defaults**.

---

### What it can't block
A browser extension has limits:
- Right-clicking the Lockdown icon and choosing **Remove from Chrome** still works.
- Other browsers and Chrome's **Guest** window don't run the extension.
- Someone determined enough to open developer tools on an extension page and write code can get around it.

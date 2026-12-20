# makefun-flight-game-20261220

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xtab6/makefun-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xtab6/makefun-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Meridian Courier** — a golden-hour delivery flight game in the browser. Pilot a small propeller courier in chase view over a coastal archipelago of harbours, lighthouses, rock stacks and storm cells. Fly cargo through glowing delivery rings in sequence across three routes of rising difficulty, manage throttle, fuel and hull, dodge the weather, then line up a northbound final approach and land on the lit home runway. The HUD carries altitude, airspeed and a compass tape with digital heading, plus fuel / hull / throttle gauges, cargo progress, a chart minimap and a target bearing arrow. Hand-written canvas code, no libraries, no network requests, WebAudio engine and chimes generated in code.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 in desktop Chrome
```

Controls: arrows / WASD fly, mouse steers, Shift / Ctrl (or E / Q) throttle, mouse wheel trims throttle, 1 / 2 / 3 picks the route, Enter takes off, P pauses, M mutes, R restarts.

Hand in the entry bundle with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>

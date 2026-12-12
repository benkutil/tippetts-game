# Pine Ridge · Roadside Recovery

A browser tow-truck game with a depot, incoming rescue calls, and a garage. Three.js draws the scene; the driving and career rules are plain JavaScript and run without a browser.

## Play locally

Use Node.js 22.12+ on the 22 line, or Node.js 24+.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>. **W** accelerates, **S** slows and then reverses, **A/D** steer, and **Space** brakes. **C** switches between chase and cab.

Press **M** or click the current mode at the top to choose a drive. Switching away from Missions pauses your call until you return in the same tab. Only Missions changes your wallet or garage.

- **Skills Practice:** Choose a drill to stop on target, reverse onto the hook, or deliver an already attached car. Watch the distance readout, press **R** to retry, or move to the next drill after success.
- **Free Play:** Stop to test any truck and pick a hatchback or SUV to tow. **E** drops the car anywhere or hooks it back up when aligned. Choose **Drive solo** to remove it. **R** returns to the depot without a load.

### Missions (default)

**R** returns to base and abandons an active call without losing cash or gear.

1. Open **Dispatch** (**J**) and accept the hatchback call.
2. Find the car at the east shoulder. Point the truck in the same direction, line up the truck's rear with the hatchback's front, and stop. **E** hooks up when the prompt appears.
3. Bring the hatchback into the striped depot bay and stop. **E** unloads and pays for that call. A new paid dispatch is then available.
4. Open **Garage** (**G**) while stopped at the depot with no active call. Bought parts apply to the fleet; you can switch between rigs you own.

The browser saves payouts, purchases, and the equipped truck locally. Reloading starts at the depot without an active call. Towing and prices are game abstractions.

### Peril playtest

At the depot with no active call, open **Garage** and set **Playtest** to **Peril**. It is off by default, works without a network connection once the game is loaded, and stays selected in this browser. Choose **Off** to return to standard calls without losing money or gear.

Take the stranded SUV call. Follow the paved loop for the safest—but longest—route, the blue posts for the shallow ford, or the gravel trail over the ridge. Slow down with the SUV attached: deep water, a fast ford crossing, or a fast downhill run can damage it. Fuel and damage are deducted from the payout; there is no countdown, and you can reroute after a mistake.

## Playtest on iPad or iPhone

After `npm ci`, run `npm run dev:mobile` on the Mac. Join the same trusted Wi-Fi on both devices. Scan the terminal QR code with Camera and open it in Safari. Start with iPad in landscape; portrait works too. On iPhone, turn sideways. Allow local network access if prompted. The server shares the development project on one private address, port 5175; stop it with Ctrl+C. Normal `npm run dev` stays local to the Mac.

If the code points to a VPN or another adapter, use `MOBILE_HOST` to select the Mac’s Wi-Fi address from the printed alternatives. Guest Wi-Fi may block connections between devices. Progress and preview flags are local to the browser and address, not synced from the Mac.

If Safari reports that the network connection was lost, restart `npm run dev:mobile` to check for a macOS firewall block. If the launcher reports one, check **System Settings → Network → Firewall → Options** for the listed Node executable. If the rule is managed, ask your administrator to allow incoming connections for that executable. Leave the firewall enabled.

Hold an arrow with one thumb and Gas or Reverse with the other. Brake stops without reversing. Open a call, accept it, and follow the map marker. **Hook vehicle** and **Unload delivery** appear when aligned and stopped. Tap the current mode to show frames per second, try Skills Practice or switch to Free Play.

For a device check, finish a rescue, switch apps while driving, then return and check that no pedal stays pressed. Reload to confirm the payout was saved. Browser tests emulate touch; they do not measure iPad or iPhone graphics performance.

## Inspect and drive from a prompt

In the development page's JavaScript console, `truck` controls the live game. Alternatively, `npm run repl` starts a separate, paused simulation in a terminal (type `.truck` for help or `.exit` to leave). Both use the same controls:

```js
truck.pause()
truck.reset()
truck.step(60, { throttle: 1 })
truck.step(30, { throttle: 1, steer: -1 })
truck.setCamera('cab')
truck.inspect()
```

`step` takes 1–600 simulation ticks and only works while paused. Each tick is 1/60 second. Throttle and steering range from −1 to 1, with positive values meaning forward and right. Pass `{ brake: true }` to brake. State reports position in meters, speed in meters per second, and heading and steering in radians. For live driving, call `truck.resume()`. `reset()` keeps the current camera and pause state. Production builds do not expose `window.truck`.

The live and terminal hooks also expose `acceptMission()`, `interact()`, `purchase(id)`, `equipTruck(id)`, and `setPreview('off' | 'peril')`. The terminal keeps its progress in memory; it does not write to the browser's profile or settings.

Use `setMode('practice', 'stop' | 'hook' | 'tow')`, `setMode('free')`, or `setMode('missions')` to switch. While stopped in Free Play, use `setFreeTruck('recovery-wrecker')` and `setFreeLoad('compact-hatchback')` to try a combination, or `setFreeLoad(null)` to drive solo.

## Test and build

```sh
npm test                        # Simulation and map, no browser needed
npx playwright install chromium webkit  # Once per Playwright version
npm run check:catalog           # Check fields, IDs, and map references
npm run test:browser            # Real browser, test server on port 5174
npm run build                   # Static site in dist/
npm run preview                 # Serve the build locally (port 4173)
```

`src/game/catalog.json` holds rescue calls, vehicle data, starter gear, and shop items. Its schema checks field names and ranges. `src/game/map.js` defines pickup and drop-off locations. `src/game/campaign.js` enforces hookup, unloading, and payment rules, independent of the browser interface in `src/view/dispatch.js`.

The [decision worksheet](tow-game-decision.html) compares JSON, spreadsheet exports, and engine-native resources. Open it directly or at <http://127.0.0.1:5173/tow-game-decision.html>.

## Publish the game

[Play Pine Ridge on GitHub Pages](https://benkutil.github.io/tippetts-game/). Both branches are public. Commit source changes on `main` and run `git push`. The [Publish Pine Ridge workflow](https://github.com/benkutil/tippetts-game/actions/workflows/pages.yml) runs the simulation tests, validates the catalog and builds the site. It updates `gh-pages` only when the compiled files change and deploys the same build to the live URL. Don’t edit `gh-pages` by hand.

Pushes to other branches do not deploy. To republish without a new commit, select **Run workflow** on `main` in GitHub Actions.

## Equipment references

The starter uses a conventional wheel lift with a crossbar and L-arms, straps, chains, and a beacon. [Miller Industries' wheel-lift guide](https://www.millerind.com/info/navigating-the-world-of-light-duty-wreckers-autoloaders) explains crossbars and self-loading gear. Jerr-Dan shows the [integrated](https://www.jerrdan.com/equipment/wreckers/light-duty/integrated) and [independent](https://www.jerrdan.com/equipment/wreckers/light-duty/independent) bodies that inspired the shop rigs. [Ford's F-450 and F-550 chassis cabs](https://www.ford.com/content/dam/brand_ford/en_us/brand/towing/pdf/2026-Ford-Super-Duty-Chassis-Cab-Towing-Guide-v3.pdf) are size references, not licensed models. The game uses its own hookup tolerances, braking, and prices rather than real ratings.

This is a WebGL 2 browser prototype with keyboard and touch controls, not a native iOS build.

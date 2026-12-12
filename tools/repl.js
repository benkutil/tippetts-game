import repl from 'node:repl';
import { STEP } from '../src/game/drive.js';
import { createSession } from '../src/game/session.js';

console.log('Pine Ridge simulation · paused at spawn · .truck for commands');
const shell = repl.start('truck> ');
shell.context.truck = createSession({ paused: true }).controls;
shell.defineCommand('truck', {
  help: 'Show simulation commands',
  action() {
    console.log(`truck.inspect()                        Read the current state
truck.step(60, { throttle: 1 })        Drive forward for ${60 * STEP} second
truck.step(30, { steer: 1, brake: true })
truck.setCamera('cab')                 Select chase or cab
truck.setMode('practice', 'hook')      Practice 'stop', 'hook' or 'tow'
truck.setMode('free')                  Drive without a dispatch
truck.setFreeTruck('self-loader')      Test a truck in Free Play
truck.setFreeLoad('utility-suv')        Tow a vehicle in Free Play (null for solo)
truck.setMode('missions')              Resume the saved drive
truck.acceptMission()                  Take the incoming call
truck.interact()                       Hook up or unload when in position
truck.purchase('centering-crossbar')   Buy a part while stopped at the depot
truck.equipTruck('yard-wrecker')        Switch to an owned rig at the depot
truck.setPreview('peril')               Enable Peril at the depot (or use 'off')
truck.reset()                          Retry a drill or reset the current drive
This prompt is not attached to the browser. For the live game, use truck in browser DevTools.`);
    this.displayPrompt();
  },
});

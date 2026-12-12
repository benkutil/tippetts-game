import { TRUCKS, VEHICLES } from '../game/catalog.js';
import { DRILLS } from '../game/practice.js';

export function setupModes(controls) {
  const byId = id => document.getElementById(id);
  const dialog = byId('modes-dialog');
  const options = dialog.querySelectorAll('[data-mode]');
  const missionOnly = document.querySelectorAll('#dispatch-open, #garage-open, #campaign-wallet, .mission-key');
  const drills = byId('drill-select');
  const actions = document.querySelector('.drill-actions');
  const next = byId('drill-next');
  const trucks = byId('free-truck');
  const loads = byId('free-load');
  let mode, drillIndex;

  for (const drill of DRILLS) drills.add(new Option(drill.title, drill.id));
  for (const truck of TRUCKS) trucks.add(new Option(truck.name, truck.id));
  for (const car of VEHICLES) loads.add(new Option(car.name, car.id));

  byId('modes-open').addEventListener('click', () => dialog.showModal());
  byId('modes-close').addEventListener('click', () => dialog.close());
  for (const button of options) {
    button.addEventListener('click', () => {
      if (button.dataset.mode !== mode) controls.setMode(button.dataset.mode);
      dialog.close();
    });
  }
  drills.addEventListener('change', () => controls.setMode('practice', drills.value));
  next.addEventListener('click', () => controls.setMode('practice', DRILLS[(drillIndex + 1) % DRILLS.length].id));
  byId('drill-retry').addEventListener('click', controls.reset);
  trucks.addEventListener('change', () => controls.setFreeTruck(trucks.value));
  loads.addEventListener('change', () => controls.setFreeLoad(loads.value || null));
  for (const select of [drills, trucks, loads]) select.addEventListener('change', () => select.blur());

  function drawPractice({ drill, mission, interaction }) {
    if (DRILLS[drillIndex]?.id !== drill) {
      drillIndex = DRILLS.findIndex(item => item.id === drill);
      drills.value = drill;
      byId('drill-number').textContent = `DRILL ${drillIndex + 1} / ${DRILLS.length}`;
      next.textContent = drillIndex === DRILLS.length - 1 ? 'First drill' : 'Next drill';
    }
    if (actions.hidden !== !mission.complete) actions.hidden = !mission.complete;
    if (mission.complete) {
      setText('drill-guidance', 'Drill complete');
      setText('drill-feedback', drill === 'hook' ? 'Hatchback secured.' :
        `${drill === 'stop' ? 'Truck stopped' : 'Car delivered'} ${mission.distance.toFixed(1)} m from center.`);
      return;
    }
    setText('drill-guidance', DRILLS[drillIndex].guidance);
    let feedback;
    if (interaction) feedback = interaction === 'hook' ? 'Ready to hook up' : 'Ready to unload';
    else if (drill === 'hook') feedback = `${mission.distance.toFixed(1)} m to hook · ${mission.aligned ? 'Aligned' : 'Straighten the truck'}`;
    else feedback = `${mission.distance.toFixed(1)} m to bay center`;
    setText('drill-feedback', feedback);
  }

  function drawFree({ truckId, mission, interaction }, stopped) {
    if (trucks.disabled !== !stopped) trucks.disabled = loads.disabled = !stopped;
    if (trucks.value !== truckId) trucks.value = truckId;
    const parked = mission.phase === 'search';
    const load = parked ? 'parked' : mission.vehicleId ?? '';
    if (loads.value !== load) loads.value = load;
    if (parked) setText('free-guidance', interaction ? 'Ready to hook up again.' : 'Line up with the parked car and stop to hook up.');
    else if (load) setText('free-guidance', stopped ? 'Ready to drop the vehicle here.' : 'Stop anywhere to drop your load or switch rigs.');
    else setText('free-guidance', stopped ? 'Choose a load or explore on your own.' : 'Stop to switch trucks or add a load.');
  }

  function setText(id, value) {
    const element = byId(id);
    if (element.textContent !== value) element.textContent = value;
  }

  function draw(state) {
    const campaign = state.campaign;
    if (campaign.mode !== mode) {
      mode = campaign.mode;
      for (const button of options) {
        const active = button.dataset.mode === mode;
        button.setAttribute('aria-pressed', String(active));
        if (active) setText('mode-name', button.querySelector('strong').textContent);
      }
      for (const element of missionOnly) element.hidden = mode !== 'missions';
      byId('practice-hud').hidden = mode !== 'practice';
      byId('free-hud').hidden = mode !== 'free';
      setText('reset-label', mode === 'practice' ? 'Retry' : 'Reset');
    }
    if (mode === 'practice') drawPractice(campaign);
    if (mode === 'free') drawFree(campaign, state.speed === 0);
  }

  return { dialog, draw };
}

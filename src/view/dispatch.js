import { COMPONENTS, TRUCKS } from '../game/catalog.js';
import { setupModes } from './modes.js';
import '../dispatch.css';

const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const STOPPED_SPEED = 0.05;

export function setupDispatch(controls) {
  const byId = id => document.getElementById(id);
  const incoming = byId('dispatch-incoming');
  const missionHud = byId('mission-hud');
  const dispatchDialog = byId('dispatch-dialog');
  const garageDialog = byId('garage-dialog');
  const dispatchButton = byId('dispatch-open');
  const garageButton = byId('garage-open');
  const callButton = byId('dispatch-call-open');
  const acceptButton = byId('mission-accept');
  const interactionButton = byId('interaction-action');
  const modes = setupModes(controls);
  const isOpen = () => dispatchDialog.open || garageDialog.open || modes.dialog.open;
  const garageCards = [
    ...TRUCKS.map(item => makeCard(item, 'truck')),
    ...COMPONENTS.map(item => makeCard(item, 'component')),
  ];
  const trucksList = byId('garage-trucks');
  const componentsList = byId('garage-components');
  for (const card of garageCards) {
    (card.kind === 'truck' ? trucksList : componentsList).append(card.element);
  }

  let latestState = {};
  let latestCampaign = {};
  let latestMission = null;

  function formatMoney(value) {
    return `$${money.format(Math.round(Number(value) || 0))}`;
  }

  function openDispatch() {
    if (latestMission && !dispatchDialog.open) dispatchDialog.showModal();
  }

  function canUseGarage(state = latestState, campaign = latestCampaign) {
    const mission = campaign.mission;
    const activeJob = mission && mission.phase !== 'offered';
    return Boolean(
      campaign.atBase && campaign.garageAvailable && !activeJob &&
      Number.isFinite(state.speed) && Math.abs(state.speed) < STOPPED_SPEED
    );
  }

  function openGarage() {
    if (canUseGarage() && !garageDialog.open) garageDialog.showModal();
  }

  function closeDialog(dialog) {
    if (dialog.open) dialog.close();
  }
  const previewSelect = byId('playtest-preview');
  previewSelect.addEventListener('change', () => {
    const changed = canUseGarage() && controls.setPreview(previewSelect.value);
    setText(byId('playtest-error'), changed ? '' : latestCampaign.message);
    previewSelect.value = latestCampaign.preview;
  });

  dispatchButton.addEventListener('click', openDispatch);
  callButton.addEventListener('click', openDispatch);
  byId('dispatch-close').addEventListener('click', () => closeDialog(dispatchDialog));
  byId('dispatch-dialog-close').addEventListener('click', () => closeDialog(dispatchDialog));
  acceptButton.addEventListener('click', () => {
    if (latestMission?.phase !== 'offered') return;
    controls.acceptMission();
    closeDialog(dispatchDialog);
  });

  garageButton.addEventListener('click', openGarage);
  byId('garage-close').addEventListener('click', () => closeDialog(garageDialog));
  interactionButton.addEventListener('click', () => {
    if (latestCampaign.interaction) controls.interact();
  });
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    const purchase = target?.closest('[data-garage-purchase]');
    if (purchase && !purchase.disabled && canUseGarage()) {
      controls.purchase(purchase.dataset.itemId);
      return;
    }
    const equip = target?.closest('[data-garage-equip]');
    if (equip && !equip.disabled && canUseGarage()) controls.equipTruck(equip.dataset.itemId);
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]')) return;
    if (isOpen() || event.repeat) return;

    if (event.code === 'KeyM') {
      event.preventDefault();
      modes.dialog.showModal();
    } else if (event.code === 'KeyJ' && latestMission) {
      event.preventDefault();
      openDispatch();
    } else if (event.code === 'KeyG' && canUseGarage()) {
      event.preventDefault();
      openGarage();
    } else if (event.code === 'KeyE' && latestCampaign.interaction) {
      event.preventDefault();
      controls.interact();
    }
  });

  function draw(state) {
    latestState = state;
    latestCampaign = state.campaign ?? {};
    modes.draw(state);
    latestMission = latestCampaign.mode === 'missions' ? latestCampaign.mission : null;
    const campaign = latestCampaign;
    const mission = latestMission;
    setDisabled(interactionButton, !campaign.interaction);
    setText(byId('interaction-label'), campaign.interaction === 'hook' ? 'Hook vehicle' :
      campaign.interaction === 'unload' ? (campaign.mode === 'free' ? 'Drop vehicle' : 'Unload delivery') : 'Hook / unload');
    if (!mission) {
      setHidden(incoming, true);
      setHidden(missionHud, true);
      closeDialog(dispatchDialog);
      closeDialog(garageDialog);
      const status = campaign.mode === 'practice' ? (campaign.mission.complete ? 'Drill complete' : 'Skills Practice') :
        campaign.mission.phase === 'towing' ? `Towing ${campaign.mission.vehicleName}` : 'Free Play';
      setText(byId('campaign-status'), status);
      return;
    }
    const wallet = Number(campaign.wallet) || 0;
    const offered = mission.phase === 'offered';
    const vehicle = mission.vehicleName;
    const pickup = mission.pickupLabel;

    setHidden(incoming, !offered || Boolean(campaign.peril?.receipt));
    if (offered) {
      setText(byId('dispatch-call-title'), mission.title || 'Recovery request');
      setText(byId('dispatch-call-summary'), `Recover ${vehicle} from ${pickup}.`);
      setText(byId('dispatch-call-reward'), `REWARD ${formatMoney(mission.reward)}`);
    }

    setHidden(missionHud, offered && !campaign.peril?.receipt);
    setText(byId('mission-title'), mission.title);
    const peril = mission.preview === 'peril';
    const briefing = 'The longer paved loop is safest but burns fuel. The ford is marked by blue posts; current pushes sideways, so use the marked shallow section and slow down when loaded. The ridge trail is steep loose gravel and can pull the rig downhill—brake early.';
    const guidance = offered
      ? 'A new call is waiting. Open Dispatch and accept it when you are ready.'
      : mission.phase === 'towing'
        ? `Pull the ${vehicle} fully inside the striped bay. Stop, then unload.`
        : `At the marker, line up your rear lift with the ${vehicle}’s front. Stop, then hook up.`;
    setText(byId('mission-guidance'), guidance);
    const interaction = campaign.interaction === 'hook'
      ? 'Ready to hook the vehicle.'
      : campaign.interaction === 'unload'
        ? 'Ready to unload the delivery.'
        : '';
    setText(byId('mission-interaction'), interaction);
    setHidden(byId('mission-interaction'), !interaction);
    setText(byId('dispatch-peril-briefing'), peril ? `Peril route briefing: ${briefing}` : '');
    setHidden(byId('dispatch-peril-briefing'), !peril);
    const perilConditions = campaign.peril;
    const receipt = perilConditions?.receipt;
    const activePeril = perilConditions && !offered;
    setHidden(byId('peril-readout'), !activePeril && !receipt);
    setHidden(byId('peril-condition'), !activePeril);
    setHidden(byId('peril-fuel'), !activePeril);
    if (activePeril) {
      setText(byId('peril-condition'), `Cargo condition: ${Math.round(perilConditions.condition)}%`);
      setText(byId('peril-fuel'), `Fuel used: ${perilConditions.fuel.toFixed(1)} L`);
    }
    setText(byId('peril-warning'), perilConditions?.warning || '');
    setHidden(byId('peril-warning'), !perilConditions?.warning);
    setHidden(byId('peril-receipt'), !receipt);
    if (receipt) {
      setText(byId('peril-receipt-gross'), `Gross: ${formatMoney(receipt.gross)}`);
      setText(byId('peril-receipt-damage'), `Damage: −${formatMoney(receipt.damage)}`);
      setText(byId('peril-receipt-fuel-cost'), `Fuel: −${formatMoney(receipt.fuelCost)}`);
      setText(byId('peril-receipt-net'), `Net: ${formatMoney(receipt.net)}`);
    }

    setDisabled(dispatchButton, false);
    setDisabled(callButton, !offered);
    setHidden(acceptButton, !offered);
    setText(byId('dispatch-dialog-title'), mission.title);
    setText(byId('dispatch-dialog-summary'), `Recover ${vehicle} from ${pickup}.`);
    setText(byId('dispatch-vehicle'), vehicle);
    setText(byId('dispatch-pickup'), pickup);
    setText(byId('dispatch-reward'), formatMoney(mission.reward));
    setText(byId('dispatch-dialog-status'), offered
      ? 'Review the details, then accept when you are ready.'
      : mission.phase === 'towing'
        ? 'Mission in progress: deliver the vehicle to the depot bay.'
        : 'Mission in progress: locate and hook the vehicle at the pickup.');

    const status = campaign.message || (offered
      ? 'Incoming call'
      : mission?.phase === 'search'
        ? 'Find pickup'
        : mission?.phase === 'towing'
          ? 'Tow to depot'
          : campaign.atBase ? 'At Pine Ridge depot' : 'No active job');
    setText(byId('campaign-status'), status);
    setText(byId('campaign-wallet'), `Wallet ${formatMoney(wallet)}`);
    setText(byId('garage-wallet'), formatMoney(wallet));

    const truck = TRUCKS.find(item => item.id === campaign.truckId);
    setText(byId('garage-truck-name'), truck?.name || campaign.truckId || 'No truck equipped');
    const installed = COMPONENTS
      .filter(item => (campaign.ownedComponents || []).includes(item.id))
      .map(item => item.name);
    setText(byId('garage-installed-components'), installed.length ? installed.join(', ') : 'Standard equipment');

    const garageReady = canUseGarage(state, campaign);
    const garageReason = !campaign.atBase
      ? 'Return to the depot to use the garage.'
      : mission && mission.phase !== 'offered'
        ? 'Finish or abandon your active job before using the garage.'
        : !Number.isFinite(state.speed) || Math.abs(state.speed) >= STOPPED_SPEED
          ? 'Stop the truck at the depot to use the garage.'
          : !campaign.garageAvailable
            ? 'Garage unavailable right now.'
            : 'Parked at the depot. Garage ready.';
    setText(byId('garage-availability'), garageReason);
    setDisabled(garageButton, !garageReady);
    setAttribute(garageButton, 'aria-label', garageReady ? 'Open garage' : `Garage unavailable. ${garageReason}`);
    setAttribute(garageButton, 'title', garageReason);

    for (const card of garageCards) updateCard(card, wallet, campaign, garageReady);
    if (previewSelect.value !== campaign.preview) previewSelect.value = campaign.preview;
    setDisabled(previewSelect, !garageReady);
    if (garageDialog.open && !garageReady) closeDialog(garageDialog);
  }

  function makeCard(item, kind) {
    const element = document.createElement('article');
    element.className = 'catalog-card';
    const heading = document.createElement('h4');
    heading.textContent = item.name;
    const description = document.createElement('p');
    description.className = 'catalog-description';
    description.textContent = item.description || '';
    const price = document.createElement('p');
    price.className = 'catalog-price';
    price.textContent = `Cost ${formatMoney(item.price)}`;
    const status = document.createElement('p');
    status.className = 'catalog-item-status';
    status.setAttribute('role', 'status');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.itemId = item.id;
    element.append(heading, description, price, status, button);
    return { item, kind, element, status, button };
  }

  function updateCard(card, wallet, campaign, garageReady) {
    const { item, kind, status, button } = card;
    const owned = kind === 'truck'
      ? (campaign.ownedTrucks || []).includes(item.id)
      : (campaign.ownedComponents || []).includes(item.id);
    const equipped = kind === 'truck' && campaign.truckId === item.id;
    const shortfall = Math.max(0, Number(item.price) - wallet);
    const label = kind === 'truck'
      ? equipped ? 'Equipped' : owned ? `Switch to ${item.name}` : `Buy ${formatMoney(item.price)}`
      : owned ? 'Installed' : `Buy ${formatMoney(item.price)}`;
    const reason = owned
      ? kind === 'truck' ? equipped ? 'Currently equipped.' : 'Owned. Select to switch trucks.' : 'Installed on your rig.'
      : wallet < Number(item.price) ? `Need ${formatMoney(shortfall)} more to purchase.` : 'Ready to purchase.';
    setText(status, reason);
    setAction(button, 'data-garage-purchase', owned ? null : kind);
    setAction(button, 'data-garage-equip', kind === 'truck' && owned ? item.id : null);
    setText(button, label);
    setDisabled(button, !garageReady || (kind === 'truck' ? equipped : owned) || (!owned && wallet < Number(item.price)));
    setAttribute(button, 'title', !garageReady
      ? 'Available only while parked at the depot with no active job.'
      : reason);
  }

  return { draw, isOpen };
}

function setText(element, value) {
  const text = String(value ?? '');
  if (element.textContent !== text) element.textContent = text;
}

function setHidden(element, hidden) {
  if (element.hidden !== hidden) element.hidden = hidden;
}

function setDisabled(element, disabled) {
  if (element.disabled !== disabled) element.disabled = disabled;
}

function setAttribute(element, name, value) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function setAction(element, attribute, value) {
  if (value == null) {
    if (element.hasAttribute(attribute)) element.removeAttribute(attribute);
  } else {
    setAttribute(element, attribute, value);
  }
}

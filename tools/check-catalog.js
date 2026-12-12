import Ajv from 'ajv';
import catalog from '../src/game/catalog.json' with { type: 'json' };
import schema from '../src/game/catalog.schema.json' with { type: 'json' };
import { DROPOFFS, PICKUPS } from '../src/game/map.js';
import { PREVIEWS } from '../src/game/local-flags.js';

const validate = new Ajv({ allErrors: true }).compile(schema);
if (!validate(catalog)) {
  throw new Error(validate.errors.map(error => `${error.instancePath || '/'}: ${error.message}`).join('\n'));
}
const { trucks, components, missions, vehicles } = catalog;
function unique(rows, group) {
  const ids = new Set();
  for (const { id } of rows) {
    if (ids.has(id)) throw new Error(`${group}: duplicate ID ${id}`);
    ids.add(id);
  }
  return ids;
}
unique([...trucks, ...components], 'Shop');
unique(missions, 'Mission');
for (const preview of PREVIEWS) {
  if (!missions.some(mission => (mission.preview ?? 'off') === preview)) {
    throw new Error(`No mission for playtest selection: ${preview}.`);
  }
}
const vehicleIds = unique(vehicles, 'Vehicle');
if (trucks[0].id !== 'yard-wrecker' || trucks[0].price !== 0 || trucks.slice(1).some(truck => !truck.price)) {
  throw new Error('The first shop truck must be the only free rig: yard-wrecker.');
}
for (const mission of missions) {
  if (!vehicleIds.has(mission.vehicleId)) throw new Error(`${mission.id}: unknown vehicle ${mission.vehicleId}`);
  if (!Object.hasOwn(PICKUPS, mission.pickupId)) throw new Error(`${mission.id}: unknown pickup ${mission.pickupId}`);
  if (!Object.hasOwn(DROPOFFS, mission.dropoffId)) throw new Error(`${mission.id}: unknown drop-off ${mission.dropoffId}`);
  const { halfLengthM, halfWidthM } = vehicles.find(v => v.id === mission.vehicleId);
  const { halfX, halfZ } = DROPOFFS[mission.dropoffId];
  if (Math.max(halfLengthM, halfWidthM) >= Math.max(halfX, halfZ) || Math.min(halfLengthM, halfWidthM) >= Math.min(halfX, halfZ)) {
    throw new Error(`${mission.id}: vehicle does not fit in the drop-off`);
  }
}
console.log(`Catalog valid: ${missions.length} job templates, ${vehicles.length} rescue vehicles, ${trucks.length} rigs, ${components.length} components.`);

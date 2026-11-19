// Campaign geometry uses cell coordinates. Stage scripts and all narrative text stay in story/.
import { CAMPAIGN as STORY } from '../story/campaign.js';
import { geometry, area, centre, corners, mulberry, mirrorOf } from './fps-layouts-gen.js';

const FLOOR_T = 1, CRATE_T = 4, LM_T = 7;
const room = (name, x, y, w, h, outside = false) => ({ name, x, y, w, h, outside });
const R = room;
// Body kind for a named squadmate (mission allies, stage allies, held parties).
const allyKind = name => name.includes('Torv') ? 'torv' : name.includes('Vrax') ? 'warden' : /HOB|Frame/.test(name) ? 'frame' : 'officer';

// Each stage names its own combat space; repeated names deliberately revisit a location.
// The damaged Meridian keeps Deck 4's footprint, with a newly opened bridge/vault/engineering route.
const meridian = () => [R('security', 3, 29, 11, 12), R('armory', 5, 15, 10, 10), R('corridor', 17, 31, 48, 5),
  R('bay', 24, 5, 27, 21), R('cargo', 24, 43, 28, 20), R('quarters', 62, 19, 18, 27), R('lift', 69, 51, 10, 11)];

export const LAYOUTS = [
  // M1 adds the med bay + galley (south-west), Bay Control (glass over the bay) and the life support generators (east) to Deck 4.
  { size: [104, 80], rooms: [...meridian(), R('medbay', 3, 46, 15, 11), R('galley', 3, 62, 17, 14), R('bayctl', 52, 6, 12, 10), R('lifesup', 84, 20, 16, 16)],
    links: ['security-armory', 'security-corridor', 'corridor-bay', 'corridor-cargo', 'corridor-quarters', 'quarters-lift', 'security-medbay', 'medbay-galley', 'galley-cargo', 'corridor-bayctl', 'bay-bayctl', 'quarters-lifesup'],
    sites: ['armory', 'security', 'corridor', 'medbay', 'galley', 'medbay', 'cargo', 'cargo', 'cargo', 'cargo', 'bayctl', 'bay', 'bay', 'quarters', 'quarters', 'quarters', 'lifesup', 'lifesup', 'lifesup', 'lift', 'lift'],
    blocks: [[30, 11, 5, 8], [41, 11, 5, 8], [29, 48, 3, 10], [38, 46, 3, 10], [46, 51, 3, 8], [68, 27, 5, 8]], glass: [[51, 8, 51, 13]],
    landmarks: [['shuttle', 32, 15], ['shuttle', 43, 15], ['breach', 25, 8], ['breach', 25, 60], ['breach', 77, 22]] },
  // M2: Deck 6 (lift, galley, mess, med) -> cable run -> pumps -> reactor ring (the old ring, moved +18,+22) -> control -> aft hold/lock -> science spur
  { size: [104, 96], rooms: [R('lift', 3, 3, 12, 9), R('galley', 3, 17, 15, 12), R('mess', 22, 17, 18, 12), R('med', 24, 3, 14, 9), R('cable', 5, 34, 8, 34), R('pumps', 3, 72, 16, 12),
      R('north', 40, 39, 33, 7), R('west', 35, 46, 7, 28), R('east', 71, 46, 7, 28), R('south', 40, 73, 33, 7), R('breakerW', 21, 53, 11, 12), R('breakerE', 82, 53, 12, 12),
      R('breakerS', 43, 83, 11, 9), R('control', 59, 83, 16, 9), R('hold', 82, 68, 18, 12), R('lock', 84, 84, 14, 9), R('spur', 60, 28, 16, 6), R('science', 81, 27, 15, 15)],
    links: ['lift-galley', 'galley-mess', 'mess-med', 'galley-cable', 'cable-pumps', 'pumps-breakerW', 'north-west', 'north-east', 'west-south', 'east-south', 'west-breakerW', 'east-breakerE',
      'south-breakerS', 'south-control', 'breakerE-hold', 'hold-lock', 'north-spur', 'spur-science'],
    sites: ['galley', 'mess', 'med', 'pumps', 'pumps', ['north', 'west', 'east', 'south'], ['breakerW', 'breakerE', 'breakerS'], 'south', 'control', 'control', 'hold', ['hold', 'lock'], ['hold', 'lock'], 'lock', 'spur', 'science'],
    glass: [[43, 47, 45, 71], [69, 47, 70, 71]], landmarks: [['shard', 56, 60], ['coolant', 11, 76], ['breach', 98, 88]] },
  // M3: berth -> station lockers -> customs hall -> dockmaster office -> service crawl/clamp relay -> clamps -> fuel manifold -> ring (hold, concourse, west lock)
  //   -> ring market -> habitat spoke -> freight office -> east cargo airlock -> relay spire lift. The old ring keeps its coordinates; new rooms sit in the inner quadrants and outside it.
  { size: [100, 96], rooms: [R('dock', 3, 62, 12, 13), R('north', 15, 8, 53, 7), R('south', 15, 67, 53, 7), R('west', 8, 15, 7, 53), R('east', 67, 15, 7, 53),
      R('office', 33, 33, 16, 16), R('clampN', 35, 2, 12, 7), R('clampE', 73, 35, 7, 12), R('clampS', 35, 73, 12, 7), R('clampW', 2, 35, 7, 12), R('lift', 69, 3, 10, 10),
      R('lockers', 3, 80, 12, 9), R('customs', 19, 82, 16, 12), R('crawl', 17, 36, 14, 3), R('relay', 18, 17, 12, 10), R('fuel', 50, 82, 16, 10), R('market', 52, 18, 13, 11),
      R('hab', 17, 51, 13, 13), R('lockE', 84, 30, 10, 14), R('freight', 84, 52, 14, 12)],
    links: ['dock-south', 'north-west', 'north-east', 'south-west', 'south-east', 'office-north', 'office-east', 'office-south', 'office-west', 'north-clampN', 'east-clampE', 'south-clampS', 'west-clampW', 'north-lift',
      'dock-lockers', 'lockers-customs', 'customs-south', 'crawl-office', 'crawl-relay', 'south-fuel', 'north-market', 'market-east', 'hab-west', 'south-hab', 'clampE-lockE', 'lockE-freight', 'freight-east'],
    bends: { 'customs-south': 27 },
    sites: ['lockers', 'customs', 'office', 'relay', 'relay', ['clampN', 'clampE', 'clampS', 'clampW'], 'fuel', 'east', ['north', 'south', 'east'], 'west', 'market', 'market', 'hab', 'freight', 'lockE', 'lockE', 'lift'],
    blocks: [[54, 47, 6, 10]], landmarks: [['shuttle', 76, 25], ['shuttle', 5, 55], ['coolant', 62, 89], ['market', 61, 20], ['breach', 94, 37]] },
  // M4: berth -> Hadd's service crawl under the stacks -> stacks -> reading rooms -> Archivist's office -> staff lift (Thessaly) -> vaults -> atrium -> spire landings -> relay -> dish gantry -> skiff dock (launch)
  { size: [106, 98], rooms: [R('berth', 4, 83, 12, 12), R('service', 20, 87, 42, 5), R('stacksW', 20, 64, 18, 21), R('stacksE', 43, 64, 18, 21), R('reading', 66, 64, 18, 18), R('archivist', 88, 66, 14, 12),
      R('stafflift', 90, 50, 10, 9), R('vaultW', 6, 46, 13, 12), R('vaultE', 61, 46, 13, 12), R('vaultN', 31, 37, 15, 10), R('atrium', 25, 49, 30, 12), R('landing1', 62, 22, 12, 13), R('landing2', 30, 21, 13, 12),
      R('relay', 29, 4, 26, 14), R('gantry', 62, 4, 20, 13), R('skiff', 86, 3, 16, 13)],
    links: ['berth-service', 'service-stacksE', 'stacksW-stacksE', 'stacksW-atrium', 'stacksE-atrium', 'stacksE-reading', 'reading-archivist', 'archivist-stafflift', 'stafflift-vaultE',
      'atrium-vaultW', 'atrium-vaultE', 'atrium-vaultN', 'vaultN-landing1', 'landing1-landing2', 'landing2-relay', 'relay-gantry', 'gantry-skiff'],
    sites: ['service', ['stacksE', 'stacksW'], 'reading', 'reading', 'archivist', 'stafflift', ['vaultE', 'vaultN', 'vaultW'], 'atrium', 'atrium', 'atrium', 'landing1', 'landing2', 'relay', 'gantry', 'gantry', 'relay', 'skiff', 'skiff'],
    blocks: [[24, 68, 2, 12], [31, 68, 2, 12], [47, 68, 2, 12], [54, 68, 2, 12], [36, 51, 4, 4], [70, 68, 2, 4], [78, 74, 2, 4]], landmarks: [['shard', 38, 53], ['antenna', 66, 7], ['antenna', 77, 13]] },
  { size: [122, 88], rooms: [R('landing', 30, 67, 23, 13, true), R('ridge', 17, 53, 50, 10, true), R('row', 76, 53, 40, 10, true), R('guardpost', 78, 40, 13, 9), R('plant', 98, 35, 20, 13),
      R('dome', 92, 70, 22, 14), R('shaft', 72, 72, 12, 12), R('tunnel', 104, 8, 6, 22), R('head', 80, 8, 12, 10), R('camp', 12, 26, 60, 23, true), R('rigW', 16, 30, 13, 13, true), R('rigE', 55, 30, 13, 13, true),
      R('post', 4, 8, 16, 10), R('mouth', 33, 17, 17, 9), R('vault', 27, 3, 29, 11)],
    links: ['landing-ridge', 'ridge-camp', 'camp-mouth', 'mouth-vault', 'ridge-row', 'row-guardpost', 'row-plant', 'row-dome', 'dome-shaft', 'shaft-landing', 'plant-tunnel', 'tunnel-head', 'head-camp', 'camp-post'],
    bends: { 'head-camp': 76 }, escortStarts: { 'Foreman Saye': 'plant' },
    sites: ['ridge', 'row', 'row', 'guardpost', 'plant', 'plant', 'head', ['rigE', 'rigW'], 'post', 'mouth', ['vault', 'vault', 'vault'], 'mouth', 'camp', 'row', 'row', 'shaft', 'landing'],
    blocks: [[23, 56, 13, 3], [47, 56, 13, 3], [32, 32, 6, 9], [45, 32, 6, 9], [17, 27, 8, 2], [59, 44, 9, 2], [87, 54, 4, 2], [91, 60, 4, 2], [112, 59, 3, 3], [101, 38, 3, 4], [112, 42, 3, 4], [95, 73, 5, 2], [106, 80, 5, 2], [75, 74, 4, 2]],
    landmarks: [['drill', 22, 35], ['drill', 61, 35], ['reactor', 104, 44], ['shelter', 97, 79], ['antenna', 84, 39], ['antenna', 12, 7], ['conveyor', 80, 81]] },
  // M6: arrival -> Main Street -> uplink mast (W) -> reactor district -> coolant tunnel (from the W exchanger shed) -> Reactor Control -> clamps -> exchangers
  // -> shelter dome + clinic (E) -> causeway (two spans, the only road west) -> shuttle field, Field Tower, fuel depot, last shuttle pad
  { size: [120, 100], rooms: [R('arrival', 52, 76, 15, 11, true), R('street', 48, 52, 24, 16, true), R('mast', 26, 52, 14, 12, true), R('reactor', 44, 22, 32, 18, true),
      R('tunnel', 22, 5, 22, 5), R('control', 54, 3, 16, 11), R('heatW', 24, 22, 13, 12), R('heatE', 84, 22, 13, 12), R('shelter', 86, 50, 18, 18), R('clinic', 104, 30, 13, 11),
      R('causeway', 70, 90, 36, 5, true), R('causewayW', 14, 90, 52, 5, true), R('field', 3, 56, 17, 30, true), R('tower', 22, 38, 10, 9), R('depot', 24, 72, 12, 10, true), R('shuttle', 3, 36, 14, 12, true)],
    links: ['arrival-street', 'street-mast', 'street-reactor', 'reactor-control', 'reactor-heatW', 'reactor-heatE', 'heatW-tunnel', 'tunnel-control', 'street-shelter', 'shelter-clinic',
      'causeway-shelter', 'causewayW-causeway', 'causewayW-field', 'field-depot', 'field-shuttle', 'shuttle-tower'],
    sites: ['street', 'mast', 'reactor', 'tunnel', 'control', ['reactor', 'reactor', 'reactor'], 'reactor', ['heatW', 'heatE'], 'heatE', 'shelter', 'shelter', 'clinic', 'shelter',
      'causeway', 'field', 'tower', 'depot', 'field', 'causewayW', 'shuttle'], escortStarts: { 'Dome Marshal Isse Ketter': 'causeway' },
    blocks: [[51, 55, 4, 5], [65, 55, 4, 5], [48, 34, 4, 3], [68, 25, 4, 3], [5, 60, 4, 5], [15, 76, 3, 4], [92, 54, 3, 3], [27, 75, 3, 2]],
    landmarks: [['reactor', 60, 30], ['shelter', 95, 56], ['antenna', 33, 56], ['shuttle', 8, 40], ['coolant', 90, 25]] },
  // M7: dock -> ore intake (alarm trunk) -> assembly halls -> control (logs) -> forge N -> Quartermaster's office -> proving floor (strider) -> forge C/S -> shipping racks -> smelter -> lifeboat bay -> dock
  { size: [122, 82], rooms: [R('dock', 3, 32, 13, 15), R('assemblyW', 23, 17, 17, 46), R('assemblyE', 46, 18, 16, 44), R('forgeN', 66, 4, 19, 17), R('forgeC', 67, 30, 18, 17), R('forgeS', 65, 58, 20, 17), R('control', 46, 3, 15, 11), R('smelter', 20, 68, 36, 8),
      R('intake', 3, 5, 16, 15), R('office', 92, 5, 16, 12), R('proving', 90, 24, 28, 34), R('racks', 90, 64, 26, 14), R('boats', 3, 58, 14, 18)],
    links: ['dock-intake', 'intake-assemblyW', 'assemblyW-assemblyE', 'assemblyE-forgeN', 'assemblyE-forgeC', 'assemblyE-forgeS', 'assemblyE-control', 'forgeS-smelter', 'smelter-boats', 'boats-dock',
      'forgeN-office', 'office-proving', 'proving-forgeC', 'forgeS-racks'],
    sites: ['dock', 'dock', 'intake', 'intake', 'assemblyE', 'control', 'control', 'forgeN', 'office', 'office', 'office', 'proving', 'forgeC', 'forgeC', 'forgeS', 'racks', 'racks', 'smelter', 'smelter', 'boats', 'dock'],
    styles: { proving: 'pillars' },
    blocks: [[28, 23, 5, 13], [28, 43, 5, 13], [51, 24, 5, 12], [51, 44, 5, 12], [72, 9, 5, 5], [73, 35, 5, 5], [72, 63, 5, 5], [5, 15, 4, 2], [14, 15, 3, 2], [94, 69, 6, 1], [107, 69, 6, 1], [94, 74, 6, 1], [107, 74, 6, 1]],
    landmarks: [['conveyor', 30, 30], ['conveyor', 53, 50], ['forge', 75, 38], ['forge', 74, 11], ['forge', 74, 65], ['conveyor', 7, 9], ['lifeboat', 2, 62], ['lifeboat', 2, 70]] },
  // M8: stern -> bulkhead (tap) -> engine room -> crew quarters (stealth) -> medbay -> lab -> hold (shelter) -> drone roost -> spine -> mind core -> bridge -> bow collar (Keeper) -> airlock
  { size: [118, 68], rooms: [R('airlock', 3, 26, 10, 12), R('stern', 18, 21, 17, 22, true), R('bulkhead', 39, 25, 11, 14), R('lab', 41, 5, 21, 14), R('hold', 38, 47, 26, 16), R('spine', 55, 27, 24, 5, true), R('bridge', 82, 17, 11, 26),
      R('engine', 16, 49, 18, 14), R('quarters', 16, 3, 20, 13), R('medbay', 66, 5, 13, 11), R('roost', 68, 50, 17, 13), R('core', 66, 36, 13, 10), R('collar', 98, 23, 15, 14)],
    links: ['airlock-stern', 'stern-bulkhead', 'bulkhead-lab', 'bulkhead-hold', 'bulkhead-spine', 'spine-bridge',
      'stern-engine', 'stern-quarters', 'quarters-lab', 'lab-medbay', 'hold-roost', 'spine-core', 'core-roost', 'bridge-collar'],
    sites: ['bulkhead', 'bulkhead', 'engine', 'engine', 'quarters', 'medbay', 'lab', 'lab', 'hold', 'hold', 'hold', 'roost', 'roost', 'core', 'core', 'bridge', 'bridge', 'collar', 'collar', 'airlock'],
    blocks: [[22, 25, 5, 9], [46, 50, 3, 8], [56, 52, 3, 7], [48, 9, 3, 5], [20, 7, 6, 2], [28, 7, 6, 2], [20, 12, 6, 2], [28, 12, 6, 2], [73, 53, 2, 7], [101, 26, 3, 2], [107, 33, 3, 2]],
    landmarks: [['wreck', 24, 30], ['memorial', 51, 57], ['reactor', 27, 56], ['corevault', 72, 41]] },
  // M9: pod -> hull trench -> tightbeam mast (E) -> sensor ridge -> PD blisters -> dorsal hatch -> crew deck -> Speaker's hall -> brig -> gun deck -> navigator's cabin -> keel (nav core) -> shuttle collar
  { size: [130, 94], rooms: [R('pod', 4, 78, 13, 13, true), R('trench', 22, 80, 36, 8, true), R('mast', 62, 76, 14, 14, true), R('ridge', 22, 56, 40, 12, true), R('blisterW', 6, 30, 18, 18, true), R('blisterE', 44, 30, 18, 18, true),
      R('hatch', 26, 6, 14, 14, true), R('crew', 70, 4, 16, 26), R('chapel', 92, 4, 18, 14), R('brig', 114, 4, 12, 14), R('guns', 92, 24, 32, 14), R('nav', 110, 46, 14, 12), R('keel', 88, 48, 18, 15), R('collar', 88, 76, 18, 12)],
    links: ['pod-trench', 'trench-mast', 'trench-ridge', 'ridge-blisterW', 'ridge-blisterE', 'blisterW-hatch', 'blisterE-hatch', 'hatch-crew', 'crew-chapel', 'chapel-brig', 'guns-brig', 'guns-nav', 'nav-keel', 'keel-crew', 'keel-collar'],
    sites: ['trench', 'mast', 'ridge', ['blisterW', 'blisterE'], 'hatch', 'hatch', 'crew', 'crew', 'chapel', 'brig', 'guns', 'guns', 'guns', 'nav', 'keel', 'keel', 'keel', 'keel', 'collar'],
    styles: { guns: 'pillars' },
    blocks: [[30, 81, 3, 3], [47, 84, 3, 3], [28, 59, 5, 3], [50, 63, 5, 3], [10, 34, 5, 5], [52, 34, 5, 5], [76, 10, 3, 12], [96, 27, 4, 2], [116, 27, 4, 2], [96, 34, 4, 2], [116, 34, 4, 2]],
    landmarks: [['antenna', 34, 9], ['turret', 18, 44], ['turret', 56, 44], ['antenna', 70, 80], ['antenna', 40, 59], ['speaker', 97, 8], ['memorial', 105, 8], ['prison', 119, 7], ['gun', 108, 27]] },
  // M10: Deck 4 again (+ med bay N of the armory) -> vault -> Engineering ring -> shard cradle room (S) -> lifeboat bay -> quarters -> Fire Control (E, outer hull) -> last boat (lift) -> bay
  { size: [104, 100], rooms: [...meridian(), R('bridge', 53, 3, 26, 12), R('vault', 5, 46, 13, 15), R('engNorth', 24, 66, 34, 5), R('engSouth', 24, 77, 34, 5), R('engWest', 24, 66, 6, 16), R('engEast', 52, 66, 6, 16), R('lifeboat', 66, 65, 17, 15),
      R('medbay', 3, 2, 16, 10), R('reactor', 30, 87, 22, 10), R('firectl', 86, 22, 14, 14)],
    links: ['security-corridor', 'security-armory', 'corridor-bay', 'corridor-cargo', 'corridor-quarters', 'quarters-lift', 'bay-bridge', 'security-vault', 'cargo-engNorth', 'vault-engWest', 'engNorth-engWest', 'engNorth-engEast', 'engWest-engSouth', 'engEast-engSouth', 'engEast-lifeboat', 'lift-lifeboat',
      'armory-medbay', 'engSouth-reactor', 'quarters-firectl'],
    sites: ['armory', 'corridor', 'medbay', 'medbay', 'vault', 'vault', 'vault', 'engWest', 'reactor', ['engWest', 'engSouth', 'engEast'], 'reactor', 'lifeboat', 'quarters', 'firectl', 'firectl', 'lift', 'lifeboat', 'lift'],
    blocks: [[30, 11, 5, 8], [41, 11, 5, 8], [29, 48, 3, 10], [38, 46, 3, 10], [46, 51, 3, 8], [68, 27, 5, 8], [27, 31, 3, 3], [46, 33, 3, 3], [34, 89, 3, 2], [90, 26, 2, 6]],
    landmarks: [['wreck', 33, 15], ['wreck', 45, 15], ['corevault', 10, 53], ['shard', 41, 73], ['lifeboat', 78, 75], ['cradle', 46, 92]] },
  // M11: quai forecourt -> checkpoint -> guard room (Favre) -> Security Control -> west offices -> records vault -> Harrow hostel (firebombs, chained doors, hold)
  //   -> east offices -> service stairs -> sublevel two lock -> Diadem clean room (Solberg) -> Diadem lab -> vehicle tunnel -> motor pool (cell leader) -> ramp
  { size: [108, 100], rooms: [R('quai', 4, 84, 44, 12, true), R('checkpoint', 6, 62, 16, 15), R('guardroom', 4, 44, 13, 11), R('security', 22, 42, 13, 10), R('office1', 28, 58, 24, 20),
      R('records', 40, 32, 22, 16), R('office2', 60, 58, 22, 20), R('hostel', 58, 84, 34, 12), R('stairs', 90, 56, 12, 14), R('sublock', 90, 30, 14, 12), R('cleanroom', 76, 4, 18, 14),
      R('lab', 30, 4, 40, 18), R('motor', 4, 20, 20, 16), R('ramp', 4, 3, 18, 12, true)],
    links: ['quai-checkpoint', 'checkpoint-guardroom', 'checkpoint-office1', 'guardroom-security', 'office1-security', 'office1-records', 'office1-office2', 'office2-hostel', 'quai-hostel',
      'office2-stairs', 'stairs-sublock', 'sublock-cleanroom', 'cleanroom-lab', 'lab-motor', 'motor-ramp'],
    bends: { 'lab-motor': 27 },
    sites: ['quai', 'checkpoint', 'guardroom', 'security', 'office1', ['records', 'records', 'records'], 'hostel', 'hostel', 'hostel', 'hostel', 'office2', 'sublock', 'sublock', 'sublock', 'cleanroom', ['lab', 'lab'], 'lab', 'motor', 'ramp'],
    blocks: [[33, 60, 3, 6], [44, 71, 3, 6], [64, 60, 3, 6], [77, 71, 3, 5], [36, 16, 5, 4], [60, 15, 5, 5], [8, 24, 5, 3], [16, 31, 5, 3], [66, 87, 4, 3], [82, 92, 4, 2]],
    landmarks: [['diadem', 49, 7], ['mind', 42, 7]] },
  // M12: dock -> customs -> prayer niches -> comms relay -> residential -> ration mess -> farm -> market -> hall (meeting, Mor) -> market -> guard post (shutters)
  //   -> signal gallery (jammers) -> market -> hall (name walls) -> freight spoke -> freight hall (Hesk) -> departure dock. The old rooms keep their coordinates.
  { size: [120, 98], rooms: [R('dock', 3, 58, 12, 15), R('homes1', 21, 51, 17, 20), R('homes2', 43, 55, 17, 18), R('farm', 29, 31, 30, 14), R('market', 65, 29, 25, 21), R('hall', 61, 4, 28, 19), R('spoke', 19, 9, 37, 5), R('departure', 3, 3, 13, 23),
      R('customs', 3, 80, 16, 12), R('niches', 24, 80, 18, 11), R('relay', 48, 82, 16, 12), R('ration', 66, 57, 22, 16), R('post', 97, 30, 18, 18), R('mast', 98, 6, 18, 14), R('freight', 21, 18, 22, 10)],
    links: ['dock-customs', 'customs-niches', 'niches-homes1', 'niches-relay', 'relay-homes2', 'homes1-homes2', 'homes2-ration', 'ration-market', 'homes2-farm', 'farm-market', 'market-hall',
      'market-post', 'post-mast', 'hall-mast', 'hall-spoke', 'spoke-freight', 'freight-departure'],
    sites: ['customs', 'niches', 'relay', 'homes1', 'ration', 'farm', 'hall', 'hall', 'hall', 'market', 'post', 'post', 'mast', 'market', 'hall', 'spoke', 'freight', 'departure', 'departure'],
    blocks: [[25, 55, 3, 10], [48, 60, 3, 8], [34, 35, 19, 2], [34, 40, 19, 2], [70, 34, 3, 7], [80, 39, 5, 3], [27, 83, 2, 5], [37, 83, 2, 5], [70, 60, 3, 6], [81, 60, 3, 6], [101, 34, 3, 8], [104, 9, 6, 2], [26, 21, 3, 4], [36, 21, 3, 4]],
    landmarks: [['algae', 44, 36], ['counting', 75, 7], ['market', 82, 33], ['prayer', 33, 79], ['antenna', 112, 9], ['conveyor', 40, 20]] },
  // M13: collar -> ward station (N) -> barracks -> property hold (S) -> spine -> cell blocks 1/2 -> cell block 3 -> interrogation (tuning rig) -> Warden's gallery
  //   -> seal gear (E of interrogation) -> gallery (hold) -> pod bay (Kordh) -> escape pods -> keel dock (hold while the Shuttle Ilyan couples)
  { size: [126, 72], rooms: [R('collar', 3, 28, 11, 13), R('wardroom', 3, 8, 13, 13), R('barracks', 19, 22, 17, 24), R('stores', 19, 52, 17, 14), R('spine', 37, 32, 28, 5),
      R('cell1', 37, 6, 12, 17), R('cell2', 52, 6, 12, 17), R('cell3', 42, 48, 17, 16), R('interrogation', 66, 46, 14, 17), R('gallery', 70, 10, 12, 33),
      R('seals', 83, 50, 13, 12), R('podbay', 86, 24, 18, 22), R('pods', 108, 22, 9, 26), R('keel', 100, 54, 22, 14)],
    links: ['collar-wardroom', 'collar-barracks', 'barracks-stores', 'barracks-spine', 'spine-cell1', 'spine-cell2', 'spine-cell3', 'spine-gallery', 'cell3-interrogation', 'interrogation-gallery',
      'interrogation-seals', 'seals-podbay', 'gallery-podbay', 'podbay-pods', 'pods-keel'],
    sites: ['wardroom', 'wardroom', 'barracks', 'stores', 'stores', 'spine', ['cell1', 'cell2'], 'cell2', 'cell3', 'interrogation', 'interrogation', 'interrogation', 'gallery', 'gallery',
      'seals', 'gallery', 'podbay', 'pods', 'keel', 'keel', 'keel'],
    blocks: [[24, 27, 4, 11], [73, 19, 2, 7], [78, 31, 2, 7], [23, 56, 3, 6], [30, 56, 3, 6], [90, 29, 3, 3], [98, 38, 3, 3], [104, 58, 3, 2]],
    glass: [[71, 9, 80, 9], [82, 11, 82, 20], [87, 23, 102, 23], [117, 24, 117, 46]],
    landmarks: [['vrax', 77, 15], ['prison', 42, 10], ['prison', 57, 10], ['cradle', 72, 57], ['lifeboat', 112, 26], ['lifeboat', 112, 43], ['shuttle', 115, 61]] },
  // M14: shuttle ridge -> Field of Marked Stones (survey charges) -> survey post (W) -> ruins -> Hall of the Archons (Keeper Ossek) -> old transit hall under the rim
  //   -> rim watch (stealth) -> conscript pens -> dig-master's hut -> spoil heaps -> Keystone pit (Ruhl, winches) -> back through the transit hall and the Hall -> dunes beacon -> ridge
  { size: [124, 120], rooms: [R('landing', 46, 103, 26, 12, true), R('dunes', 78, 82, 36, 14, true), R('stones', 26, 80, 42, 14, true), R('survey', 4, 80, 16, 12), R('ruins', 12, 58, 56, 16, true),
      R('hall', 74, 58, 22, 16), R('transit', 102, 40, 14, 24), R('rim', 8, 38, 88, 12, true), R('pit', 36, 12, 30, 20, true), R('penW', 8, 10, 16, 16, true), R('penN', 38, 2, 26, 7, true),
      R('penE', 76, 10, 14, 16, true), R('hut', 100, 4, 16, 12), R('spoil', 98, 20, 20, 14, true)],
    links: ['landing-stones', 'stones-survey', 'stones-ruins', 'ruins-hall', 'landing-dunes', 'dunes-hall', 'hall-transit', 'rim-transit', 'transit-spoil', 'rim-pit', 'pit-penW', 'pit-penN', 'pit-penE', 'penE-hut', 'spoil-hut'],
    styles: { transit: 'lanes' },
    sites: ['landing', 'stones', 'stones', 'survey', 'hall', 'hall', 'transit', 'rim', ['penW', 'penN', 'penE'], 'hut', 'spoil', 'pit', ['pit', 'pit', 'pit'], 'rim', 'transit', 'transit', 'hall', 'dunes', 'landing'],
    escortStarts: { 'Keeper Ossek': 'hall', 'Conscript column': 'spoil' },
    blocks: [[18, 59, 4, 5], [30, 68, 4, 5], [50, 59, 4, 5], [58, 68, 4, 4], [20, 40, 8, 3], [66, 40, 9, 3], [40, 14, 6, 5]],
    landmarks: [['memorial', 33, 83], ['memorial', 39, 83], ['memorial', 55, 83], ['memorial', 61, 83], ['memorial', 33, 91], ['memorial', 61, 91], ['antenna', 6, 82], ['inscription', 85, 57],
      ['rail', 109, 46], ['keystone', 42, 16], ['cradle', 58, 16], ['conveyor', 113, 30], ['barge', 104, 86], ['helm', 114, 6]] },
  // M15: flight apron -> Departure Concourse (lifts) -> anchor entry -> North Control (Quishpe) -> West Control -> generator ring -> East Control (stealth)
  //   -> east evacuation corridor -> Climber Loading Bay (Senn, the car) -> coolant galleries -> launch gantry -> back up to North Control. The old powerhouse keeps its coordinates.
  { size: [120, 94], rooms: [R('pad', 58, 3, 24, 11, true), R('entry', 34, 3, 17, 10), R('north', 28, 18, 30, 9), R('west', 16, 26, 9, 29), R('east', 61, 26, 9, 29), R('south', 25, 53, 38, 8), R('controlW', 3, 31, 11, 15), R('controlE', 73, 31, 11, 15),
      R('coolantW', 5, 63, 25, 14), R('coolantE', 56, 63, 26, 14), R('gantry', 34, 68, 17, 14), R('concourse', 88, 4, 24, 16), R('evacE', 98, 26, 7, 42), R('climbers', 88, 74, 28, 16)],
    links: ['entry-north', 'north-west', 'north-east', 'west-south', 'east-south', 'west-controlW', 'east-controlE', 'south-coolantW', 'south-coolantE', 'coolantW-gantry', 'coolantE-gantry',
      'pad-entry', 'pad-concourse', 'concourse-evacE', 'controlE-evacE', 'evacE-climbers', 'climbers-coolantE'],
    sites: ['concourse', 'concourse', 'concourse', 'entry', 'north', 'north', 'controlW', 'controlW', ['west', 'south'], 'controlE', 'controlE', 'controlE', 'evacE', 'climbers', 'climbers', ['climbers', 'climbers'], 'coolantE', 'gantry', 'gantry', 'gantry', ['coolantW', 'coolantE'], 'north'],
    blocks: [[92, 77, 3, 2], [108, 77, 3, 2], [92, 85, 3, 2], [108, 85, 3, 2]],
    glass: [[26, 28, 28, 51], [58, 28, 60, 51]], landmarks: [['shard', 43, 40], ['ejection', 42, 76], ['shuttle', 64, 6], ['rail', 101, 81]] },
  // M16: Dock Nine Control -> dock gantry (clamps) -> umbilical gallery (shore power) -> docking spine -> door stations -> refit shop (Pruitt, Amadi) -> crew halls
  //   -> torpedo magazine (charges) -> coolant trunk (stealth) -> reactor deck (scuttle, Orvek, hold) -> bridge (Tave, helm) -> mind-cradle (carry, seat, defend). Old ship rooms moved +12 y.
  { size: [112, 100], rooms: [R('yard', 3, 64, 15, 13), R('dock', 3, 39, 12, 16), R('umbilical', 3, 14, 14, 16), R('spine', 20, 41, 14, 11), R('hallW', 40, 25, 12, 40), R('hallE', 59, 26, 12, 39), R('cradle', 41, 68, 29, 12),
      R('reactor', 76, 32, 14, 31), R('port', 24, 17, 12, 13), R('starboard', 24, 62, 12, 15), R('refit', 22, 84, 18, 12), R('bridge', 42, 2, 26, 15), R('magazine', 76, 72, 16, 16), R('coolant', 98, 30, 8, 52)],
    links: ['yard-dock', 'dock-umbilical', 'dock-spine', 'spine-port', 'spine-starboard', 'starboard-refit', 'port-hallW', 'starboard-hallW', 'hallW-hallE', 'hallW-cradle', 'hallE-cradle', 'hallE-reactor', 'bridge-hallE',
      'cradle-magazine', 'magazine-coolant', 'coolant-reactor'],
    sites: ['dock', 'dock', 'dock', 'umbilical', 'spine', ['port', 'starboard'], 'refit', 'refit', ['hallW', 'hallE'], 'magazine', 'magazine', 'coolant', 'reactor', 'reactor', 'reactor', 'bridge', 'bridge', 'cradle', 'cradle', 'cradle'],
    blocks: [[44, 31, 3, 9], [44, 48, 3, 9], [63, 32, 3, 9], [63, 48, 3, 9], [78, 36, 10, 5], [79, 76, 2, 8], [87, 76, 2, 8], [27, 88, 6, 2], [47, 6, 4, 2], [59, 6, 4, 2]],
    landmarks: [['speaker', 55, 73], ['prayer', 48, 27], ['prayer', 39, 40], ['prayer', 71, 50], ['helm', 55, 5], ['coolant', 102, 44], ['mind', 35, 90]] },
  // M17: boarding tube -> rail trench -> tube clamps (defend) -> hull service lock (W) -> rail 1 (stealth) -> rail capacitors -> rail pits -> drone racks (E)
  //   -> Handler Hall (Teruk; Reinholt stays) -> bunker approach (walker) -> control bunker -> Hive command deck (Ghresh, via the spire roof) -> spire -> approach -> tube. Old rooms moved 10 cells south.
  { size: [130, 96], rooms: [R('tube', 40, 81, 15, 11, true), R('trench', 10, 69, 77, 7, true), R('rail1', 8, 20, 10, 44, true), R('rail2', 28, 20, 10, 44, true), R('rail3', 56, 20, 10, 44, true), R('rail4', 77, 20, 10, 44, true),
      R('bunkerFront', 39, 44, 15, 20, true), R('bunker', 39, 25, 15, 13), R('spire', 39, 13, 15, 9, true), R('lock', 12, 81, 14, 11), R('racks', 94, 46, 32, 18, true), R('handlers', 94, 14, 24, 20), R('command', 14, 2, 20, 13)],
    links: ['tube-trench', 'trench-rail1', 'trench-rail2', 'trench-rail3', 'trench-rail4', 'trench-bunkerFront', 'rail2-bunkerFront', 'rail3-bunkerFront', 'bunkerFront-bunker', 'bunker-spire',
      'trench-lock', 'rail4-racks', 'trench-racks', 'handlers-rail4', 'handlers-racks', 'spire-command'],
    sites: ['trench', 'trench', 'tube', 'lock', 'rail1', ['rail1', 'rail2', 'rail3', 'rail4'], 'rail4', 'racks', 'handlers', 'handlers', 'handlers', 'bunkerFront', 'bunker', 'bunker', 'bunker', 'command', 'spire', 'bunkerFront', 'tube'],
    blocks: [[11, 36, 3, 13], [31, 36, 3, 13], [59, 36, 3, 13], [80, 36, 3, 13], [98, 49, 9, 2], [113, 49, 9, 2], [98, 59, 9, 2], [113, 59, 9, 2], [99, 18, 2, 4], [111, 18, 2, 4], [99, 27, 2, 4], [111, 27, 2, 4]],
    landmarks: [['rail', 13, 27], ['rail', 33, 27], ['rail', 61, 27], ['rail', 82, 27], ['antenna', 46, 15], ['turret', 70, 72], ['conveyor', 103, 54], ['conveyor', 117, 54], ['prayer', 105, 16], ['helm', 19, 5]] },
  // M18: breach point -> hangar floor -> Door Control (SE, outer door lock) -> gantries -> deck crew hold (E, stealth) -> turret power room -> gantry turrets
  //   -> fuel store (SW, igniters) -> ready room -> blast doors (hold) -> hangar floor (Okoye's shuttle) -> ready room -> marshalling yard -> spine gate (NE). Old rooms keep their coordinates.
  { size: [120, 88], rooms: [R('entry', 38, 72, 15, 11), R('hangar', 15, 26, 63, 41), R('gantryW', 5, 19, 6, 49), R('gantryE', 82, 19, 6, 49), R('ready', 36, 13, 21, 10), R('yard', 17, 3, 61, 10),
      R('doorctl', 62, 74, 16, 10), R('fuel', 14, 73, 18, 11), R('crewhold', 94, 44, 18, 14), R('power', 94, 22, 16, 12), R('spine', 92, 3, 24, 11)],
    links: ['entry-hangar', 'hangar-gantryW', 'hangar-gantryE', 'gantryW-ready', 'gantryE-ready', 'hangar-ready', 'ready-yard', 'entry-doorctl', 'entry-fuel', 'hangar-fuel', 'gantryE-crewhold', 'crewhold-power', 'gantryE-power', 'yard-spine'],
    escortStarts: { 'Chief Okoye': 'hangar' },
    sites: ['entry', 'hangar', 'doorctl', 'doorctl', ['gantryW', 'gantryE'], 'crewhold', 'crewhold', 'crewhold', 'power', ['gantryE', 'gantryW'], 'fuel', 'fuel', 'fuel',
      'ready', 'ready', 'ready', 'hangar', 'ready', 'yard', 'yard', 'spine'],
    blocks: [[24, 34, 7, 13], [62, 34, 7, 13], [40, 40, 12, 14], [24, 54, 7, 7], [62, 54, 7, 7], [17, 76, 3, 5], [27, 76, 3, 5], [99, 47, 2, 8], [105, 47, 2, 8], [98, 6, 4, 2], [106, 9, 4, 2]],
    landmarks: [['raider', 27, 40], ['raider', 65, 40], ['launchpit', 46, 47], ['coolant', 22, 80], ['turret', 85, 21], ['turret', 8, 21], ['reactor', 102, 27], ['helm', 110, 8]] },
  // M19: breach -> muster post (W) -> coolant pump galleries (stealth) -> tuners' gallery -> cradle SE -> reactor hall -> evac corridor -> dependants' quarters -> lifeboat bay
  //   -> coolant bleed deck (N) -> four cradles -> barge berth (NE) -> back to the breach. The old hall/cradles/evac keep their coordinates; breach-hall is closed (welded doors).
  { size: [128, 108], rooms: [R('breach', 32, 71, 20, 11), R('hall', 20, 21, 46, 44), R('cradleNW', 4, 5, 22, 17), R('cradleNE', 59, 5, 22, 17), R('cradleSW', 4, 59, 22, 16), R('cradleSE', 59, 59, 22, 16), R('evacN', 72, 27, 10, 13), R('evacS', 72, 45, 10, 11),
      R('muster', 4, 86, 22, 13), R('pumps', 32, 88, 22, 16), R('tuners', 62, 86, 18, 13), R('nursery', 90, 26, 22, 18), R('boats', 90, 50, 34, 14), R('bleed', 31, 3, 22, 13), R('berth', 90, 3, 34, 17)],
    links: ['hall-cradleNW', 'hall-cradleNE', 'hall-cradleSW', 'hall-cradleSE', 'cradleNE-evacN', 'evacN-evacS', 'evacS-cradleSE',
      'breach-pumps', 'muster-pumps', 'pumps-tuners', 'tuners-cradleSE', 'evacN-nursery', 'nursery-boats', 'bleed-hall', 'cradleNE-berth'],
    sites: ['muster', 'pumps', 'tuners', 'hall', ['evacN', 'evacS'], 'nursery', 'nursery', 'boats', 'boats', 'bleed', 'bleed', ['cradleNW', 'cradleNE', 'cradleSW', 'cradleSE'], 'hall', 'berth', 'berth', 'berth', 'breach'],
    blocks: [[32, 32, 22, 22], [37, 91, 2, 4], [47, 97, 2, 4], [98, 7, 3, 2], [114, 14, 3, 2]],
    landmarks: [['coolant', 43, 43], ['cradle', 15, 13], ['cradle', 70, 13], ['cradle', 15, 67], ['cradle', 70, 67], ['coolant', 36, 100], ['lifeboat', 96, 52], ['lifeboat', 118, 52], ['prayer', 101, 27], ['speaker', 6, 88]] },
  // M20: spine entry -> lower spine -> Boat Gallery (E, clamps, hold) -> Oath Hall (stealth) -> Gyro Gallery (governors) -> east chapel -> lockouts (E, W)
  //   -> upper spine (waves) -> Bridge Antechamber (door spike) -> bridge (Mor, helm, address, hold) -> Officers' Deck (W) -> ladder -> Vow's tube. Old rooms keep their coordinates except the tube.
  { size: [112, 94], rooms: [R('entry', 29, 79, 17, 11), R('spine1', 20, 62, 34, 10), R('spine2', 32, 39, 14, 18), R('chapelW', 7, 31, 17, 15), R('chapelE', 53, 31, 17, 15), R('bridge', 18, 3, 41, 22),
      R('boats', 64, 58, 30, 16), R('oath', 80, 36, 24, 16), R('gyro', 76, 8, 26, 16), R('ante', 31, 28, 16, 8), R('officers', 5, 8, 11, 16), R('tube', 4, 50, 12, 10)],
    links: ['entry-spine1', 'spine1-spine2', 'spine2-chapelW', 'spine2-chapelE', 'spine1-boats', 'boats-oath', 'oath-gyro', 'gyro-chapelE', 'spine2-ante', 'ante-bridge', 'bridge-officers', 'officers-tube'],
    bends: { 'officers-tube': 3 },
    sites: ['entry', 'spine1', 'boats', 'boats', 'boats', 'oath', 'gyro', 'chapelE', ['chapelE', 'chapelW'], 'spine2', 'ante', 'bridge', 'bridge', 'bridge', 'bridge', 'bridge', 'officers', 'tube'],
    blocks: [[24, 66, 8, 3], [39, 42, 3, 8], [26, 9, 3, 7], [48, 9, 3, 7], [84, 40, 3, 3], [97, 46, 3, 3]],
    landmarks: [['helm', 39, 10], ['fire', 22, 63], ['lifeboat', 70, 60], ['lifeboat', 88, 60], ['prayer', 91, 37], ['memorial', 92, 44], ['reactor', 89, 15], ['fire', 8, 20]] },
  // M21: drop zone (S) -> landing ridge -> Dropship Two wreck (SW, defend) -> gun W -> shelter W (firing plot) -> siege works -> gun C (hold) -> shelter E (stealth, Gunner Vay)
  //   -> spotter mast (E ridge) -> fire-control bunker (Gun-Master Torrath) -> gun E -> works (walkers) -> gate, locks, hold. Old rooms keep their coordinates.
  { size: [124, 106], rooms: [R('lz', 33, 92, 24, 10, true), R('landing', 33, 73, 24, 12, true), R('works', 18, 49, 57, 17, true), R('gunW', 4, 28, 19, 14, true), R('gunC', 36, 25, 19, 15, true), R('gunE', 69, 27, 20, 15, true), R('shelterW', 9, 45, 12, 11), R('shelterE', 74, 45, 12, 11), R('gate', 30, 5, 34, 13), R('lockW', 10, 5, 14, 13), R('lockE', 70, 5, 14, 13), R('barge', 73, 65, 17, 18, true),
      R('crash', 4, 86, 22, 15, true), R('mast', 98, 48, 20, 14, true), R('firectl', 98, 22, 20, 15)],
    links: ['landing-works', 'works-gunW', 'works-gunC', 'works-gunE', 'gunW-shelterW', 'gunE-shelterE', 'gunW-lockW', 'gunE-lockE', 'gunC-gate', 'lockW-gate', 'lockE-gate', 'works-barge',
      'lz-landing', 'lz-crash', 'crash-shelterW', 'shelterE-mast', 'mast-firectl', 'gunE-firectl'],
    sites: ['landing', 'crash', 'crash', 'gunW', 'gunW', 'shelterW', 'shelterW', 'works', 'gunC', 'gunC', 'shelterE', 'shelterE', 'mast', 'mast', 'firectl', 'firectl', 'gunE', 'works', 'gate', ['lockW', 'lockE'], 'gate'],
    blocks: [[26, 53, 5, 7], [62, 53, 5, 7], [40, 54, 12, 4], [40, 95, 3, 3], [50, 95, 3, 3], [18, 90, 3, 2], [102, 52, 3, 2], [112, 57, 3, 2], [103, 26, 2, 4], [112, 31, 2, 4]],
    landmarks: [['gun', 14, 34], ['gun', 45, 31], ['gun', 79, 34], ['barge', 82, 74], ['wreck', 12, 92], ['antenna', 108, 53]] },
  // M22: spire entry -> Root Hall -> Lamp Gallery (Brandvold's team, stays) -> first tier -> second ramp (charges, barricade) -> Choir Walk (stealth) -> second tier
  //   -> Lantern Well (relay) -> third ramp -> third tier -> Hall of Vigil (Seveth) -> third tier -> Gate Antechamber (seal). Old tiers keep their coordinates; ramp2 no longer touches tier2.
  { size: [124, 102], rooms: [R('entry', 32, 80, 19, 12), R('tier1', 10, 60, 64, 14), R('ramp2', 65, 47, 9, 13), R('tier2', 10, 32, 64, 13), R('ramp3', 10, 17, 9, 15), R('tier3', 10, 3, 64, 15),
      R('roots', 58, 84, 26, 14), R('lamps', 58, 76, 26, 7), R('choir', 82, 28, 22, 14), R('lantern', 24, 48, 26, 10), R('vigil', 80, 3, 22, 18), R('ante', 106, 3, 15, 18)],
    links: ['entry-roots', 'roots-lamps', 'lamps-tier1', 'tier1-ramp2', 'ramp2-choir', 'choir-tier2', 'tier2-lantern', 'tier2-ramp3', 'ramp3-tier3', 'tier3-vigil', 'vigil-ante'],
    bends: { 'lamps-tier1': 71 },
    sites: ['roots', 'roots', 'lamps', 'lamps', 'tier1', 'tier1', 'ramp2', 'ramp2', 'choir', 'tier2', 'tier2', 'lantern', 'ramp3', 'tier3', 'vigil', 'tier3', 'ante', 'ante'],
    blocks: [[22, 64, 3, 5], [56, 64, 3, 5], [22, 35, 3, 5], [56, 35, 3, 5], [23, 7, 3, 5], [56, 7, 3, 5], [62, 88, 2, 4], [78, 94, 2, 3], [62, 78, 2, 2], [78, 78, 2, 2],
      [86, 32, 2, 2], [98, 37, 2, 2], [84, 6, 2, 3], [97, 14, 2, 3]],
    landmarks: [['inscription', 42, 62], ['inscription', 42, 34], ['inscription', 42, 5], ['seal', 113, 6], ['prayer', 93, 30], ['prayer', 91, 5]] },
  // M23: violet seal (Torv) -> processional way (parley stone) -> Keystone reliquary (W) -> Archon's vigil (E, stealth) -> processional (defend the stone) -> chamber gate
  //   -> chamber floor -> galleries -> field roots (E) -> barge crew lift (NE) -> dais (pylons, Sool, hold) -> gate -> dais. The old chamber rooms keep their coordinates.
  { size: [110, 122], rooms: [R('seal', 30, 110, 22, 9), R('processional', 34, 86, 14, 20), R('reliquary', 8, 88, 20, 14), R('vigil', 54, 88, 20, 14),
      R('gate', 32, 70, 18, 11), R('floor', 15, 19, 52, 45), R('galleryN', 13, 5, 56, 9), R('galleryW', 3, 16, 9, 49), R('galleryE', 71, 16, 8, 49), R('dais', 29, 26, 25, 23),
      R('roots', 86, 30, 20, 20), R('lift', 86, 3, 20, 14)],
    links: ['seal-processional', 'processional-reliquary', 'processional-vigil', 'processional-gate',
      'gate-floor', 'floor-galleryN', 'floor-galleryW', 'floor-galleryE', 'galleryW-galleryN', 'galleryE-galleryN', 'galleryE-roots', 'galleryN-lift', 'roots-lift'],
    sites: ['processional', 'processional', 'processional', 'reliquary', 'reliquary', 'vigil', 'vigil', 'processional', 'floor', ['galleryN', 'galleryW', 'galleryE'],
      'roots', ['roots', 'roots', 'roots'], 'lift', ['dais', 'dais', 'dais'], 'dais', 'dais', 'gate', 'dais'],
    blocks: [[21, 25, 3, 5], [59, 25, 3, 5], [21, 53, 3, 5], [59, 53, 3, 5], [12, 92, 2, 4], [22, 96, 2, 4], [58, 96, 2, 4], [68, 92, 2, 4], [92, 36, 3, 2], [98, 44, 3, 2]],
    landmarks: [['crown', 41, 36], ['socket', 30, 30], ['socket', 52, 30], ['socket', 30, 47], ['socket', 52, 47], ['seal', 41, 117], ['inscription', 37, 90],
      ['keystone', 17, 92], ['memorial', 64, 90], ['shard', 89, 33], ['shard', 102, 46], ['shard', 102, 33]] },
  // M24: dais/chamber (honour guard, relays) -> choir galleries W/E (stones) -> gate -> Vigil Hall (stealth) -> freight lift -> Vigil Hall (waves) -> chamber (hold) -> cradles
  //   -> gate -> third tier (Coll stays) -> ramp braces (Hadd stays) -> second tier -> first tier (escort Thessaly) -> Pilgrim Landing (Haveth, defend) -> Kethra's Last. Old rooms keep their coordinates; the barge moved east.
  { size: [130, 110], rooms: [R('dais', 33, 13, 25, 23), R('chamber', 14, 4, 64, 39), R('gate', 35, 45, 22, 9), R('tier3', 15, 58, 62, 10), R('tier2', 15, 74, 62, 10), R('tier1', 15, 91, 62, 9),
      R('choirW', 2, 8, 9, 28), R('choirE', 82, 8, 10, 28), R('vigil', 96, 46, 28, 20), R('lift', 102, 24, 16, 12), R('landing', 84, 86, 16, 16), R('barge', 106, 88, 20, 16)],
    links: ['chamber-gate', 'gate-tier3', 'tier3-tier2', 'tier2-tier1', 'tier1-landing', 'landing-barge', 'chamber-choirW', 'chamber-choirE', 'gate-vigil', 'vigil-lift'],
    bends: { 'tier3-tier2': 71, 'tier2-tier1': 20 }, escortStarts: { 'Dr. Thessaly': 'tier2' },
    sites: ['chamber', ['dais', 'dais', 'dais'], ['choirW', 'choirE', 'choirW'], 'vigil', 'lift', 'vigil', 'chamber', ['dais', 'dais', 'dais', 'dais'], 'gate', 'tier3', ['tier3', 'tier3'], 'tier2', 'tier1', 'landing', 'landing', 'barge'],
    blocks: [[21, 10, 3, 5], [68, 10, 3, 5], [21, 31, 3, 5], [68, 31, 3, 5], [29, 60, 3, 5], [56, 76, 3, 5], [34, 93, 3, 4], [101, 50, 2, 4], [117, 50, 2, 4], [101, 59, 2, 4], [117, 59, 2, 4], [5, 20, 3, 2], [86, 20, 3, 2], [88, 91, 2, 3]],
    landmarks: [['crown', 45, 24], ['pylonstump', 34, 18], ['pylonstump', 56, 18], ['shard', 6, 12], ['shard', 87, 12], ['inscription', 110, 63], ['prayer', 104, 55], ['barge', 117, 97]] },
];

// Map labels (item 12): room id -> the place name the radio and objectives use. Every room must be named (selfCheck).
const NAMES = [
  { security: 'Security Office', armory: 'Security Armory', corridor: 'Main Corridor', bay: 'Shuttle Bay', cargo: 'Cargo Hold', quarters: 'Crew Quarters', lift: 'Deck 4 Lift',
    medbay: 'Med Bay', galley: 'Crew Galley', bayctl: 'Bay Control', lifesup: 'Life Support Generators' },
  { lift: 'Deck 6 Lift', galley: 'Galley', mess: 'Crew Mess', med: 'Med Bay', cable: 'Cable Run', pumps: 'Coolant Pumps', north: 'North Ring', west: 'West Ring', east: 'East Ring', south: 'South Ring',
    breakerW: 'Breaker West', breakerE: 'Breaker East', breakerS: 'Breaker South', control: 'Reactor Control', hold: 'Aft Cargo Hold', lock: 'Boarding Lock', spur: 'Science Spur', science: 'Science Lab' },
  { dock: 'Docking Ring', north: 'North Concourse', south: 'South Concourse', west: 'West Concourse', east: 'East Concourse', office: 'Dockmaster Office', clampN: 'Clamp North', clampE: 'Clamp East', clampS: 'Clamp South', clampW: 'Clamp West', lift: 'Relay Spire Lift',
    lockers: 'Station Lockers', customs: 'Customs Hall', crawl: 'Service Crawl', relay: 'Clamp Relay Room', fuel: 'Fuel Manifold', market: 'Ring Market', hab: 'Habitat Spoke', lockE: 'East Cargo Airlock', freight: 'Freight Office' },
  { berth: 'Meridian Berth', service: 'Stack Service Crawl', stacksW: 'Archive Stacks W', stacksE: 'Archive Stacks E', reading: 'Archive Reading Rooms', archivist: "Archivist's Office", stafflift: 'Staff Lift',
    vaultW: 'Lattice Vault W', vaultE: 'Lattice Vault E', vaultN: 'Lattice Vault N', atrium: 'Reactor Atrium', landing1: 'Spire Landing 1', landing2: 'Spire Landing 2', relay: 'Relay Chamber', gantry: 'Dish Gantry', skiff: 'Spire Skiff Dock' },
  { landing: 'Landing Zone', ridge: 'Ridge', row: 'Dome Row', guardpost: 'Colonial Guard Post', plant: 'Colony Power Plant', dome: 'Dome Three Bunkhouse', shaft: 'Deep Shaft Lifts', tunnel: 'Old Ore Tunnel', head: 'East Shaft Head',
    camp: 'Dig Camp', rigW: 'Drill Rig W', rigE: 'Drill Rig E', post: 'Dig Command Post', mouth: 'Vault Mouth', vault: 'Lattice Vault' },
  { arrival: 'Arrival Gate', street: 'Main Street', mast: 'Uplink Mast', reactor: 'Reactor District', tunnel: 'Coolant Tunnel', control: 'Reactor Control', heatW: 'Heat Exchanger W', heatE: 'Heat Exchanger E',
    shelter: 'Shelter Dome', clinic: 'Colony Clinic', causeway: 'Causeway East', causewayW: 'Causeway West', field: 'Shuttle Field', tower: 'Field Tower', depot: 'Fuel Depot', shuttle: 'Last Shuttle' },
  { dock: 'Dock', assemblyW: 'Assembly Hall W', assemblyE: 'Assembly Hall E', forgeN: 'Forge Core N', forgeC: 'Forge Core C', forgeS: 'Forge Core S', control: 'Control Gallery', smelter: 'Smelter Gallery',
    intake: 'Ore Freight Intake', office: "Quartermaster's Office", proving: 'Proving Floor', racks: 'Shipping Racks', boats: 'Lifeboat Bay' },
  { airlock: 'Airlock', stern: 'Stern Section', bulkhead: 'Pressured Bulkhead', lab: 'Science Lab', hold: 'Cargo Hold', spine: 'Open Spine', bridge: 'Bridge',
    engine: 'Engine Room', quarters: 'Crew Quarters', medbay: 'Medbay', roost: 'Drone Roost', core: 'Mind Core', collar: 'Bow Collar' },
  { pod: 'Boarding Pod', trench: 'Hull Trench', mast: 'Tightbeam Mast', ridge: 'Sensor Ridge', blisterW: 'PD Blister W', blisterE: 'PD Blister E', hatch: 'Dorsal Hatch', crew: 'Crew Deck',
    chapel: "Speaker's Hall", brig: 'Brig', guns: 'Gun Deck', nav: "Navigator's Cabin", keel: 'Keel (Nav Core)', collar: 'Shuttle Collar' },
  { security: 'Security Office', armory: 'Armory', corridor: 'Main Corridor', bay: 'Shuttle Bay', cargo: 'Cargo Hold', quarters: 'Crew Quarters', lift: 'Last Lifeboat', bridge: 'Bridge', vault: 'Shipmind Vault', engNorth: 'Engineering N', engSouth: 'Engineering S', engWest: 'Engineering W', engEast: 'Engineering E', lifeboat: 'Lifeboat Bay',
    medbay: 'Med Bay', reactor: 'Shard Cradle Room', firectl: 'Fire Control' },
  { quai: 'Quai Wilson Forecourt', checkpoint: 'Annex Checkpoint', guardroom: 'Admiralty Guard Room', security: 'Security Control', office1: 'Offices West', office2: 'Offices East', records: 'Records Vault',
    hostel: 'Harrow Hostel', stairs: 'Service Stairs', sublock: 'Sublevel Two Lock', cleanroom: 'Diadem Clean Room', lab: 'Diadem Lab', motor: 'Motor Pool', ramp: 'Motor Pool Ramp' },
  { dock: 'Dock', homes1: 'Residential West', homes2: 'Residential East', farm: 'Algae Farm', market: 'Market', hall: 'Hall of Counting', spoke: 'Freight Spoke', departure: 'Departure Dock',
    customs: 'Dock Customs', niches: 'Prayer Niches', relay: 'Comms Relay', ration: 'Ration Mess', post: 'Black Helm Guard Post', mast: 'Signal Gallery', freight: 'Freight Hall' },
  { collar: 'Docking Collar', wardroom: 'Ward Station', barracks: 'Guard Barracks', stores: 'Property Hold', spine: 'Cell Spine', cell1: 'Cell Block 1', cell2: 'Cell Block 2', cell3: 'Cell Block 3',
    interrogation: 'Interrogation Deck', gallery: "Warden's Gallery", seals: 'Spine Seal Gear', podbay: 'Pod Bay', pods: 'Escape Pods', keel: 'Keel Dock' },
  { landing: 'Shuttle Ridge', dunes: 'Ash Dunes', stones: 'Field of Marked Stones', survey: 'Survey Post', ruins: 'Ruins of Kethra', hall: 'Hall of the Archons', transit: 'Old Transit Hall', rim: 'Crater Rim',
    pit: 'Keystone Pit', penW: 'Conscript Pen W', penN: 'Conscript Pen N', penE: 'Conscript Pen E', hut: "Dig-Master's Hut", spoil: 'Spoil Heaps' },
  { pad: 'Flight Apron', concourse: 'Departure Concourse', evacE: 'East Evacuation Corridor', climbers: 'Climber Loading Bay', entry: 'Anchor Entry', north: 'North Control Room', west: 'West Gallery', east: 'East Gallery', south: 'South Gallery', controlW: 'Control Room W', controlE: 'Control Room E', coolantW: 'Coolant Gallery W', coolantE: 'Coolant Gallery E', gantry: 'Launch Gantry' },
  { yard: 'Dock Nine Control', dock: 'Dock Gantry', umbilical: 'Umbilical Gallery', spine: 'Docking Spine', hallW: 'Crew Hall W', hallE: 'Crew Hall E', cradle: 'Mind-Cradle', reactor: 'Reactor Deck', port: 'Port Doors', starboard: 'Starboard Doors',
    refit: 'Refit Shop', bridge: 'Bridge', magazine: 'Torpedo Magazine', coolant: 'Coolant Trunk' },
  { tube: 'Boarding Tube', trench: 'Rail Trench', rail1: 'Launch Rail 1', rail2: 'Launch Rail 2', rail3: 'Launch Rail 3', rail4: 'Launch Rail 4', bunkerFront: 'Bunker Approach', bunker: 'Control Bunker', spire: 'Control Spire',
    lock: 'Hull Service Lock', racks: 'Drone Racks', handlers: 'Handler Hall', command: 'Hive Command Deck' },
  { entry: 'Breach Point', hangar: 'Hangar Floor', gantryW: 'Gantry West', gantryE: 'Gantry East', ready: 'Ready Room', yard: 'Marshalling Yard', doorctl: 'Door Control', fuel: 'Fuel Store',
    crewhold: 'Deck Crew Hold', power: 'Turret Power Room', spine: 'Spine Gate' },
  { breach: 'Breach Point', hall: 'Reactor Hall', cradleNW: 'Cradle NW', cradleNE: 'Cradle NE', cradleSW: 'Cradle SW', cradleSE: 'Cradle SE', evacN: 'Evac Corridor N', evacS: 'Evac Corridor S',
    muster: 'Muster Guard Post', pumps: 'Coolant Pump Galleries', tuners: "Tuners' Gallery", nursery: "Dependants' Quarters", boats: 'Lifeboat Bay', bleed: 'Coolant Bleed Deck', berth: 'Barge Berth' },
  { entry: 'Spine Entry', spine1: 'Command Spine', spine2: 'Upper Spine', chapelW: 'Lockout Chapel W', chapelE: 'Lockout Chapel E', bridge: 'Bridge', tube: "Vow's Emergency Tube",
    boats: 'Boat Gallery', oath: 'Oath Hall', gyro: 'Gyro Gallery', ante: 'Bridge Antechamber', officers: "Officers' Deck" },
  { landing: 'Landing Ridge', works: 'Siege Works', gunW: 'West Gun', gunC: 'Centre Gun', gunE: 'East Gun', shelterW: 'West Siege Shelter', shelterE: 'East Siege Shelter', gate: 'Spire Gate', lockW: 'Gate Lock W', lockE: 'Gate Lock E', barge: "Kethra's Last",
    lz: 'Diadem Drop Zone', crash: 'Dropship Two', mast: 'Spotter Mast', firectl: 'Fire-Control Bunker' },
  { entry: 'Spire Entry', tier1: 'First Tier', ramp2: 'Second Ramp', tier2: 'Second Tier', ramp3: 'Third Ramp', tier3: 'Third Tier',
    roots: 'Root Hall', lamps: 'Lamp Gallery', choir: 'Choir Walk', lantern: 'Lantern Well', vigil: 'Hall of Vigil', ante: 'Gate Antechamber' },
  { seal: 'Violet Seal', processional: 'Processional Way', reliquary: 'Keystone Reliquary', vigil: "Archon's Vigil", gate: 'Chamber Gate', floor: 'Chamber Floor', galleryN: 'North Gallery', galleryW: 'West Gallery', galleryE: 'East Gallery', dais: 'Crown Dais', roots: 'Field Roots', lift: 'Barge Crew Lift' },
  { dais: 'Crown Dais', chamber: 'Crown Chamber', gate: 'Chamber Gate', tier3: 'Third Tier', tier2: 'Second Tier', tier1: 'First Tier', barge: "Kethra's Last",
    choirW: 'West Choir Gallery', choirE: 'East Choir Gallery', vigil: 'Vigil Hall', lift: 'Freight Lift', landing: 'Pilgrim Landing' },
];
NAMES.forEach((n, i) => { LAYOUTS[i].names = n; });

export const CAMPAIGN_LAYOUT_DEFS =STORY.map((m, i) => {
  const spec = LAYOUTS[i];
  const stages = m.stages.map((stage, j) => {
    const names = [spec.sites[j]].flat(), r = area(spec, names[0]);
    // each:[] guards an engine quirk: stageEach() spins forever on `stage.each?.[st.each++]` when a use stage has no barks
    return { ...stage, ...(stage.t === 'use' && !stage.each ? { each: [] } : {}), area: centre(r), spawnAt: names.flatMap(n => corners(area(spec, n))),
      ...(stage.allies ? { allies: stage.allies.map(n => [n, allyKind(n)]) } : {}),
      ...(stage.t === 'reach' ? { at: stage.at || `route-${j}` } : {}),
      ...(stage.t === 'boss' ? { bossAt: centre(r) } : {}),
      ...(stage.t === 'destroy' ? { tag: `destroy-${j}` } : {}),
      ...(stage.t === 'defend' ? { tag: `defend-${j}` } : {}) };
  });
  return { ...m, index: i, gen: `campaign-${i}`, size: spec.size, stages,
    allies: m.allies.map(name => [name, allyKind(name)]),
    weapons: i < 2 ? 2 : i < 4 ? 3 : i < 6 ? 4 : 5 };
});

// Layouts whose outer hull has viewports (the rest are blind iron, rock or vacuum).
const WINDOWED = new Set([0, 1, 2, 3, 9, 10, 11, 14, 15, 19]);
// Pools of enemy kinds for ambient (stage-bound) garrisons. Sniper/bulwark appear from mission 6, saboteurs from mission 11.
const FOES = { 7: ['drone', 'trooper', 'drone', 'trooper', 'brute'], 8: ['trooper', 'drone', 'trooper', 'warden', 'bulwark'], 9: ['trooper', 'warden', 'trooper', 'drone', 'bulwark'],
  10: ['saboteur', 'trooper', 'saboteur', 'drone'], 11: ['trooper', 'warden', 'sniper', 'trooper', 'drone'], 14: ['saboteur', 'trooper', 'saboteur', 'drone', 'trooper'],
  15: ['trooper', 'bulwark', 'saboteur', 'trooper', 'warden'], 16: ['drone', 'trooper', 'drone', 'warden', 'bulwark', 'trooper', 'sniper'] };
const foePool = i => FOES[i] || (i < 2 ? ['trooper', 'trooper', 'drone', 'trooper', 'brute'] : i < 5 ? ['trooper', 'trooper', 'drone', 'brute', 'warden', 'trooper']
  : ['trooper', 'sniper', 'trooper', 'bulwark', 'drone', 'warden', 'trooper', 'brute']);

function bfsPath(L, from, to) {
  const { w, h } = L, prev = new Int32Array(w * h).fill(-2), s = from[0] + from[1] * w, e = to[0] + to[1] * w, q = [s]; prev[s] = -1;
  for (let n = 0; n < q.length && prev[e] === -2; n++) { const c = q[n], x = c % w, y = (c / w) | 0;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + i, ny = y + j; if (L.walk(nx, ny) && prev[nx + ny * w] === -2) { prev[nx + ny * w] = c; q.push(nx + ny * w); } } }
  const out = []; for (let c = e; c >= 0 && prev[c] !== -2; c = prev[c]) out.push([c % w, (c / w) | 0]);
  return out.reverse();
}

// Floor landmarks become solid (tile LM = 7, mirrors fps-levels.js) so the player cannot walk through drill rigs and statues. Each tries its own cell, then the nearest free cell
// (<= 3 away; BIG kinds first as 3x3 within 2, then 1x1); cells holding anything the game places (consoles keep a free ring, doors too), non-floor cells and any placement that
// would cut the walkable region are refused, and a landmark with no spot stays the old walk-through plate. Sets m.w (cells) and may move m.x/m.y on the landmark records of this
// build only (fresh objects, never the shared def).
const BIG_LM = new Set('crown cradle launchpit seal coolant forge reactor corevault shuttle wreck barge raider'.split(' '));
function solidLandmarks(L, def) {
  const { w, h } = L, res = new Set(), mark = (x, y, r = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) res.add(x + i + (y + j) * w); };
  for (const o of [...L.pads, ...L.pickups, ...L.props, ...L.ents, ...L.spawns[0], ...L.spawns[1], L.player, L.exit]) if (o) mark(Math.floor(o.x), Math.floor(o.y));
  for (const o of L.consoles) mark(o.x, o.y, 1);
  for (const d of L.doors) mark(d.x, d.y, 1);
  for (const s of def.stages) for (const p of [s.area, s.bossAt, ...(s.spawnAt || [])]) if (p) mark(p[0], p[1]);
  const reach = () => { const seen = new Uint8Array(w * h), q = [L.player.x + L.player.y * w]; seen[q[0]] = 1;
    for (let n = 0; n < q.length; n++) { const x = q[n] % w, y = (q[n] / w) | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.walk(x + i, y + j) && !seen[x + i + (y + j) * w]) { seen[x + i + (y + j) * w] = 1; q.push(x + i + (y + j) * w); } }
    return q.length; };
  const offs = []; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) offs.push([i, j, Math.max(Math.abs(i), Math.abs(j))]); offs.sort((a, b) => a[2] - b[2] || Math.abs(a[0]) + Math.abs(a[1]) - Math.abs(b[0]) - Math.abs(b[1]));
  const free = t => t === FLOOR_T || t === CRATE_T;
  let total = reach();
  for (const m of L.landmarks) {
    if (!free(L.get(m.x, m.y))) continue;
    const tries = [...(BIG_LM.has(m.kind) ? offs.filter(o => o[2] <= 2).map(o => [1, o]) : []), ...offs.map(o => [0, o])];
    for (const [k, [di, dj]] of tries) {
      const cells = []; for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) cells.push([m.x + di + i, m.y + dj + j]);
      if (cells.some(([x, y]) => res.has(x + y * w) || !free(L.get(x, y)))) continue;
      const was = cells.map(([x, y]) => L.get(x, y)), n = was.filter(t => t === FLOOR_T).length;
      for (const [x, y] of cells) L.set(x, y, LM_T);
      const now = reach(); if (now === total - n) { total = now; m.x += di; m.y += dj; m.w = 2 * k + 1; break; }
      cells.forEach(([x, y], i) => L.set(x, y, was[i]));
    }
  }
}

export function buildCampaignLayout(L, def) {
  const spec = LAYOUTS[def.index], rng = mulberry(def.index * 31 + 7), links = geometry(L, spec, def.index, WINDOWED.has(def.index));
  L.labels = spec.rooms.map(r => ({ name: spec.names[r.name], x: centre(r)[0], y: centre(r)[1], w: r.w, h: r.h }));
  const reserved = new Set(spec.rooms.flatMap(r => corners(r).map(p => p.join(','))));
  const near = (name) => [...new Set(links.filter(l => l.A.name === name || l.B.name === name).map(l => l.A.name === name ? l.B.name : l.A.name))];
  function spot(name, offset = 0) {
    const r = area(spec, name), [x, y] = centre(r);
    const options = [[x, y], [r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + r.h - 3], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3]];
    for (let n = 0; n < options.length; n++) {
      const p = options[(n + offset) % options.length], key = p.join(',');
      if (L.walk(...p) && !reserved.has(key)) { reserved.add(key); return p; }
    }
    for (let yy = r.y + 1; yy < r.y + r.h - 1; yy++) for (let xx = r.x + 1; xx < r.x + r.w - 1; xx++) if (L.walk(xx, yy) && !reserved.has(`${xx},${yy}`)) { reserved.add(`${xx},${yy}`); return [xx, yy]; }
    throw new Error(def.name + ': no room for placement in ' + name);
  }
  const first = spec.rooms[0].name;
  const [px, py] = centre(spec.rooms[0]);
  L.player = { x: px, y: py };
  if (!L.walk(L.player.x, L.player.y)) { const [x, y] = spot(first); L.player = { x, y }; }
  reserved.add(`${L.player.x},${L.player.y}`);
  for (const [x, y] of corners(spec.rooms[0])) if (L.walk(x, y)) L.sp(0, x, y);
  const endName = [spec.sites.at(-1)].flat()[0], [ex, ey] = spot(endName);
  L.exit = { x: ex, y: ey };
  const prop = (kind, name, xy, extra = {}) => { const [x, y] = xy; L.props.push({ kind, name, x, y, ...extra }); };
  if (def.stages.some(s => s.air)) {
    L.pressure = new Uint8Array(L.w * L.h);
    for (const r of spec.rooms) if (!r.outside) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (L.walk(x, y)) L.pressure[x + y * L.w] = 1;
    for (const lk of links) if (!lk.A.outside && !lk.B.outside) for (const [x, y] of lk.cl) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (L.walk(x + i, y + j)) L.pressure[x + i + (y + j) * L.w] = 1;
    // Air stations cover every return leg by navigable distance, including around solid cover.
    const stations = spec.rooms.filter(r => !r.outside).map(r => spot(r.name));
    if (!stations.length) stations.push(spot(first));
    for (;;) {
      const distance = new Int16Array(L.w * L.h).fill(-1), q = [];
      for (const [x, y] of stations) { distance[x + y * L.w] = 0; q.push(x + y * L.w); }
      for (let n = 0; n < q.length; n++) {
        const c = q[n], x = c % L.w, y = Math.floor(c / L.w);
        for (const [xx, yy] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (L.walk(xx, yy) && distance[xx + yy * L.w] < 0) { distance[xx + yy * L.w] = distance[c] + 1; q.push(xx + yy * L.w); }
      }
      const far = q.find(c => distance[c] > 24);
      if (far === undefined) break;
      const p = [far % L.w, Math.floor(far / L.w)]; stations.push(p); reserved.add(p.join(','));
    }
    stations.forEach((p, n) => prop('air', `Suit air ${n + 1}`, p));
  }
  const pool = foePool(def.index), kind = n => pool[Math.floor(rng() * 1e6) % pool.length], act = def.act;
  const taken = [];
  // Pick n open cells in the named rooms at least minFar cells from `from`, spaced out; snipers take the farthest cells.
  function garrison(j, names, n, from, minFar = 12) {
    const cand = [];
    for (const nm of names) { const r = area(spec, nm); for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (L.walk(x, y) && !reserved.has(`${x},${y}`) && Math.hypot(x - from[0], y - from[1]) >= minFar) cand.push([x, y]); }
    for (let k = 0; k < n && cand.length; k++) {
      const kd = kind(k);
      let c; for (let t = 0; t < 40; t++) { const p = cand[Math.floor(rng() * cand.length)]; if (!taken.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 3.5)) { c = p; break; } }
      if (kd === 'sniper') { const far = [...cand].sort((a, b) => Math.hypot(b[0] - from[0], b[1] - from[1]) - Math.hypot(a[0] - from[0], a[1] - from[1])).slice(0, 12); c = far[Math.floor(rng() * far.length)] || c; }
      if (!c) continue; taken.push(c); reserved.add(c.join(',')); L.ents.push({ kind: kd, x: c[0], y: c[1], stage: j });
    }
  }
  let prevArea = [L.player.x, L.player.y];
  for (const [j, stage] of def.stages.entries()) {
    const names = [spec.sites[j]].flat(), name = names[0], r = area(spec, name);
    stage.spawnAt = [...new Set(names.flatMap(n => [n, ...near(n)]))].flatMap(n => corners(area(spec, n))).filter(([x, y]) => L.walk(x, y));
    stage.area = centre(r); // reset: defs are shared, so a second build (co-op test page, replay) must not see the first build's spot()
    if (!L.walk(...stage.area)) stage.area = spot(name);
    let target = null;
    if (stage.t === 'reach') { target = spot(name); prop(stage.at, stage.at, target); }
    if (stage.t === 'use') for (let n = 0; n < stage.count; n++) {
      const location = names[n % names.length], [x, y] = spot(location, 1 + n % 4);
      L.con(x, y, stage.tag, stage.text);
      if (stage.free?.[n]) prop('prisoner', stage.free[n], spot(location), { tag: stage.tag });
    }
    if (stage.t === 'destroy') for (let n = 0; n < stage.count; n++) prop('core', `${stage.text} ${n + 1}`, spot(names[n % names.length], n + 1), { tag: stage.tag, stage: j });
    if (stage.t === 'defend') {
      const [mx, my] = centre(r);
      for (let n = 0; n < stage.count; n++) {
        const want = [mx + Math.round((n - (stage.count - 1) / 2) * 8), my]; let at = null;
        for (let d = 0; d < 6 && !at; d++) for (let q = -d; q <= d && !at; q++) for (let w = -d; w <= d && !at; w++) if (L.walk(want[0] + w, want[1] + q) && !reserved.has(`${want[0] + w},${want[1] + q}`)) at = [want[0] + w, want[1] + q];
        reserved.add(at.join(',')); prop('guard', stage.guards?.[n] || (n ? 'Diadem cradle' : 'Protected machinery'), at, { tag: stage.tag, stage: j });
      }
      const nb = near(name).flatMap(n => corners(area(spec, n))).filter(([x, y]) => L.walk(x, y)); if (nb.length) stage.spawnAt = nb;
    }
    if (stage.held) for (const n of stage.held) prop('held', n, spot(stage.heldIn), { stage: j, ak: allyKind(n) }); // party trapped in a room until this stage is cleared
    if (stage.spawnIn) stage.spawnAt = stage.spawnIn.flatMap(n => corners(area(spec, n))).filter(([x, y]) => L.walk(x, y));
    if (stage.escort && !L.props.some(p => p.kind === 'vip' && p.name === stage.escort)) prop('vip', stage.escort, spot(spec.escortStarts?.[stage.escort] || (j === 0 ? first : name)), { stage: j });
    taken.length = 0;
    if (stage.t === 'kill') garrison(j, names.length > 1 ? names : [name, ...near(name).slice(0, 1)], 8 + act * 2 - (stage.escort ? 3 : 0), prevArea);
    else if (stage.t === 'reach') {
      // idle patrols along the walking route, nudged off the centre line so a stealth route can slip past
      const path = bfsPath(L, prevArea, target), n = Math.max(2, (stage.alarm ? 7 : 3) + act - (stage.escort ? 3 : 0)), side = [[3, 0], [-3, 0], [0, 3], [0, -3]];
      for (let k = 1; k <= n; k++) {
        const c = path[Math.floor(path.length * (.12 + .8 * k / (n + 1)))]; if (!c || Math.hypot(c[0] - prevArea[0], c[1] - prevArea[1]) < 12) continue;
        const o = side.map(([a, b]) => [c[0] + a, c[1] + b]).find(p => L.walk(...p) && !reserved.has(p.join(','))) || c;
        if (taken.some(t => Math.hypot(t[0] - o[0], t[1] - o[1]) < 3)) continue; taken.push(o); reserved.add(o.join(',')); L.ents.push({ kind: kind(k), x: o[0], y: o[1], stage: j });
      }
    } else garrison(j, names, 2 + names.length + (act >> 1), prevArea, 8);
    prevArea = stage.area;
    // Half-height cover sits away from circulation; fixed walls provide the large landmarks.
    for (const [x, y] of [[r.x + 3, r.y + 3], [r.x + r.w - 4, r.y + r.h - 4]]) if (L.walk(x, y) && !reserved.has(`${x},${y}`) && !stage.spawnAt.some(p => p[0] === x && p[1] === y)) L.cr(x, y);
  }
  for (const s of def.stages) for (const [x, y] of s.spawnAt) if (!L.spawns[1].some(p => p.x === x && p.y === y)) L.sp(1, x, y);
  for (let n = 0; n < def.pads.length; n++) { const r = spec.rooms[Math.floor(n * spec.rooms.length / def.pads.length)], [x, y] = spot(r.name); L.pad(x, y); }
  let pk = 0;
  for (const r of spec.rooms) for (let n = 0; n < Math.min(3, Math.ceil(r.w * r.h / 260)); n++) { const [x, y] = spot(r.name, n); L.pk(pk++ % 2 ? 'ammo' : 'health', x, y); }
  solidLandmarks(L, def);
  return L;
}

const ARENAS = {
  forge: { names: { west: 'West Assembly', east: 'East Assembly', north: 'North Smelter', south: 'South Smelter', hub: 'Central Hub' }, rooms: [R('west', 4, 12, 12, 30), R('east', 37, 12, 12, 30), R('north', 16, 4, 21, 9), R('south', 16, 41, 21, 9), R('hub', 21, 20, 11, 14)], links: ['west-north', 'north-east', 'east-south', 'south-west', 'west-hub', 'hub-east'], blocks: [[8, 20, 3, 12], [41, 20, 3, 12], [25, 24, 3, 6]] },
  frost: { names: { west: 'West Works', east: 'East Works', reactor: 'Reactor District', north: 'North Street', causeway: 'Causeway' }, rooms: [R('west', 3, 20, 15, 20, true), R('east', 42, 20, 15, 20, true), R('reactor', 23, 15, 14, 25, true), R('north', 16, 3, 29, 8, true), R('causeway', 10, 46, 40, 5, true)], links: ['west-reactor', 'east-reactor', 'west-north', 'east-north', 'west-causeway', 'east-causeway'], blocks: [[27, 22, 6, 11], [7, 24, 4, 8], [49, 24, 4, 8]] },
  sanctum: { names: { floor: 'Crown Floor', west: 'West Gallery', east: 'East Gallery', north: 'North Gallery', south: 'South Gallery' }, rooms: [R('floor', 12, 12, 40, 40), R('west', 3, 15, 6, 34), R('east', 55, 15, 6, 34), R('north', 18, 3, 28, 6), R('south', 18, 55, 28, 6)], links: ['floor-west', 'floor-east', 'floor-north', 'floor-south', 'west-north', 'east-south'], blocks: [[20, 20, 3, 3], [41, 20, 3, 3], [20, 41, 3, 3], [41, 41, 3, 3], [29, 29, 6, 6]] },
  // Five story-place arenas (themes no other skirmish map used). Flanks use `bends` so the side lanes run round the centre, not through it.
  // Round 2: each has its own plan (spec options are documented above geometry() in fps-layouts-gen.js).
  // crater: open floor, a broken ridge ring round a sunken basin (4 gaps), slag trenches, wreck + rock outcrops. Point-symmetric.
  crater: { sym: 'p', scenery: 'rock', names: { west: 'Landing Camp', east: 'Ashborn Camp', basin: 'Glass Basin', north: 'North Rim', south: 'Slag Flow' }, floors: [[2, 2, 56, 50, true]],
    rooms: [R('west', 3, 19, 10, 16, true), R('east', 47, 19, 10, 16, true), R('basin', 23, 17, 14, 20, true), R('north', 14, 3, 32, 9, true), R('south', 14, 42, 32, 9, true)], links: [],
    styles: { west: 'sparse', east: 'sparse', basin: 'none', north: 'scatter', south: 'scatter' },
    blocks: [[18, 13, 8, 3], [30, 13, 12, 3], [18, 13, 3, 10], [18, 27, 3, 14], [28, 25, 4, 4], [9, 9, 4, 3], [10, 40, 3, 3]], slag: [[24, 46, 10, 1]], pieces: [['wreck', 6, 5, 8, 4]] },
  // geneva: city street grid. Roofed colonnades north/south (columns on the street side), alleys between blocks, plaza with fountain in the middle.
  geneva: { sym: 'p', scenery: 'city', names: { west: 'Place des Nations', east: 'Quai Wilson', plaza: 'Palais Plaza', north: 'Consulate Colonnade', south: 'Records Arcade' }, floors: [[2, 2, 56, 52, true]],
    rooms: [R('west', 3, 20, 9, 16, true), R('east', 48, 20, 9, 16, true), R('plaza', 21, 20, 18, 16, true), R('north', 12, 3, 36, 8), R('south', 12, 45, 36, 8)], links: [],
    styles: { west: 'sparse', east: 'sparse', plaza: 'none', north: 'none', south: 'none' },
    blocks: [[14, 13, 9, 5], [37, 13, 9, 5], [26, 13, 8, 5], [13, 20, 8, 6], [13, 30, 8, 6], ...[14, 18, 22, 26, 30, 34, 38, 42].map(x => [x, 10, 1, 1])],
    pieces: [['fountain', 28, 26, 4, 4], ['tree', 23, 22, 1, 1], ['tree', 23, 33, 1, 1], ['tree', 6, 14, 1, 1], ['tree', 6, 41, 1, 1]] },
  // anchor: octagonal open freight apron round the elevator tether, crane yard north, roofed concourse south, container stacks, railings on the edge. Mirrored in x.
  anchor: { sym: 'x', scenery: 'apron', rail: true, names: { west: 'West Freight Apron', east: 'East Freight Apron', cradle: 'Elevator Tether', north: 'Crane Yard', south: 'Departure Concourse' }, floors: [[14, 2, 32, 52, true], [2, 12, 56, 32, true], [8, 6, 44, 44, true]],
    rooms: [R('west', 3, 20, 10, 16, true), R('east', 47, 20, 10, 16, true), R('cradle', 22, 18, 16, 20, true), R('north', 16, 4, 28, 8, true), R('south', 10, 40, 40, 10)], links: [],
    styles: { west: 'sparse', east: 'sparse', cradle: 'none', north: 'scatter', south: 'pillars' },
    blocks: [[17, 16, 5, 2], [17, 37, 5, 2], [10, 14, 2, 4], [10, 38, 2, 2], [14, 26, 2, 3]], pieces: [['tether', 27, 25, 6, 6], ['gantry', 20, 7, 1, 1], ['gantry', 20, 51, 1, 1]] },
  // copernicus: indoor. Long central bay with a hull in its dry-dock cradle, two glass-walled catwalk galleries (side stubs to the spawn bays, two gaps into the bay), doors between bay and spawns.
  copernicus: { sym: 'x', windows: true, thinLights: ['bay'], scenery: 'dock', names: { west: 'West Dock Bay', east: 'East Dock Bay', bay: 'Dry Dock Cradle', north: 'Control Gallery', south: 'Cargo Concourse' },
    rooms: [R('west', 3, 14, 10, 22), R('east', 49, 14, 10, 22), R('bay', 14, 10, 34, 30), R('north', 4, 3, 54, 6), R('south', 4, 41, 54, 6)], links: [], styles: { west: 'sparse', bay: 'none', north: 'sparse', south: 'sparse' },
    floors: [[5, 9, 3, 5], [5, 36, 3, 5], [13, 19, 1, 2], [13, 28, 1, 2], [23, 9, 3, 1], [36, 9, 3, 1], [23, 40, 3, 1], [36, 40, 3, 1]], doors: [[13, 19], [13, 20], [13, 28], [13, 29]],
    glass: [[14, 9, 47, 9], [14, 40, 47, 40]], blocks: [[16, 13, 2, 2], [16, 36, 2, 2], [28, 12, 1, 1], [28, 37, 1, 1]], pieces: [['hull', 22, 19, 18, 12]] },
  // maw: indoor, organic. Stepped diagonal corridors wind round a reactor chamber: north + south outer routes through two chambers, plus the reactor in the middle. Mirrored in x.
  maw: { sym: 'x', windows: true, scenery: 'dock', names: { west: 'West Hangar', east: 'East Hangar', reactor: 'Shard Reactor', north: 'Command Spine', south: 'Warden Barracks' },
    rooms: [R('west', 3, 18, 12, 18), R('east', 51, 18, 12, 18), R('reactor', 24, 16, 18, 22), R('north', 26, 5, 14, 6), R('south', 26, 43, 14, 6)], links: [], styles: { west: 'crates', reactor: 'pillars', north: 'none', south: 'none' },
    paths: [[5, false, 10, 19, 13, 13, 17, 9, 25, 8], [5, false, 10, 34, 13, 40, 17, 44, 25, 45], [4, false, 14, 27, 23, 27], [4, false, 32, 15, 32, 11], [4, false, 32, 38, 32, 42]], pieces: [['core', 31, 25, 4, 4]] },
};
export const arenaSym = id => ARENAS[id]?.sym;
export function buildCampaignArena(L, id) {
  const spec = ARENAS[id];
  geometry(L, spec, spec.sym ? [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) % 100003 : id.length * 17, !!spec.windows); /* new arenas (all `sym`) seed from the id; forge/frost/sanctum keep the old seed so their layouts stay */
  L.labels = spec.rooms.map(r => ({ name: spec.names[r.name], x: centre(r)[0], y: centre(r)[1], w: r.w, h: r.h }));
  for (const [team, name] of ['west', 'east'].entries()) for (const [x, y] of corners(area(spec, name))) L.sp(team, x, y);
  // pickups: centre and two inset points per room, nudged to the nearest open cell
  let k = 0;
  const open = (x, y) => { for (let d = 0; d < 5; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (L.walk(x + i, y + j) && !L.pickups.some(p => p.x === x + i && p.y === y + j)) return [x + i, y + j]; };
  for (const r of spec.rooms) for (const [n, t] of [centre(r), [r.x + 3, r.y + r.h - 4], [r.x + r.w - 4, r.y + 3]].entries()) if (Math.min(r.w, r.h) > 8 || !n) { const p = open(...t); if (p) L.pk(k++ % 2 ? 'ammo' : 'health', ...p); }
  if (spec.sym) { /* pickups: keep the first-half ones and mirror them (same type) so both teams get the same set */
    const m = mirrorOf(spec.sym, L.w, L.h), half = L.pickups.filter(q => { const [a, b] = m([q.x, q.y]); return a + b * L.w > q.x + q.y * L.w; });
    L.pickups = half.flatMap(q => { const [x, y] = m([q.x, q.y]); return [q, { type: q.type, x, y }]; });
  }
  L.player = L.spawns[0][0];
}

// World bible for Starfall Concord, assembled from story/ (STORY.md is the narrative source of truth). Menu Codex, fps.js campaign and fleet.js flavor read from here.
import { CODEX as STORY_CODEX } from '../story/codex.js';
import { CODEX_HARDWARE } from '../story/codex-hardware.js';
// Entries may carry `after` (0-based mission index): the menu hides them until that mission has been won.
export const CODEX = [...STORY_CODEX, ...CODEX_HARDWARE];

// Campaign outline: fps.js implements one mission per entry, in this order, with these names.
export const ACTS = ['ACT I — THE IRON TITHE', 'ACT II — THE REACH', 'ACT III — THE CROWN'];
export const MISSIONS = [
  { act: 0, name: 'Red Alert', place: 'CSV Meridian, Deck 4', kind: 'repel boarders',
    brief: 'Vharek boarding pods have breached the Meridian mid-survey. Arm yourself and clear Deck 4.' },
  { act: 0, name: 'Dark Decks', place: 'CSV Meridian, Engineering', kind: 'activate consoles',
    brief: 'The raiders cut main power to steal the ship\'s shard. Fight through Engineering and help Chief Okoye relight the reactor.' },
  { act: 0, name: 'The Accord Burns', place: 'Tessa Station, Docking Ring', kind: 'defend / hold out waves',
    brief: 'The Iron Tithe fleet has followed you to Tessa Station. Hold the docking ring with Sgt. Torv until the civilian shuttles launch.' },
  { act: 0, name: 'Lifeline', place: 'Tessa Station, Relay Spire', kind: 'escort',
    brief: 'Escort Dr. Thessaly to the relay spire so she can warn the Assembly — and transmit what the raiders were really after.' },
  { act: 1, name: 'Dustfall', place: 'Kessar IV, Lattice Vault', kind: 'planet outpost assault / retrieve',
    brief: 'Thessaly\'s translation points to a vault on Kessar IV. Beat Warden Vrax\'s troopers to the Lattice script inside.' },
  { act: 1, name: 'The Foundry', place: 'Orrin Belt, Drone Foundry', kind: 'sabotage (plant charges, escape timer)',
    brief: 'Every drone the Dominion fields is built here. Plant charges on the three forge cores and get out before they blow.' },
  { act: 1, name: 'Ghost Ship', place: 'CSV Halcyon (derelict)', kind: 'explore dark derelict, recover logs, drone ambush',
    brief: 'The lost survey ship Halcyon is drifting near Ilum. Recover her logs — she found the Crown nine years ago, and something kept her quiet.' },
  { act: 1, name: 'Prisoners of Iron', place: 'Dominion Brig-Ship Penance', kind: 'rescue prisoners',
    brief: 'Captain Marrow has been taken. Board the brig-ship Penance and free the Meridian\'s captured crew. Warden Vrax may not stop you.' },
  { act: 2, name: 'Breach', place: 'Varkhul\'s Maw, Outer Hull', kind: 'raid enemy ship with squad',
    brief: 'With Vrax\'s codes, a Concord strike team boards the dreadnought Varkhul\'s Maw. Take the hangar and open the way in.' },
  { act: 2, name: 'Engine of Ruin', place: 'Varkhul\'s Maw, Shard Reactors', kind: 'destroy targets',
    brief: 'The Maw carries the Crown\'s shards in four reactor cradles. Overload them before the dreadnought reaches Ilum.' },
  { act: 2, name: 'The Crown', place: 'Ilum, Lattice Spire', kind: 'fight up the spire, heavy resistance',
    brief: 'Sool has escaped to the Lattice spire with the last shards. Fight to the control chamber before the Crown wakes.' },
  { act: 2, name: 'Archon', place: 'Ilum, Crown Chamber', kind: 'boss fight vs Archon Dravak Sool',
    brief: 'Archon Dravak Sool stands between you and the Crown. End it — first the open hand, then the closed one.' },
];

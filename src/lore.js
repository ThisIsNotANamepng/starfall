// World bible for Starfall Concord. Single source of truth for names and story: menu Codex, fps.js campaign and fleet.js flavor all read from here.
export const CODEX = [
  { title: 'The Starfall', text: `Three centuries ago the Lattice — a star-girdling machine built by a vanished people around the sun Ilum — tore itself apart in a single night. Its fragments, the aether shards, rained across a hundred systems. Every culture in the Reach remembers that night by the same name: the Starfall. A shard the size of a fist can fold space; a ship built around one can cross between stars in days. Everything since has been an argument about who the shards belong to.` },
  { title: 'The Concord of Free Worlds', text: `Founded 140 years after the Starfall at the Accord of Tessa, the Concord is an alliance of forty-one worlds that agreed to hold the shards in common rather than fight over them. Its Survey Fleet explores, mediates and, when it must, defends. Concord ships carry the prefix CSV (Concord Survey Vessel); their hulls are white ceramic over teal-lit shard pylons. Concord doctrine: "First the open hand."` },
  { title: 'The Vharek Dominion', text: `The Vharek homeworld, Varkhul, was scoured by Starfall debris; the survivors rebuilt in orbit, in iron, and in grief. Their faith holds that the shards are the inheritance of those who paid for them in blood — the Vharek — and that every shard in foreign hands is a theft. The Dominion is ruled by an Archon and enforced by Wardens. Its raiders strike for shards, not territory. Vharek are tall, grey-skinned and armored from adolescence; to remove a Warden's helm is to end their rank.` },
  { title: 'Peoples of the Concord', text: `HUMANS — late arrivals, restless, over-represented in the Survey Fleet. SELU — amphibious scholars from the tidal world Selumar; they speak slowly and remember everything. TORVAN — broad, stone-skinned engineers from high-gravity Torva; most shard pylons in the fleet were tuned by Torvan hands. Forty other member peoples sit in the Assembly at Tessa Station.` },
  { title: 'CSV Meridian', text: `A Horizon-class cruiser, eleven years in service, 412 crew. Not a warship: she carries more laboratories than lance batteries. Commanded by Captain Ilse Marrow. Her shipmind, MERIDIAN, speaks on every deck. When the campaign begins she is surveying the Kessar Drift, six days from help.` },
  { title: 'Crew of the Meridian', text: `LT. AREN VALE (you) — chief of security; transferred from the frontier patrols, still new aboard. CAPTAIN ILSE MARROW — thirty years in the Survey Fleet; has never lost a ship. CHIEF IMANI OKOYE — engineer; treats the reactor like a difficult relative. DR. THESSALY — Selu science officer; the Concord's foremost reader of Lattice script. SGT. BRAM TORV — Torvan squad leader in your security detail. MERIDIAN — the shipmind.` },
  { title: 'The Dominion Command', text: `ARCHON DRAVAK SOOL — ruler of the Dominion; he was a child on Varkhul's last evacuation barge and has never forgiven the sky. WARDEN KESSA VRAX — commander of the raid fleet Iron Tithe; brilliant, devout, and beginning to doubt. THE MAW — Sool's dreadnought Varkhul's Maw, eight kilometres of salvaged iron.` },
  { title: 'The Crown', text: `Lattice script recovered at Kessar IV describes a "crown": a ring of shards that, re-tuned in orbit of Ilum, would wake the dead Lattice. The Concord reads it as a warning. Archon Sool reads it as a promise — a weapon that could unmake a fleet, or a world, from across the Reach.` },
  { title: 'Arms & Technology', text: `PULSE WEAPONS fire packets of ionized gas — the standard sidearm and rifle on both sides. LANCES are focused shard-light beams, slow to charge and devastating. PLASMA LAUNCHERS throw unstable bolts that burst on impact. Personal SHIELDS are a skin-tight field that recharges when not under fire. Starships fight with lance batteries, pulse cannons and plasma torpedoes behind regenerating shield envelopes. Vharek DRONES are shard-less attack machines built in orbital foundries.` },
  { title: 'Ship Classes', text: `Concord: Wayfinder scouts, Sentinel escorts, Horizon cruisers, Bastion battleships, Haven carriers, Mender support tenders. Dominion: Talon raiders, Fang destroyers, Reaver cruisers, Maul dreadnoughts, Hive drone-carriers. Concord hulls trade armor for shields and precision; Dominion hulls trade finesse for iron and torpedoes.` },
  { title: 'Places', text: `KESSAR DRIFT — a shard-rich debris field on the frontier. TESSA STATION — the Concord's founding place and frontier capital. KESSAR IV — a dust world with a buried Lattice vault. THE FOUNDRY — a Dominion drone factory in the Orrin belt. CSV HALCYON — a Concord survey ship lost with all hands nine years ago. VARKHUL — the Vharek ruin-world. ILUM — the dead star at the heart of it all.` },
];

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

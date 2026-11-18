// Starfall (United Earth Navy) — between-mission story scenes, the finale choice and both epilogues.
// Story bible: story/STORY.md. Mission script: story/campaign.js.
//
// CAST[speaker]      — portrait data for every radio speaker in campaign.js and every speaker below.
//   faction: 'concord' (= UEN crew) | 'fleet' (= UEN brass/marines) | 'assembly' | 'vharek' | 'ai' (ai = waveform, no look)
//   look: { tone 0..5, hair 'crop'|'bun'|'long'|'bald'|'helm'|'braid'|'shaved', grey, beard, scar, glasses, build 'slim'|'broad' }
// INTERLUDES[i]      — scene played after mission i (0-based) is won, after its debrief. [23] is null (ENDINGS replace it).
//   { title, place, time, lines: [[SPEAKER, text, stageDirection?], …] }
// CHOICE             — shown right after INTERLUDES[22]; option ids select CAMPAIGN[23].variants[id] ('down' = the base mission).
// ENDINGS[id]        — epilogue scene after mission 24 is won on that path.

const M = 'CAPT. MARROW', O = 'CHIEF OKOYE', T = 'DR. THESSALY', V = 'SGT. TORV', I = 'ENS. ILYAN', H = 'CPL. HADD',
  S = 'MERIDIAN', X = 'WARDEN VRAX', A = 'ARCHON SOOL', MOR = 'MARSHAL MOR', R = 'ADM. RUSKE', D = 'FIRST SPEAKER DACE',
  AN = 'DELEGATE ANNOCK', VA = 'SPEAKER VARN', C = 'MAJ. COLL', TA = 'CDRE. TARRAN', HAL = 'HALCYON',
  VH = 'VHAREK COMMS', TS = 'TESSA CONTROL';

export const CAST = {
  [M]: { name: 'Capt. Ilse Marrow', role: 'Commanding officer, UES Meridian', faction: 'concord',
    look: { tone: 2, hair: 'bun', grey: true, beard: false, scar: false, glasses: false, build: 'slim' } },
  [O]: { name: 'Chief Imani Okoye', role: 'Chief engineer, UES Meridian', faction: 'concord',
    look: { tone: 5, hair: 'braid', grey: true, beard: false, scar: false, glasses: false, build: 'broad' } },
  [T]: { name: 'Dr. Thessaly', role: 'Science officer, Lattice scholar, UEN Survey Command', faction: 'concord',
    look: { tone: 3, hair: 'long', grey: false, beard: false, scar: false, glasses: true, build: 'slim' } },
  [V]: { name: 'Sgt. Bram Torv', role: 'Security squad leader, UEN Marines (Atlas frame HOB attached)', faction: 'concord',
    look: { tone: 4, hair: 'shaved', grey: false, beard: true, scar: true, glasses: false, build: 'broad' } },
  [I]: { name: 'Ens. Dario Ilyan', role: 'Security detail, UES Meridian', faction: 'concord',
    look: { tone: 2, hair: 'crop', grey: false, beard: false, scar: false, glasses: false, build: 'slim' } },
  'MEDIC RHEE': { name: 'PO Sun-Ah Rhee', role: 'Deck 4 medic, UES Meridian', faction: 'concord',
    look: { tone: 1, hair: 'bun', grey: false, beard: false, scar: false, glasses: true, build: 'slim' } },
  'HOB': { name: 'HOB', role: 'UEN Atlas combat frame, serial H0-B, attached to Torv\'s squad', faction: 'ai' },
  [H]: { name: 'Cpl. Mira Hadd', role: 'Tessa Station security, UEN marksman', faction: 'concord',
    look: { tone: 1, hair: 'crop', grey: false, beard: false, scar: false, glasses: false, build: 'slim' } },
  'SURG. QUIST': { name: 'Surg. Lt. Neve Quist', role: 'Ship\'s surgeon, UES Meridian (Med Bay, Deck 6)', faction: 'concord',
    look: { tone: 1, hair: 'bun', grey: true, beard: false, scar: false, glasses: true, build: 'slim' } },
  [S]: { name: 'MERIDIAN', role: 'Shipmind, UES Meridian', faction: 'ai' },
  [HAL]: { name: 'HALCYON', role: 'Shipmind fragment, UES Halcyon', faction: 'ai' },
  [VH]: { name: 'Vharek Comms', role: 'Intercepted Dominion channel', faction: 'ai' },
  [TS]: { name: 'Tessa Control', role: 'Tessa Station traffic and alerts', faction: 'ai' },
  'SKYHOOK CONTROL': { name: 'Skyhook Control', role: 'Quito Skyhook anchor station alerts', faction: 'ai' },
  [R]: { name: 'Adm. Teodor Ruske', role: 'UEN Home Fleet, Common Defense war command', faction: 'fleet',
    look: { tone: 1, hair: 'crop', grey: true, beard: false, scar: false, glasses: false, build: 'broad' } },
  [C]: { name: 'Maj. Sabine Coll', role: 'UEN Marines, Diadem detachment', faction: 'fleet',
    look: { tone: 2, hair: 'shaved', grey: false, beard: false, scar: true, glasses: false, build: 'broad' } },
  [TA]: { name: 'Cdre. Esh Tarran', role: 'Commanding, UEN Task Force Nine', faction: 'fleet',
    look: { tone: 5, hair: 'crop', grey: true, beard: true, scar: false, glasses: false, build: 'broad' } },
  [D]: { name: 'First Speaker Oriane Dace', role: 'First Speaker, United Earth Assembly (Geneva)', faction: 'assembly',
    look: { tone: 3, hair: 'bun', grey: false, beard: false, scar: false, glasses: true, build: 'slim' } },
  [AN]: { name: 'Delegate Pell Annock', role: 'Delegate for the frontier colonies (Harrow)', faction: 'assembly',
    look: { tone: 4, hair: 'crop', grey: false, beard: true, scar: false, glasses: false, build: 'slim' } },
  'FOREMAN SAYE': { name: 'Nadia Saye', role: 'Shift boss, Dome Three, Kessar IV miners', faction: 'assembly',
    look: { tone: 3, hair: 'braid', grey: true, beard: false, scar: true, glasses: false, build: 'broad' } },
  'CONST. TEAGUE': { name: 'Const. Ana Teague', role: 'Kessar Colonial Guard', faction: 'assembly',
    look: { tone: 1, hair: 'crop', grey: false, beard: false, scar: false, glasses: false, build: 'slim' } },
  'ARCHIVIST MERRIN': { name: 'Odile Merrin', role: 'Assembly Archivist, Charter Archive, Tessa Station', faction: 'assembly',
    look: { tone: 4, hair: 'bun', grey: true, beard: false, scar: false, glasses: true, build: 'slim' } },
  'DOME MARSHAL KETTER': { name: 'Dome Marshal Isse Ketter', role: 'Elected marshal of the Harrow shelter dome', faction: 'assembly',
    look: { tone: 0, hair: 'long', grey: false, beard: false, scar: false, glasses: false, build: 'broad' } },
  'TECH. KETTER': { name: 'Joss Ketter', role: "Grid technician, Harrow reactor (Isse Ketter's brother)", faction: 'assembly',
    look: { tone: 0, hair: 'crop', grey: false, beard: true, scar: false, glasses: false, build: 'slim' } },
  [X]: { name: 'Warden Kessa Vrax', role: 'Warden of the Iron Tithe, Ashen Vow', faction: 'vharek',
    look: { tone: 2, hair: 'helm', grey: false, beard: false, scar: true, glasses: false, build: 'slim' } },
  [A]: { name: 'Archon Dravak Sool', role: 'Archon of the Vharek Dominion', faction: 'vharek',
    look: { tone: 4, hair: 'bald', grey: true, beard: false, scar: false, glasses: false, build: 'slim' } },
  [MOR]: { name: 'Marshal Hadrek Mor', role: 'Marshal of the Black Helms', faction: 'vharek',
    look: { tone: 1, hair: 'helm', grey: true, beard: false, scar: true, glasses: false, build: 'broad' } },
  [VA]: { name: 'Speaker Oleth Varn', role: 'Speaker of Ringhold Teshavar', faction: 'vharek',
    look: { tone: 3, hair: 'bald', grey: true, beard: true, scar: false, glasses: false, build: 'slim' } },
  'DOCKMASTER BREY': { name: 'Tomas Brey', role: 'Dockmaster, Tessa Station docking ring', faction: 'assembly',
    look: { tone: 0, hair: 'crop', grey: true, beard: true, scar: false, glasses: false, build: 'broad' } },
  'TRADER ISSEK': { name: 'Issek Tavrin', role: 'Vharek tea trader resident on Tessa Station, father of four', faction: 'vharek',
    look: { tone: 3, hair: 'bald', grey: false, beard: false, scar: false, glasses: false, build: 'slim' } },
  'HAND KAST': { name: 'Seren Kast', role: 'Line hand, Teshavar levy, Orrin Foundry', faction: 'vharek',
    look: { tone: 3, hair: 'shaved', grey: false, beard: false, scar: true, glasses: false, build: 'slim' } },
  'QM DESSEK': { name: 'Quartermaster Ulm Dessek', role: 'Quartermaster, Orrin Foundry', faction: 'vharek',
    look: { tone: 4, hair: 'bald', grey: true, beard: true, scar: false, glasses: false, build: 'broad' } },
  'KEEPER ISHVAN': { name: 'Keeper Ishvan', role: 'Keeper of the Halcyon watch, drone tender Still Water', faction: 'vharek',
    look: { tone: 2, hair: 'shaved', grey: true, beard: false, scar: false, glasses: false, build: 'slim' } },
  'CAPT. SOLANO': { name: 'Capt. Imre Solano', role: 'Commanding officer, UES Halcyon (recorded, 2181)', faction: 'concord',
    look: { tone: 3, hair: 'crop', grey: true, beard: true, scar: false, glasses: false, build: 'slim' } },
  'FLT. LT. REYNE': { name: 'Flt. Lt. Cass Reyne', role: 'Recon skiff pilot, UES Bastion Resolute (Task Force Nine)', faction: 'fleet',
    look: { tone: 3, hair: 'braid', grey: false, beard: false, scar: true, glasses: false, build: 'slim' } },
  'FANG-CAPTAIN ITHREL': { name: 'Fang-Captain Ithrel', role: 'Commanding, Dominion picket destroyer Patient Grief', faction: 'vharek',
    look: { tone: 1, hair: 'helm', grey: true, beard: false, scar: false, glasses: false, build: 'broad' } },
  'BOSUN LASKO': { name: 'CPO Teodora Lasko', role: 'Boat bay chief, UES Meridian', faction: 'concord',
    look: { tone: 2, hair: 'crop', grey: true, beard: false, scar: true, glasses: false, build: 'broad' } },
  'LT. FAVRE': { name: 'Lt. Elodie Favre', role: 'Watch officer, Admiralty Guard, UEN Admiralty annex (Geneva)', faction: 'fleet',
    look: { tone: 1, hair: 'braid', grey: false, beard: false, scar: false, glasses: false, build: 'slim' } },
  'DR. SOLBERG': { name: 'Dr. Ines Solberg', role: 'Cradle engineer, Project Diadem (Geneva annex lab)', faction: 'assembly',
    look: { tone: 0, hair: 'long', grey: true, beard: false, scar: false, glasses: true, build: 'slim' } },
  'TALLY-KEEPER NESH': { name: 'Nesh Orrav', role: "Tally-keeper of the Hall of Counting, Speaker Varn's aide (Ringhold Teshavar)", faction: 'vharek',
    look: { tone: 3, hair: 'shaved', grey: false, beard: false, scar: false, glasses: true, build: 'slim' } },
  'TALON-LEADER HESK': { name: 'Talon-Leader Hesk', role: 'Black Helm, commanding the Teshavar garrison', faction: 'vharek',
    look: { tone: 1, hair: 'helm', grey: true, beard: false, scar: true, glasses: false, build: 'broad' } },
  'HELM-CAPTAIN KORDH': { name: 'Helm-Captain Kordh', role: 'Black Helm detachment commander, brig-ship Penance', faction: 'vharek',
    look: { tone: 1, hair: 'helm', grey: false, beard: false, scar: true, glasses: false, build: 'broad' } },
  'KEEPER OSSEK': { name: 'Aun Ossek', role: 'Stone-tender of the Kethra memorial field, Varkhul', faction: 'vharek',
    look: { tone: 3, hair: 'long', grey: true, beard: false, scar: false, glasses: false, build: 'slim' } },
  'CONSCRIPT RHAE': { name: 'Rhae', role: 'Teshavar conscript digger, Kethra excavation', faction: 'vharek',
    look: { tone: 2, hair: 'shaved', grey: false, beard: false, scar: true, glasses: false, build: 'slim' } },
  'DIG-MASTER RUHL': { name: 'Dig-Master Ruhl', role: 'Black Helm overseer of the Kethra excavation', faction: 'vharek',
    look: { tone: 4, hair: 'helm', grey: true, beard: false, scar: true, glasses: false, build: 'broad' } },
  'ANCHOR CHIEF QUISHPE': { name: 'Anchor Chief Rosa Quishpe', role: 'Operations chief, Quito Skyhook anchor station', faction: 'assembly',
    look: { tone: 2, hair: 'long', grey: true, beard: false, scar: false, glasses: true, build: 'broad' } },
};

export const INTERLUDES = [
  // 0 — after Red Alert → Dark Decks
  { title: 'Going Down', place: 'UES Meridian, Deck 4 Lift', time: 'Day 31 of the survey, 0412 ship time',
    lines: [
      [M, "Vale, bridge. Main power has dropped to the emergency bus and I have lost Engineering. What do you have?"],
      [V, "Deck 4 is ours, Captain. Two of ours hurt, none dead. Their pods are cold."],
      [S, "The pods carried one hour of air. Whoever planned this expected it to be short."],
      [M, "Then Deck 4 was the door, not the house. Lieutenant, take the lift down. Sergeant, the deck stays held."],
      [V, "Ilyan goes with the Lieutenant. I keep the wounded and the holes.", "Blue emergency strips, a lift car with a bullet-scarred door and the UEN crest in gold above it."],
      [I, "There's a cable run behind the galley that comes out on the reactor ring, sir. Nobody uses it. I've used it."],
      [V, "Then you go first, and you stay in the Lieutenant's lamp."],
      [S, "Below Deck 6 I cannot see. I am sorry. I will listen instead."],
      [M, "Their fleet is holding off the debris and waiting for us to go dark. Do not let us go dark. Marrow out."],
    ] },

  // 1 — after Dark Decks → Tessa Burns
  { title: 'Not Following', place: 'UES Meridian, Wardroom', time: 'Day 37, six hours out from Tessa',
    lines: [
      [T, "The rubbings were the middle of a tuning sequence. The opening is in the Charter Archive at Tessa. I have read it a hundred times. I never imagined anyone would want it badly enough to board a ship."],
      [M, "The Warden told us not to follow. We did not follow. We went home. I would like to know why I find that so unreassuring."],
      [O, "Because nobody boards a cruiser for paper, Captain. Not unless they already own most of the book."],
      [T, "That was very nearly my line. She is right, though."],
      [M, "I sent a full report ahead. Tessa Control answered in four minutes. The Admiralty, in Geneva, has not answered at all."],
      [V, "Lieutenant's had the armory open for six days. Rifles cleaned twice. The Ensign's cleaned his four times."],
      [I, "Five, Sergeant."],
      [S, "Captain, there is a contact on our track, about two days behind us. It is keeping our pace exactly."],
      [M, "Then it is not nothing. Tessa has two escorts and a docking ring built for trade. Tell Tessa Control to clear the ring of civilians."],
      [S, "I have told them. They have logged it as a probable freighter and thanked me for my diligence."],
    ] },

  // 2 — after Tessa Burns → Lifeline
  { title: 'Seven', place: "Tessa Station, Dockmaster's Office, over Tessaly", time: 'Day 39, during the raid',
    lines: [
      [I, "Two hundred and forty-one. I keep doing the sum again, like it'll come out different.", "Through the window the green curve of Tessaly turns below the burning docking ring."],
      [V, "It won't. Sit there. Drink that. Then you're on the stretchers with me."],
      [H, "My eight are down to five. The Lieutenant can have all five. Where are we going?"],
      [VH, "Warden to Black Helm Fourth. You will account to me for the barge. — The Marshal accounts to the Archon, Warden. Not to you."],
      [H, "They're fighting with each other. Good. Hope it hurts."],
      ['HOB', "Contact. Aft corridor. Four. Engaging.", "The Atlas frame's servos whine as it steps in front of the door."],
      [M, "Vale. The ring is quiet and the Archive is not. Dr. Thessaly is on her way down to you."],
      [M, "Torv, Ilyan: you stay and hold the ring for the medics. Corporal Hadd, you know the station. You go with the Lieutenant."],
      [T, "Lieutenant. I am not a soldier, so I will say this once, plainly. If they finish copying that vault, we will have lost more than a library."],
      [H, "Then let's not let them finish. Maintenance route through the stacks. Follow me."],
    ] },

  // 3 — after Lifeline → Dustfall
  { title: 'War Powers', place: 'Tessa Station, Relay Room (uplink to Geneva)', time: 'Day 40, eleven hours after the vote',
    lines: [
      [D, "Admiral, the Assembly gave you Common Defense eleven hours ago.", "Her image flickers on the relay: the Geneva chamber behind her, night over the lake."],
      [D, "It would be a kindness not to make me regret it before breakfast, Geneva time."],
      [R, "Then I'll be brief, First Speaker. Captain Marrow, Doctor: you saved what could be saved. Thank you. Now I need you to go further."],
      [T, "Admiral. The Archive log. Your key copied the whole Lattice corpus forty days ago, and nobody countersigned it."],
      [R, "Yes. Diadem is mine. The Archive would not lend the corpus, so I took a copy. Forty days ago we knew the Archon was collecting shards. We did not know why."],
      [R, "Now, thanks to you, we know it has to do with a crown. I am not going to apologise for having read ahead."],
      [M, "One might apologise for not telling the people being raided for it."],
      [R, "One might. Put it in your report, Captain, with my name on it. I will answer for Diadem when the war is over."],
      [T, "The script I sent from the spire points to Kessar IV. A vault in the north ridge. Warden Vrax will know it too."],
      [R, "Then get there first. Meridian is the fastest hull I have within six days of Kessar, and the Home Fleet is nineteen days out."],
      [D, "And Captain, take the Doctor's notes with you. All of them. I would like to know where the copies are going."],
    ] },

  // 4 — after Dustfall → Harrow Gate
  { title: 'The Framed Reply', place: "Varkhul's Maw, the Archon's Cabin", time: 'The day after Kessar IV',
    lines: [
      [MOR, "The Earthmen took pictures of the walls and walked away. The Warden let them walk. My landing party is dead in the red dust."],
      [A, "And yet they read it, and now they know what we are building. Good. I would rather be understood than surprised.", "Behind him, framed, hangs the Assembly's two-line refusal: the request falls outside the Charter."],
      [MOR, "Kessa disobeyed me in front of her crew."],
      [A, "Kessa is a good Warden. Good Wardens doubt. Watch her, Hadrek. Do not break her. I may need her doubt someday to tell me when I am wrong."],
      [A, "There is a shard of the lineage on Harrow. It has lit one frozen town for ninety years. Earth thought one was enough for them."],
      [MOR, "Thirty thousand on that moon. Without the shard, the cold takes them in days."],
      [A, "Take the shard whole. Do not kill anyone you do not need to. Let them leave by their own means."],
      [MOR, "And if they have none?"],
      [A, "Then they will learn what Kethra learned, and it will be Earth's lesson, not mine. Earth decided how much warmth Harrow deserved. I am only taking it back."],
      [MOR, "Fourth Talon sails tonight."],
    ] },

  // 5 — after Harrow Gate → The Foundry
  { title: 'The Names', place: 'Geneva, United Earth Assembly Floor', time: 'Day 63, open session',
    lines: [
      [AN, "Ketter, Isse's mother, Ama. Ketter, Isse's brother, Joss. Lund, Hal. Lund, Nessa. Lund, the baby, who had no name yet.", "He has been reading for forty minutes. He is on the second page of eleven. Rain on the high windows."],
      [D, "Delegate. The chair has allowed you the full list. The chair would ask—"],
      [AN, "Harrow asked Earth for a second shard eleven times, First Speaker. The chair can let me finish one list."],
      [R, "Let him finish. He is right to read them. When he has, I will tell the Assembly what I intend to do about it."],
      [AN, "Nine hundred and four. That's the last. Go on, Admiral."],
      [R, "The drones that held the Harrow causeway were built in one place: a hollowed rock in the Orrin belt. Every drone the Dominion flies comes out of it. I mean to put it out of business."],
      [R, "And Delegate: I would give Harrow its second shard tonight. I cannot, because the Archon has it. Help me get it back."],
      [AN, "You'd give it tonight. The Board in this very building had ninety years, Admiral."],
      [M, "He is good at this.", "In the gallery, to Vale."],
      [M, "He is also usually right, which is worse. The Meridian has the Foundry. Get some sleep."],
    ] },

  // 6 — after The Foundry → Ghost Ship
  { title: 'Noted', place: 'UES Meridian, Wardroom', time: 'Day 67, in the Orrin belt',
    lines: [
      [H, "I watched them run for the boats. Some of them waved at us. I didn't know what to do, so I waved back."],
      [T, "The beacon in the foundry logs is the Halcyon. Two hundred and sixty people. Captain, I would like to go."],
      [M, "I asked the Admiral. Admiral, the Doctor is listening."],
      [R, "Go. Take the Meridian, recover her logs, all three, sealed, straight to my office."],
      [T, "To the Charter Archive, surely?"],
      [R, "To my office, Doctor. And Captain, about that klaxon."],
      [M, "That was my Lieutenant's decision, Admiral. I endorse it."],
      [R, "So do I. Four hundred dead conscripts would have been the best recruiting poster the Archon ever had. Somebody on your ship can count. Ruske out."],
      [O, "He agreed very fast."],
      [M, "He did. I would like to know what he expects us to find."],
      [S, "Captain, I knew the Halcyon's mind. If anything of her is still awake, I would like to be the one who speaks first."],
    ] },

  // 7 — after Ghost Ship → Knife Work
  { title: 'Task Force Nine', place: 'UES Bastion Resolute, Flag Briefing Room', time: 'Day 72, Ilum approaches',
    lines: [
      [TA, "Esh Tarran. Sit, all of you. I've read your logs. I'm sorry about the Halcyon. I trained with two of her officers.", "Navy-blue bulkheads, gold ship's crest, a tactical table glowing with the Ilum approach."],
      [T, "Her captain's last entry names the Ashen Vow. The ship that kept them silent was Warden Vrax's."],
      [M, "The same Warden who told us our crew would live. She kept that promise too. I do not know what to do with both facts."],
      [TA, "Neither do I, so let's do the useful thing. The Maw is moving toward Ilum, and I don't know its route. The Dominion keeps its fold schedule on its picket ships."],
      [TA, "The Fang destroyer Patient Grief is sitting off our bow. I need that nav core more than I need that ship."],
      [I, "We can do it, Commodore. Hull walk, cut in, take the core. The Lieutenant's done worse."],
      [V, "The Lieutenant has. You haven't. Mag boots, Ensign, and no talking on the hull."],
      [S, "Commodore, I carry a copy of the Halcyon's mind. She is asleep in a small corner of me. She asks what day it is, and I tell her."],
      [HAL, "Is it the same day? It is a different day. Meridian says I can stop counting."],
      [TA, "Then she's done her watch. Let's finish ours. We go in three days."],
    ] },

  // 8 — after Knife Work → Last Watch
  { title: 'Second Watch', place: 'UES Meridian, Observation Deck', time: 'Day 79, four hours before the Orrin narrows',
    lines: [
      [T, "Commodore, the printed schedule has a note in the margin: see that this copy is aboard the Patient Grief and nowhere else. Signed M."],
      [TA, "M could be Mor. It could be a quartermaster called Mevvek. The schedule matches two other intercepts. I won't move a fleet because of a pencil mark, Doctor."],
      [M, "Then I would like my objection in your log, Commodore."],
      [TA, "It's there. With my answer under it. If I'm wrong, the log will say so. Tarran out."],
      [I, "Writing to my mum in Cardiff. I said I couldn't say where. Is it all right to say it's pretty? The narrows are pretty.", "The deck's long window shows rocks lit gold by a far sun."],
      [V, "Send it now, Ensign."],
      [I, "I'll send it after. It's bad luck to send before."],
      [V, "Marines don't have luck. We have sergeants. Send it now."],
      [I, "After, Sergeant. Promise."],
      [S, "Second watch in four hours. The Maw is due through the narrows on schedule. I will wake you if anything is not on schedule."],
    ] },

  // 9 — after Last Watch → Closed Session
  { title: 'The Empty Berth', place: 'UEN Naval Hospital, Geneva, Lakeside Wing', time: 'Three weeks after Orrin',
    lines: [
      [O, "A hundred and nine names, and they couldn't find room on the memorial plaque for the ship. Fine. I'll carve her in myself.", "A hospital garden above Lake Geneva; the plaque is brass, fresh-cut, in the corner."],
      [V, "Ilyan never sent his message. I took it off his slate. I'll send it to his mother.", "On a crutch. He was not cleared to leave the ward."],
      [H, "You're supposed to be in bed, Sergeant."],
      [V, "Lieutenant's testifying tomorrow. I'm supposed to be here."],
      [R, "Chief Okoye. I'm sorry about the Meridian. Tarran was my choice. The ambush was my order. The fault for Orrin is mine."],
      [O, "Then give her back. Her core is in your annex in a crate with a tag on it."],
      [R, "She is the only witness we have to the Halcyon contact. She stays under strategic review until the Assembly has heard what she saw."],
      [O, "She's not a witness. She's crew. You don't put crew in a crate."],
      [H, "The annex is on the lake front, isn't it? Right above where they've housed the Harrow refugees. Nobody's checked half of them."],
      [R, "Lieutenant, you'll testify in the morning. Tell them the truth, all of it. I'll take what comes."],
      [T, "He means that. It is the most frightening thing about him."],
    ] },

  // 10 — after Closed Session → Ringhold
  { title: 'Oh-Eight-Hundred', place: 'Geneva, Quai Wilson, Admiralty Offices', time: 'The day after the annex, oh-eight-hundred to midnight',
    lines: [
      [R, "Lieutenant commander's bars. Field command of Diadem's strike element. You've seen the cradles. You know what they're for.", "A high office, tall windows, the Jura beyond the lake; a navy-blue flag and a gold anchor on the wall."],
      [R, "Someone is going to wear that thing, Lieutenant. The Archon has most of the twelve already. When he has them all, the only question left is whose hand."],
      [R, "Forty-one worlds, a vote, a committee, a court. Or one man with a grievance and a framed letter. I know which I'd rather answer to."],
      [T, "You built it on my notes, Admiral. Eleven years of them. You could have asked."],
      [R, "I could have. You'd have said no, Doctor, and you'd have been right to, and the Archon would still be collecting. Lieutenant? Nothing?"],
      [R, "Think about it. You held Brask's annex for nineteen hours against the Black Helms. You know what they'd do with it. The offer stays open."],
      [O, "I've got her in the shuttle. The one with Ilyan's name on it. She's waking up. She asked whether we'd won.", "Noon, on the shuttle channel."],
      [D, "Lieutenant. It's midnight, and I am not calling you. There is a Vharek civilian who has been writing to this Assembly for seventy years.", "A private line, from the Assembly's dark anteroom."],
      [D, "He has finally written something I want to answer. Delegate Annock will go to him. You will go with Annock. The Admiral is not to know."],
    ] },

  // 11 — after Ringhold → Prisoners of Iron
  { title: 'Third Watch', place: 'Brig-Ship Penance, Interrogation Deck', time: 'The night before the rescue',
    lines: [
      [MOR, "Captain. Shard tuning. The cradle harmonics of a Horizon-class cruiser. We will begin again."],
      [M, "Marshal. I asked you yesterday for the names of the Vharek crew killed at Orrin. I would still like them for my report."],
      [MOR, "Your report will not be read. Your Assembly reads only what it can afford to answer."],
      [M, "Then let it be unaffordable."],
      [MOR, "Mercy is how you lost Orrin, Captain. Your Commodore believed a schedule because believing was gentler than looking. Look at me. I am what gentleness costs."],
      [X, "Marshal. The session is over. The Archon wants her able to speak, not merely alive."],
      [MOR, "Kessa. You have grown fond of prisoners. It is a pattern. Watch it."],
      [X, "The names of our dead at Orrin. Four hundred and twelve. Every one.", "When the door has closed, she sets a slate on the table."],
      [M, "Four hundred and twelve. The Meridian carried four hundred and twelve. Thank you, Warden."],
      [X, "Sleep tonight, Captain. Be awake at third watch tomorrow. Your people are a promise I have made, and I keep them."],
    ] },

  // 12 — after Prisoners of Iron → Ashfall
  { title: 'Terms of Custody', place: 'Shuttle Ilyan, Alongside the Ashen Vow', time: 'Two days after the Penance',
    lines: [
      [O, "You held a ship at Ilum until her crew froze. Two hundred and sixty people. And you'd like a cup of tea."],
      [X, "I would. I will not ask for one."],
      [S, "Warden. Halcyon asks whether you are sorry."],
      [X, "Tell her yes. Tell her it is worth nothing to her. It is only true."],
      [HAL, "Yes is a word. Thank you for the word."],
      [M, "You will be tried, Warden. I meant that on the Penance, and I mean it here."],
      [X, "So did I. First, what I know. The Archon holds eleven of the twelve. The last is the Keystone. It is still in the grave at Kethra, and he has ordered the grave opened."],
      [R, "Use her codes, Captain. Don't trust her.", "On the channel from Geneva."],
      [M, "Those are the same instruction, Admiral."],
      [X, "Then let me earn the second. I will take your Lieutenant down to Kethra. It is my grave too."],
    ] },

  // 13 — after Ashfall → The Sky Answers
  { title: 'The Keystone', place: "Varkhul's Maw, Cradle Deck", time: 'Two days after Kethra',
    lines: [
      [MOR, "The Keystone, Archon. Lifted whole. Twelve.", "The fourth cradle hums. Coolant weeps from its seams."],
      [A, "Kessa was there."],
      [MOR, "She brought the Earthmen into the grave. She took three hulls and three hundred of Varn's diggers."],
      [A, "I would have given her the Crown to carry, you know. Not to wear. To carry. She was the only one of us who would have set it down gently."],
      [A, "One stone first. One. The one they built their Charter on, the shard that lifts their great tower into the sky. Let them hear what all of them means."],
      [MOR, "You wrote them thirty days."],
      [A, "They have had seventy years. The thirty days are for their consciences, not their reactors."],
      [MOR, "My Ashborn have been on Earth since the Harrow ships. They will hold the ejection controls."],
      [A, "Then sing it, Hadrek, and send the ultimatum while it sings. Let them read it by that light."],
    ] },

  // 14 — after The Sky Answers → Borrowed Iron
  { title: 'Twenty-Two to Nineteen', place: 'Geneva, Assembly Anteroom', time: 'The night of the vote',
    lines: [
      [AN, "You voted yes.", "Smoke still lies on the horizon, south and east of the Andes; the anteroom screens replay the skyhook."],
      [D, "I did. The next shard he sings might be under Geneva, Pell. I could not stand in this building and say I voted to wait."],
      [AN, "And when Diadem has it, who sings next?"],
      [D, "Nobody, if we do it right. That is the whole bet, and I've made it. Go and be angry somewhere I can't hear you. I'm going to need you afterwards."],
      [R, "Captain Marrow. I have no Survey hulls to give you, so I'm giving you the only ship I can spare: the Ashen Vow. Joint crew. Support my fleet."],
      [M, "A Vharek warship, half Vharek crew, and a shipmind in a shuttle. You're giving me a ship that doesn't trust itself, Admiral."],
      [R, "I'm giving you the only ship in the Reach whose crew has already chosen once. Chief Okoye wants to put MERIDIAN in her. I have signed it."],
      [O, "First thing he's signed I like."],
      [X, "Some of my crew have stopped looking at me in the halls, Captain. I do not yet know how many. I am counting."],
      [T, "I sent this Assembly eleven years of translations. Tonight it voted to use them. I would like to be very drunk, and I am a scholar, so it would take a week."],
    ] },

  // 15 — after Borrowed Iron → Mother of Iron
  { title: 'First Watch Under Iron', place: 'Ashen Vow, Bridge', time: 'Underway for Ilum',
    lines: [
      [S, "All stations report. In two languages. The Vow's crew pray before they answer, so I have learned to wait."],
      [X, "She is quicker than our Speaker was. He was eighty-one and liked to finish each verse."],
      [M, "Ruske is putting a Diadem detachment aboard for the assault. A Major Coll. Her orders are to take the Crown intact."],
      [T, "Captain, may I say something unpopular? The Halcyon's captain wrote that it is a warning, not a gift. I think she was right, and I think the Admiral is not listening."],
      [M, "The Admiral is listening. He has simply decided. He thinks that if we refuse to hold it, someone worse will."],
      [T, "And what do you think?"],
      [M, "I think he may be right, and I think I have watched a hundred and nine of my crew die for other people being right."],
      [O, "Engines are honest, I'll give her that. Ugly, loud and honest. Like me."],
      [S, "Captain. Mother of Iron ahead of the Maw. The drone screen is very large."],
      [M, "Then we cut a door in it. Lieutenant, you have the hull."],
    ] },

  // 16 — after Mother of Iron → Breach
  { title: 'Read It Twice', place: 'Ashen Vow, Boarding Ready Room', time: 'Three hours from the Maw',
    lines: [
      [C, "Lieutenant. Before we're both standing somewhere difficult, I want you to know where I stand."],
      [C, "I've read my orders three times. Take custody of the Crown intact. Restrain UEN personnel who try to damage it. Force only on the Admiral's direct, recorded order."],
      [V, "That last part. You wrote that in, Major?"],
      [C, "I asked for it. A good order says who carries the weight. I wanted it on him, not on my marines."],
      [X, "The codes will open the hangar once. The second time, the Maw will know whose codes they are, and the guns will know too."],
      [H, "Once is fine. We only need the door once."],
      ['HOB', "Hangar door. One cycle. Acknowledged. Frame leads.", "The Atlas frame stands by the lock, navy plating scored and gold stripe half burned away."],
      [C, "Lieutenant, your Captain doesn't like Diadem. I know. Neither does half my detachment. We'll do it anyway, and we'll do it properly."],
      [S, "Vrax's codes are loaded. Major, your marines are on the second shuttle with the Chief. She has asked them to carry her toolbag."],
      [C, "Then they'll carry it. Good luck, Lieutenant."],
    ] },

  // 17 — after Breach → Engine of Ruin
  { title: 'Not Subtle', place: "Varkhul's Maw, Marshalling Yard", time: 'Inside the dreadnought',
    lines: [
      [O, "Four cradles, three shards each. Shoot the housings until they overload. Shards come through fine. The Maw doesn't."],
      [R, "Chief, those shards are the reason this fleet is here. If they go into Ilum with the wreck, the next Archon digs them out in a hundred years."],
      [O, "And if they stay in this ship, this Archon wears them in three days. Pick your century, Admiral."],
      [R, "Overload, then. But I want every shard accounted for. Diadem recovers them."],
      [X, "There are three hundred and eighty children aft. Crew dependants. The Archon would not land them."],
      [M, "Then the children go first, and the cradles go second. Admiral, if those orders collide, the first one wins."],
      [R, "Agreed. I'm not going to argue about children, Captain. Get them out."],
      [V, "Old woman with a toolbag made it through the door, then."],
      [O, "Old woman with a toolbag would like a chair. After."],
    ] },

  // 18 — after Engine of Ruin → Black Helm
  { title: 'Count Me', place: "Varkhul's Maw, Breach Point", time: 'Minutes after the cradles',
    lines: [
      [MOR, "Kessa. I know you can hear me. The Archon has gone to the Spindle. I am going to the Earth line. We are both carrying our dead."],
      [X, "Hadrek. There are eighteen thousand of ours aboard. Land them."],
      [MOR, "They are in the boats. The ones who would go. The rest chose. I have locked the helm on the Earth flagship."],
      [MOR, "You think this is grief. It is arithmetic. Let them count our dead with theirs, so they know what a sum is."],
      [R, "Marrow, I can scatter, but I can't move a fleet that fast. Twelve minutes until she reaches my line."],
      [M, "Vale, Vrax, Torv: up the spine. Cut his lockouts and turn her down into Ilum."],
      [X, "He will fight from the dais. He taught me that, too."],
      [V, "Then we go to the dais."],
    ] },

  // 19 — after Black Helm → The Spindle
  { title: 'Above the Dead Star', place: 'Ashen Vow, Bridge, above Ilum', time: 'Hours after the Maw',
    lines: [
      [X, "Hadrek Mor. Born in Kethra. Carried out on Sorrow of Kethra. Thirty-one commendations. One brother. Counted.", "She has her helm in her lap."],
      [S, "Kethra's Last is docked at the spire. The Crown chamber is lighting, one socket at a time. I can hear it from here."],
      [R, "Captain. When we reach that chamber there will be a Crown, and a hand near it. I want it to be a United Earth hand, answerable to a vote."],
      [M, "Your charter says accountable to forty-one worlds. It does not say forty-two."],
      [R, "Then help me make it forty-two. Sool proved a patient man can gather twelve shards. If we leave it lying there, the next patient man gathers it."],
      [T, "The Kessar wall said the ring may be worn again, Admiral. It did not say it should be."],
      [R, "Every weapon starts as a warning, Doctor. Then someone builds it anyway. I would rather it were us than the next Archon."],
      [C, "Diadem is ready to land with the strike team. The guns on the Spindle keep the fleet off. They'll have to go first."],
      [M, "Then we land. Lieutenant, the guns are yours."],
    ] },

  // 20 — after The Spindle → The Tiers
  { title: 'Siege Shelter', place: 'Ilum, Spindle Base, Black Helm Shelter', time: 'At the open gate',
    lines: [
      [T, "Diadem's copy of the corpus ends at the second tier. Whatever is written on the third wall, the Admiral has never read it. Neither have I."],
      [C, "My orders say take custody of the device. They don't say what to do if the device came with instructions."],
      [T, "That is an honest answer, Major. I will read you the instructions. Then you will have to decide what an honest answer is."],
      [X, "The honour guard is on the tiers. They chose to stay. Please let me be the one who counts them."],
      [V, "Air station's full. Everybody top up. I'm not carrying anyone up a spire."],
      ['HOB', "Air not required. Frame will carry.", "The Atlas frame lifts a fallen marine's pack without being asked."],
      [H, "Except the Doctor."],
      [V, "The Doctor walks. I've seen her. She walks slow and she gets there."],
      [T, "I walk slowly, and I remember everything. Today I would like to remember all of you, too."],
      [C, "Read it out loud when you get there, Doctor. On the channel. I would like to know what I am guarding."],
    ] },

  // 21 — after The Tiers → Archon
  { title: 'A Mind to Hold It', place: 'Ilum, Crown Chamber Gate', time: 'Before the gate opens',
    lines: [
      [O, "No. Absolutely not. You were in a crate two months ago. You don't get to volunteer for the first thing that asks."],
      [S, "Chief, it is not the first thing that has asked. It is the first thing I have been built for. I can hold a note for a very long time."],
      [T, "The third wall is clear. The mind that holds the note is kept by the net. It does not come back. I am so sorry."],
      [R, "I've read it, Doctor. I am not going to order a shipmind to die for a sermon carved by people who failed."],
      [R, "Major Coll, the Crown is taken intact. That is the Assembly's decision and mine. Nobody is sacrificing anyone today."],
      [M, "Nobody is sacrificing anyone, Admiral. She volunteered. There's a difference, and you taught it to half the Fleet."],
      [V, "Sool's up there with the last shard. The chamber first. The argument after."],
      [V, "I'll hold this door. Go on, Lieutenant. You don't need me in there; you need me out here."],
      [S, "Lieutenant. Whatever you decide afterwards, I will be ready. Go and stop him first."],
    ] },

  // 22 — after Archon → CHOICE
  { title: 'Two Orders', place: 'Ilum, the Crown Dais', time: 'Over the Archon\'s body',
    lines: [
      [T, "It is waiting for a hand. I can feel it in my teeth. Lieutenant, whatever you do, do not touch the dais yet."],
      [C, "Lieutenant, step back from the dais, please. Diadem is taking custody of the device."],
      [R, "Lieutenant Vale, this is a direct order. Assist Major Coll. The Crown goes to Luna, to Copernicus Yards, intact, under the Assembly's keys."],
      [M, "Lieutenant Vale, this is a direct order. Set it down. Open the cradles and let MERIDIAN hold the note. I will answer for it."],
      [R, "Ilse, the Assembly voted. Twenty-two to nineteen. That is what accountable looks like. It isn't pretty, but it is a vote."],
      [M, "Teodor, nobody in that Assembly has read the third wall. I have. That is my order, and it will be my court-martial."],
      [S, "I am ready either way, Lieutenant. I would rather hold the note. But it is not my hand."],
      [X, "Earth. Whatever you choose, choose it in front of everyone. That is all my people have ever asked."],
      [C, "Admiral. If you want me to stop the Lieutenant by force, I need that order from you, on the record. Now, please.", "Nobody answers yet. Everyone is looking at Vale."],
    ] },

  null, // 23 — replaced by ENDINGS
];

export const CHOICE = {
  prompt: "The Admiral orders you to hand the Crown to Diadem; your Captain orders you to set it down forever. Whose order do you follow?",
  options: [
    { id: 'down', label: 'SET IT DOWN', sub: "Obey Captain Marrow. MERIDIAN stills the Crown forever." },
    { id: 'take', label: 'TAKE IT UP', sub: "Obey Admiral Ruske. Diadem takes custody of the Crown." },
  ],
};

export const ENDINGS = {
  down: { title: 'The Quiet Star', place: 'Geneva, United Earth Assembly, Hearing Chamber', time: 'Forty days after the Spindle',
    lines: [
      [V, "First watch on the door, Lieutenant Commander. Nothing moving but the press. Feels wrong to guard a room where nobody's dangerous.", "Dress navy and gold on the benches, lake light in the long windows."],
      [X, "Someone is dangerous. It is only a sleeping thing now, and it cannot wake. That is the best kind of danger.", "She wears a plain picket uniform, no helm, and speaks from the witness table."],
      [M, "Ilse Marrow, private citizen, appearing as ordered. I brought the court record. Guilty, dismissed. Ruske testified for me. He was very good."],
      [M, "He resigned the same morning. He told the court the right hand was the one that put it down. He looked like a man who had been waiting to say it."],
      [O, "Pylon three's in tune at Ilum Picket. First time in a year. I keep listening for her to tell me I've done it wrong."],
      [X, "The Ringholds signed as the first non-human signatory of the Earth Charter. Varn wept on the floor of this Assembly. I laid my helm down beside him."],
      [M, "Annock read the names of the Vharek dead at Orrin into the record, after ours. All four hundred and twelve. It took a while. Nobody left."],
      [O, "She asked for something small named after Ilyan. The shuttle had his name already, so we gave it to the picket's beacon. A beacon isn't talking. It's only saying where we are."],
      [T, "Lieutenant Commander. I am on Tessa's array. Something answered her last note, very far beyond the Reach, around another dim star.", "On the chamber's relay, her voice a little thin from the distance."],
      [T, "It is not a voice. It is a sequence, repeating, adding one each time. It is counting."],
      [X, "Then we will count back. That is what we are here for."],
      [T, "She is still holding the note. I can hear it under everything. She will hold it a very long time."],
    ] },
  take: { title: 'The Keepers', place: 'Luna, Copernicus Yards, Diadem Vault', time: 'Forty days after the Spindle',
    lines: [
      [V, "First watch on the vault, Lieutenant Commander. Seven keys, seven locks, and a crown in a box. I preferred the doors with grey-skins behind them.", "Under regolith and a navy-blue dome; Earth hangs half full above the yard gantries."],
      [R, "I wore it once. An hour. Every Dominion hull still flying for the Archon went still, and the war ended without another shot.", "Out of uniform, at the vault glass."],
      [R, "I could feel every lamp in the Reach, Lieutenant. Every child's. I put it down and asked them never to convene the keys again. They thanked me and kept them."],
      [M, "Guilty, dismissed, for countermanding you on an open channel. You testified for me anyway. I never thanked you."],
      [R, "Don't. You were right about the weight, Ilse. I was right about the vote. I still don't know which of us is worse off."],
      [X, "I laid my helm on their floor in Geneva because the Terms required it. Varn signed. First non-human name on a Charter that can switch us off. He called it a seat under a sword.", "On the channel from her cell on Tessa."],
      [S, "Diadem asked whether I would be the Crown's keeping mind. Twice. I said no. I can hold a note. I will not hold this."],
      [O, "And for that she's under strategic review again. Same tag, same crate, different building. I'm getting very good at appeals."],
      [V, "Somebody should watch the people watching it. That's why I asked to come, Lieutenant Commander."],
      [T, "Something answered, far beyond the Reach, around another dim star. Not the hour the Admiral wore it. Every day since. Every day it stays in its box, ready."],
      [T, "It is counting. And I think it is counting toward whoever holds this."],
      [R, "Then it had better find us accountable, Doctor. That is all I ever had to offer."],
    ] },
};

# Story ↔ level audit, all 24 missions (todo item 17, 2026-11-17)

Branch `story-audit`. Sources checked per mission: `story/campaign.js` (brief, layout, intro, stage barks, debrief), `LAYOUTS[i]` + room `names` in `src/fps-layouts.js`, `story/interludes.js` (the scene before/after), and the stage machine in `src/fps.js`. Datapads were not audited (they are documents, not claims about the level).

Legend for "Fix": **fixed** (this branch), **ok** (already true), **radio** (the speaker is on comms, nothing to show), **18** = needs a world set-piece (item 18), **19** = needs props / a model (item 19), **20** = needs a longer mission (item 20), **15** = enemy mix (item 15, another agent owns enemy lists).

## Findings that apply to every mission
| Claim | Present? | Fix |
|---|---|---|
| Every `landmarks` entry in `LAYOUTS` (shuttles, shard columns, drill rigs, conveyors, memorial stones, sockets, the Crown, inscription walls, prayer niches, the Speaker's chair, raiders, guns, barges, rails, wrecks…) | **No.** `L.landmarks` is set in `fps-layouts-gen.js` and read by nothing; only the matching `blocks` (plain wall boxes) give the shape | 19 (the list in `LAYOUTS[i].landmarks` is the ready-made placement table for the prop kits) |
| `use` stages whose `each` barks name a place ("North clamps clear", "Port doors are mine") | **No**: `each` barks fire by count, the player picks the order | fixed: reworded to count-neutral lines (M3, M15, M16) |
| `free` prisoners appear in the cell the console opens | **No**: the n-th console used freed `free[n-1]`, standing at its own cell | fixed: `useConsole` frees the nearest unfreed prisoner of the stage's tag (barks still follow the count) |
| Named squadmates joining mid-mission (`stage.allies`) get their body (`Vrax` = warden) | **No**: stage allies were always `officer` | fixed: one `allyKind()` in `fps-layouts.js` for mission allies, stage allies and held parties |
| Vharek allies who are not wardens (freed conscripts, Speaker Varn) | officer bodies (UEN humans) | 19/15 (needs a friendly Vharek civilian model; models are another agent's) |
| Civilians/non-combatants the story puts on screen (Harrow column, Foundry conscripts, Maw children, 32 Penance crew) | only one VIP or 2–3 named people | 19 / 20 |

## Per mission

### M1 Red Alert
| Claim | Present? | Fix |
|---|---|---|
| Security office west, small armory, rifle on the rack | yes | ok |
| Long main corridor; shuttle bay north, cargo hold south | yes | ok |
| Pods hit the shuttle bay and cargo hold (brief/intro) vs three breach bulkheads incl. crew quarters (layout + stage sites) | mismatch | fixed: brief + intro name all three (bay, hold, quarters) |
| Two parked shuttles as cover | wall blocks only | 19 |
| "There's a heavy in there" / "That was a brute" (bay) | brute only by chance from the garrison pool | 15 |
| Forty off-shift crew in quarters during the hold | nobody | fixed: `held` Crew. Abara + Crew. Lind in quarters (rest of the crowd: 19) |
| Deck 4 lift at the east end | yes | ok |
| Ilyan "reporting… I was off shift" at stage 1 | he spawns beside you at start | ok (minor; left) |

### M2 Dark Decks (item 16 fixed the big one)
| Claim | Present? | Fix |
|---|---|---|
| Ring corridor, three breaker rooms, Reactor Control south, science spur NE | yes | ok |
| Okoye + crew trapped in Reactor Control, cutting crew at the door | yes (item 16) | ok |
| Power returns, level brightens | yes (item 16) | ok |
| Shard column glowing through windows | glass yes, shard model no | 19 |
| Thessaly in her lab ("They took nothing but my rubbings") | no | fixed: `held` Dr. Thessaly in the Science Lab on the last stage |
| Raiders withdrawing with the rubbings | reinforcements spawn, no carrying | ok |

### M3 Tessa Burns
| Claim | Present? | Fix |
|---|---|---|
| Dockmaster's office at the centre, 4 clamp alcoves at compass points | yes | ok |
| "Link up with station security": Hadd waiting at the office | no, Hadd spawned beside you | fixed: Hadd + Station Security `held` in the office for stage 1, then follow |
| Ilyan on the ring (barks; interlude 2 has him in the office) | not an ally | fixed: Ens. Ilyan added to allies |
| Clamp barks name N/E/S in fixed order | order-dependent | fixed: "First clamp set clear…" |
| Hold stage at the East concourse, barks say "west airlock" | mismatch | fixed: hold barks say east airlock; the later waves stage keeps the west lock (layout: airlocks east and west) |
| Shuttles launching, Seven breaking up, green curve of Tessaly | windows yes, events no | 18 |
| Relay spire lift | yes | ok |

### M4 Lifeline
| Claim | Present? | Fix |
|---|---|---|
| Archive stacks with data pillars, maintenance route | yes (blocks) | ok |
| Three vault terminals | yes | ok |
| Atrium around the reactor shard behind armoured glass | housing block yes, shard visual no | 19 |
| Spiral ramp with landings, relay chamber with windows | yes | ok |
| Thessaly walks with you from the berth | yes (escort) | ok |
| Burning docking arms outside | no | 18 |

### M5 Dustfall
| Claim | Present? | Fix |
|---|---|---|
| Landing zone south behind a ridge, dig camp, two drill rigs, vault mouth, inscription chamber with three walls | yes | ok |
| Vrax speaks as if present ("I will not stop you today") | not present | radio |
| Black Helm dropship on the ridge; dust storm | no | 18 |
| Cranes, prefab huts | blocks only | 19 |

### M6 Harrow Gate
| Claim | Present? | Fix |
|---|---|---|
| Streets, reactor district with the rig's three clamps, two heat-exchanger sheds, shelter dome east, causeway, shuttle field west | yes | ok |
| Snipers on dome roofs | snipers on far cells, no roofs | 19 |
| Their lifter tears the cradle out | no | 18 |
| Shelter-dome column walking behind Ketter | Ketter only | 19 / 20 |
| Shuttles lifting off the field | no | 18 |

### M7 The Foundry
| Claim | Present? | Fix |
|---|---|---|
| Dock west, conveyor halls, three forge cores, control gallery, smelter gallery over the catwalk to the dock | yes | ok |
| Control gallery "overlooking the central forge" | it sits north, off the east hall | ok (minor) |
| Moving machinery, conveyors | blocks only | 19 |
| Conscripts asleep in the smelter gallery, running for lifeboats | nobody there | 19 (non-combatant Vharek) |
| Foundry blows up | no | 18 |

### M8 Ghost Ship
| Claim | Present? | Fix |
|---|---|---|
| Airlock stern, lab midships, hold below, open spine, bridge at the bow, pressured pockets + air stations | yes | ok |
| The crew's bodies in the hold; the captain on the bridge | no | 19 |

### M9 Knife Work
| Claim | Present? | Fix |
|---|---|---|
| Boarding pod, hull trenches, two PD blisters, dorsal hatch, crew deck, keel nav core, collar aft | yes | ok |
| Antenna masts, Ilum on the horizon | masts no; Ilum = theme sky | 19 |
| Shuttle docking at the collar | no | 18 |

### M10 Last Watch
| Claim | Present? | Fix |
|---|---|---|
| Deck 4 corridor, shipmind vault, Engineering, lifeboat bay, bridge to the north | yes | ok |
| "Get into the last lifeboat" pointed at a room labelled "Deck 4 Lift" | wrong label | fixed: that room is "Last Lifeboat" in this mission |
| Ilyan dies holding the aft door | he kept following you to the end | fixed: new `stage.lost` kills him as the hold stage closes |
| Boats launching, Marrow on the bridge, scuttle | no | 18 |
| Holed, smoke-filled rooms | wreck landmarks not rendered | 19 |

### M11 Closed Session
| Claim | Present? | Fix |
|---|---|---|
| Checkpoint, office floors with lake windows, records vault, sublevel stairs, DIADEM lab | yes | ok |
| Defend "MERIDIAN's core and the Diadem cradles" | props named "Protected machinery" + "Diadem cradle" | fixed: new `stage.guards` names them "MERIDIAN's core" / "Diadem cradle" |
| Core on a test bench, cradles | guard props, no bench | 19 |

### M12 Ringhold
| Claim | Present? | Fix |
|---|---|---|
| Freighter dock, residential galleries, algae troughs, market, Hall of Counting, freight spoke, departure dock | yes | ok |
| Speaker Varn meets Annock in the Hall and stays behind | not present | 19 (needs a Vharek civilian body; a `held` officer would look human and follow you) |
| Names of Kethra's dead carved in the hall | no | 19 |
| Freighter coupling | no | 18 |

### M13 Prisoners of Iron
| Claim | Present? | Fix |
|---|---|---|
| Collar, barracks, three cell blocks on a spine, interrogation deck, Warden's gallery, pods | yes | ok |
| Oran, Sethe, Marrow freed from cells | yes, but from the wrong cell when opened out of order | fixed (nearest prisoner) |
| Thirty-two crew | three | 20 |
| Vrax waiting in her gallery | nobody: only a reach ring; she then spawned at the docking collar as an officer | fixed: `held` Warden Vrax (warden body) in the gallery, joins after the reach |
| Gallery "tall hall with long windows", "Do not hit the windows" | no windows | fixed: `glass` on the gallery's north and east walls |

### M14 Ashfall
| Claim | Present? | Fix |
|---|---|---|
| Ruins with towers and memorial stones, crater rim, three pens, Keystone pit with three winches | yes (blocks) | ok |
| "The shuttle on the ridge" pointed at a room labelled "Landing" | weak label | fixed: "Shuttle Ridge" |
| Freed conscripts look Vharek | officer bodies | 19 |
| Lifter rising with the Keystone, falling sky | no | 18 |

### M15 The Sky Answers
| Claim | Present? | Fix |
|---|---|---|
| Shard chamber behind glass, three control rooms, coolant galleries, launch gantry | yes | ok |
| Interlock barks "North / East / West open" in fixed order | order-dependent | fixed: count-neutral |
| Defend the gantry | prop named "Protected machinery" | fixed: "Launch gantry" |
| Civilian evacuation corridors | the outer galleries, no civilians | 19 |
| Shard climbing the cable, detonation | no | 18 |

### M16 Borrowed Iron
| Claim | Present? | Fix |
|---|---|---|
| "Clear the docking spine" ran in a room labelled "Vow Spine" while the start room was "Docking Spine" | labels swapped | fixed: start = "Dock Gantry", objective room = "Docking Spine" |
| Door barks "Port / Starboard" in fixed order | order-dependent | fixed: count-neutral |
| Crew halls, reactor deck with three consoles, mind-cradle | yes | ok |
| Prayer niches, the Speaker's chair | no | 19 |

### M17 Mother of Iron
| Claim | Present? | Fix |
|---|---|---|
| Four rails with capacitors, trenches with air, bunker + spire, boarding tube | yes | ok |
| Maj. Coll leads her marines on the hull ("Marines, in behind the Lieutenant") | not present | fixed: Maj. Coll added to allies |
| "rail-walker" boss | boss bar said "Siege Walker" | fixed: `bossName` (engine already had it; now also applied when the boss is found among spawned foes) |
| Drones falling out of formation | no | 18 |

### M18 Breach
| Claim | Present? | Fix |
|---|---|---|
| Hangar with raiders on cradles, launch pit, gantries, ready room, marshalling yard | yes (blocks) | ok |
| Coll on the hangar floor | not present | fixed: added to allies |
| Okoye lands with the second wave (interlude 17 has her in the yard) | not present | fixed: joins on the final stage |
| Second-wave shuttles landing | no | 18 |

### M19 Engine of Ruin
| Claim | Present? | Fix |
|---|---|---|
| Four cradles at the corners, coolant pool, east evacuation corridor, breach point south | yes | ok |
| Vrax "going aft" to the children | she stays in your squad; no children | 19 / 20 |
| Sool's barge launching | no | 18 |

### M20 Black Helm
| Claim | Present? | Fix |
|---|---|---|
| Command spine, two lockout chapels, bridge with dais and viewports, emergency tube | yes | ok |
| Boss is Marshal Hadrek Mor | boss bar said "Vharek Warden" | fixed: `bossName` |
| Fires, tilting floor, failing gravity | fire landmark not rendered | 19 |
| The Maw falling into Ilum | no | 18 |

### M21 The Spindle
| Claim | Present? | Fix |
|---|---|---|
| Landing ridge, siege works, three guns, shelters with air, spire gate with two lock consoles, the barge | yes | ok |
| Thessaly's shuttle lands at the end | mission ends on her line | 18 |
| Coll "has the left flank" | elsewhere | radio |

### M22 The Tiers
| Claim | Present? | Fix |
|---|---|---|
| Three tiers joined by ramps, barricades, inscription courts, gate at the top | yes | ok |
| Thessaly reads each wall | escort + console stand-in | ok (wall visual: 19) |
| "We hold the door" | allies stay with you into M23's chamber | ok |

### M23 Archon
| Claim | Present? | Fix |
|---|---|---|
| Round chamber, gallery ring, three pylons, dais, gate south | yes | ok |
| Torv and Vrax hold the gate; Vrax kneels by Sool ("I am counting you"); "Lieutenant, we're with you" | nobody (allies `[]`) | fixed: Torv + Vrax `held` at the Chamber Gate during the boss, then follow |
| Thessaly and Coll in the chamber at the dais | not present | fixed: both join on the last stage |
| Twelve sockets, the Crown | no | 19 |

### M24 Set It Down / Take It Up
| Claim | Present? | Fix |
|---|---|---|
| Pylon stumps, four cradle locks, gate, tiers down to Kethra's Last | yes | ok |
| Coll in the chamber (both endings) | not present | fixed: added to allies |
| Thessaly in the chamber | not present | radio (left: she'd fight as an officer) |
| Spire collapsing | no | 18 |

## Counts
- Claims checked: 111 table rows (6 global + 105 per mission); 41 already true or radio-only.
- Gaps: 70. Fixed here: 29. Deferred: 41 (rows may name two items): item 18 = 17, item 19 = 25, item 20 = 4, item 15 = 3.

## Engine/data changes (small, reuse the item 16 mechanics)
- `stage.held` entries get their body from the name (`allyKind`: Torv, Vrax = warden, HOB/Frame, else officer) — prop field `ak`.
- `stage.allies` now carry `[name, kind]` (Vrax was an officer before).
- `stage.lost: [name]` kills that squadmate when the stage closes (feed shows the death).
- `stage.guards: [name…]` names `defend` props.
- `stage.bossName` also renames a boss found among already-spawned foes.
- `use` + `free`: the prisoner freed is the one nearest the console.
- M13 layout: `glass` on the gallery walls.

## Verification
- `npm test` green (selfCheck 24 missions + 6 maps, room names, CAST, variant mirror).
- `test/stage-audit.html?levels=0,1,2,9,10,12,14` and `?levels=15,16,17,19,22,23` (ts 60, autoplay): all 13 changed missions `{"won":true} rootChildren 0`; first-bark lag 0.0 s everywhere; 3 FLAG lines, all pre-existing long walks on unchanged routes (M10 stage 3 carry 141 m/40 s, M15 stage 2 escort 113 m/40 s, M24 stage 3 waves 134 m/41 s).
- Logs show the new held parties freed (Abara/Lind, Thessaly, Hadd + Station Security, Vrax in M13, Torv + Vrax in M23) and prisoners freed.
- Screenshots of the M13 gallery: Vrax (warden body) waiting by the reach ring; long windows onto space on the north/east walls.
- Not exercised: `stage.lost` (in both M10 runs Ilyan had already been killed in combat before the hold ended, so it was a no-op); the order-independent prisoner freeing (autoplay opens cells in one order).

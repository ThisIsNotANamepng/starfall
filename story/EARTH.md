# Earth adaptation guide (2026-11-17) — source of truth for the "United Earth Navy" rewrite

The user asked: keep the story largely the same **and keep its twist** (the invaders have a real grievance, a defector crosses over, our own admiral wants the superweapon), but the good guys are now the **United Earth Navy (UEN)** and the bad guys are **alien invaders**. Settings must be more detailed and realistic and mixed: some in space (ships, stations), some on cool colonies, some **on Earth**. Human side = mostly humans (some robots); robots have different stats/abilities from humans. UEN colours: **deep navy blue and royal gold**.

Every agent working on the rewrite follows this file. If you need a name that isn't here, invent it in the same register, then add it to the table in your journal (`journal/<you>.md`) so the others can see it.

## 1. Setting
- **When:** 2190s CE. "AS" dates become CE: `year CE = AS + 1889` (301 AS → 2190, 235 AS → 2124, 297 AS → 2186). "Starfall" stays the name of the event: in 2079 a rain of Lattice fragments ("shards") fell through the inner Solar System; humanity learned fold drives and reactors from them and spread to ~40 colonies in **the Reach**.
- **Shards / Lattice / Crown / Spindle / Ilum / Makers:** unchanged (alien artefacts older than both species).
- **Earth is home, and is reachable.** Earth surface and Luna appear on screen (see mission table). Real places are fine (Geneva, Quito, Luna); keep them plausible near-future, not flashy.

## 2. Name mapping (apply everywhere: story, codex, arsenal names, UI text)
| Old | New |
|---|---|
| Concord of Free Worlds / the Concord | **United Earth** (government) / **the UEN** (navy) / "Earth" in casual speech |
| the Accord (founding treaty), "Accord's Reply" | **the Earth Charter** (United Earth and its colonies); "the Charter's Reply" |
| the Assembly | **the United Earth Assembly** (sits in **Geneva**) |
| First Speaker Oriane Dace | **First Speaker Oriane Dace**, United Earth Assembly (unchanged) |
| Delegate Annock | Delegate Annock, for the **frontier colonies** |
| Survey Fleet / Home Fleet | **UEN Survey Command** / **UEN Home Fleet** |
| CSV (ship prefix) | **UES** (United Earth Ship): UES Meridian, UES Halcyon |
| Admiralty, Admiralty annex | **UEN Admiralty**, **Admiralty annex, Geneva** |
| Diadem marines | **UEN Marines (Diadem detachment)** |
| Tessa Station (frontier capital) | **Tessa Station**, frontier capital, in orbit over the colony world **Tessaly** |
| Accord Archive | **Charter Archive** (Tessa) |
| Accord Shard (Tessa reactor) | **Charter Shard**: the shard powering Earth's **Quito Skyhook** (space elevator) — see M15 |
| Calder (core world) | **Earth** holds most shards; the full Diadem cradle set is at **Luna, Copernicus Yards** |
| "forty-one worlds" | Earth and its forty colonies ("forty-one worlds") — unchanged count |
| Ringholds become the "forty-second signatory" | Ringholds become the **first non-human signatory of the Earth Charter** |
| Vharek, Dominion, Archon, Wardens, Black Helms, Ringholds, Ashborn, Iron Tithe, Varkhul, Kethra | **unchanged** — they are the alien invaders |
| Motto "First the open hand" | UEN Survey Command motto, unchanged |

Characters keep their names, roles, voices and arcs. Marrow, Okoye, Thessaly, Torv, Ilyan, Hadd, Ruske, Coll, Tarran, Dace, Annock are human; MERIDIAN and HALCYON are shipminds.

## 3. The twist, re-anchored on Earth
- **The grievance:** after Kethra was destroyed by a falling shard (2120), the Vharek sent **forty barges** of refugees and asked the **United Earth Assembly** for two shards and safe harbour for their children. In **2124** the Assembly replied in two lines: "The Assembly regrets that the request falls outside the Charter." The barges turned back; many did not survive. That reply, framed in Sool's cabin, is still the heart of the story.
- **The invasion:** Sool's Dominion now raids Earth's colonies and finally strikes at Earth itself (M15) — they are invaders, but invaders with a reason. Keep Varn's Ringholds (civilians who want bread, not a crown), Vrax's defection (M13), and Ruske's Project Diadem (the UEN's own plan to wear the Crown).
- **The choice:** unchanged (set it down / take it up). In "take", Ruske wears it from **Luna**, not Calder.

## 4. Mission settings (change `place` and `theme` exactly as below; layouts are fixed — describe each place so it fits the existing layout text)
| # | Name (may keep) | New place | theme |
|---|---|---|---|
| 1 | Red Alert | UES Meridian, Deck 4 | concord |
| 2 | Dark Decks | UES Meridian, Engineering | dark |
| 3 | The Accord Burns → **Tessa Burns** | Tessa Station, Docking Ring (over Tessaly) | tessa |
| 4 | Lifeline | Tessa Station, Charter Archive & Relay Spire | tessa |
| 5 | Dustfall | Kessar IV colony, Lattice Vault (red-desert mining colony) | kessar |
| 6 | Harrow Gate | Harrow, ice-moon colony | ice |
| 7 | The Foundry | Orrin Belt, Dominion drone foundry | foundry |
| 8 | Ghost Ship | UES Halcyon (derelict), near Ilum | derelict |
| 9 | Knife Work | Dominion destroyer *Patient Grief* | hull |
| 10 | Last Watch | UES Meridian, Orrin Narrows | dark |
| 11 | Closed Session | **Earth — UEN Admiralty annex, Geneva** | **earth** |
| 12 | Ringhold | Ringhold Teshavar, Varkhul orbit | ringhold |
| 13 | Prisoners of Iron | Dominion brig-ship *Penance* | brig |
| 14 | Ashfall | Varkhul, the Kethra crater | ashfall |
| 15 | The Sky Answers | **Earth — Quito Skyhook anchor station, Andes** (the Charter Shard powers the elevator; Okoye sends it up the cargo line, it detonates 30 km up) | **skyhook** |
| 16 | Borrowed Iron | **Luna — Copernicus Yards**, the Ashen Vow in dry dock | **luna** |
| 17 | Mother of Iron | Hive carrier *Mother of Iron*, dorsal hull | hull |
| 18–20 | Breach / Engine of Ruin / Black Helm | Varkhul's Maw | maw |
| 21–24 | The Spindle … Set It Down | Ilum, the Spindle | lattice |

Interludes may also be set on Earth (Geneva Assembly floor, a naval hospital, Luna) and on colonies. The epilogue hearing happens in Geneva.

## 5. Robots
- **Human side:** mostly humans. The UEN also fields **Atlas combat frames**: bipedal robots that go with marine and security squads (engine kind `frame`; allies whose name contains `Frame` or `HOB` use it). One named frame, **HOB** ("Atlas frame, serial H0-B, attached to Torv's squad"), speaks in short clipped telemetry; CAST key `'HOB'`, faction `'ai'`. HOB joins from mission 3 (add `'HOB'` to the `allies` list of about 8 missions where it fits, at most 3 allies per mission; never in M8, M23). HOB survives.
- **Alien side:** Vharek soldiers are living aliens. Their machines are drones, walkers and mites (already robots).
- **Robot rules (engine, see journal/robots.md):** robots have no headshot bonus, heavy plating, no regenerating shield, ignore smoke and vacuum, never flinch, are stunned and take extra damage from arc/EMP; humans and aliens get headshots, flinch, are blinded by smoke and need air. Write codex text consistent with that.

## 6. Colours
- **UEN:** deep navy `#14233f` (uniforms, hulls), royal gold `#c9a227` (trim, rank, insignia). In-game team-0 accents (tracers, name tags, fleet markers) use gold `#e0b43a`.
- **Vharek:** dark iron + red `#ff3b30` (unchanged).
- The **menu/HUD chrome** keeps its mission-control style (black, hairlines, orange accent); only faction-specific elements use navy/gold.

## 7. Game title
Title stays **STARFALL**; subtitle "UNITED EARTH NAVY". Internal ids (`concord` theme, team 0, `CONCORD` constants) stay as-is in code — `concord` means UEN. Only player-visible text changes.

## 8. Future work (do not do now)
- **Photorealistic people** — the user wants to revisit later (realistic scanned/sculpted humans, better faces, motion-captured animation). The current pass uses a free CC0 glTF figure (or improved procedural figures) as a stepping stone.

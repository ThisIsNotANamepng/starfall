# Starfall (United Earth Navy) — Arsenal & Order of Battle

Hardware bible for infantry weapons, gear, enemy units, starship systems, ship classes and doctrine. Numbers live in `story/arsenal-data.js`; this file explains why they are what they are. World facts come from `src/lore.js`. Narrative is in `story/STORY.md`, owned by another writer. Where the two touch, the story wins and this file changes to match.

---

## 0. Ground rules of the technology

These six facts constrain every design below. If a new item breaks one, it does not ship.

1. **Shards are scarce, and they are power.** An aether shard is a fragment of the Lattice. It folds space for crossings, and the same fragment can be tuned to project fields (shields) or focused light (lances). The UEN holds most known shards in common. The Vharek hold few, and they spend those on drives and on the Wardens. That single fact explains both arsenals.
2. **UEN = field and light.** Its ships and soldiers run on shard pylons, so it fights with lances and regenerating shield envelopes, and it can afford precision. It trades armor away for both.
3. **Vharek = iron and mass.** They rebuilt in orbit from wreckage, so their tools are kinetic (rivets, spikes, rams), chemical-plasma (torpedoes), mechanical (drones, striders), and human (boarding). They stack armor because they cannot stack shields.
4. **Pulse is the universal small arm.** Packets of ionized gas from a capacitor bank. They are cheap, reliable and easy to manufacture, and both sides use them. Shields and armor each degrade pulse in their own way.
5. **Heat is the real magazine.** Every energy weapon is limited by how fast it can dump heat. That is why lances charge, rifles bloom, the squad gun is called "the Kettle", and battleships fight in salvos instead of streams. "Reload" on a pulse weapon means swapping a spent capacitor-and-gas cell.
6. **Sensors decide fights.** Space is empty and hot hulls glow. Whoever sees first and holds a firing solution wins, which makes scouts, command ships, jammers and smoke central rather than decorative.

### Damage triangle (both scales)

| Attack | Good against | Bad against | Real-world analogue |
|---|---|---|---|
| Pulse (ionized gas) | Light hulls, unarmored infantry, strike craft | Armor | Small-caliber automatic fire |
| Lance (shard-light) | **Shields** (×1.25 infantry, ×1.4 ship) | Smoke/obscurant, armor, range-limited by charge | Directed energy |
| Kinetic (coil, rivet, spike, spinal driver) | **Armor** (ignores or partly ignores it) | Shields (×0.7 infantry, ×0.8 ship), fast movers it must lead | AP shot, railgun |
| Plasma burst (launcher, torpedo) | **Hull**, groups, armor | Shields (torp ×0.5), point defense (torp) | HE / shaped charge |
| Arc (ion discharge) | Shields (×2.2), machines (×2) | Flesh (×0.8), range (14 m) | EMP / taser |
| Guided (missiles, torpedoes, bombers) | Anything outranged | PD, flak, jamming | Anti-ship missile |
| Boarding | Crippled, unshielded ships | Live shields, PD, defenders | Naval boarding party |

**Armor vs shields.**
- Shields soak every damage type, regenerate when not under fire (5 s delay in `fleet.js`), and are tuned against pulse. Lances overload them.
- Armor is a flat deduction from every hit. It never regenerates, but it never runs out either. It makes pulse spam nearly useless and barely notices a coil slug or a torpedo.
- A UEN hull fights well until its envelope collapses, then dies quickly. A Vharek hull fights badly at any given moment but takes far longer to die.

---

## 1. Infantry weapons

**Procurement.** UEN small arms are built by three cooperatives:
- **Tessa Arsenal Cooperative (TAC)**: pulse weapons, grenades.
- **Selumar Optics Collective**: lances, scopes, fire control.
- **Torvan Pylonworks**: coil weapons, heavy gear, anything with a capacitor larger than a fist.

Designations follow UEN Survey Command practice: a role code, a model number, and a name chosen by the first unit to field it.

Captured Vharek arms are issued under UEN reporting names. Their real names are given where known.

Stats are summarised here. Exact values are in `INFANTRY_WEAPONS`.

### 1.1 Time-to-kill reference (computed from the data, no reloads, at 10 m)

Targets:
- **Trooper**: 85 hp.
- **Brute (Heavy)**: 330 hp, armor 2.
- **Warden**: 260 hp, 120 shield, armor 2.
- **Player**: 100 hp, 100 shield, at 30 m.

Each cell gives shots to kill / time to kill.

| Weapon | Trooper | Brute | Warden | Player @30 m |
|---|---|---|---|---|
| Vesper sidearm | 3 / 0.32 s | 12 / 1.7 s | 14 / 2.1 s | 8 / 1.1 s |
| Tessa-9 rifle | 6 / 0.48 s | 26 / 2.4 s | 28 / 2.6 s | 14 / 1.3 s |
| Breaker scattergun | 2 / 0.83 s (1 inside 6 m) | 6 / 4.2 s | 7 / 5.0 s | out of range |
| Shardlight Lance | 1 / 0.75 s | 3 / 4.9 s | 3 / 4.9 s | 2 / 2.8 s |
| Maelstrom launcher | 1 | 3 / 2.5 s | 4 / 3.8 s | 2 / 1.3 s |
| Kestrel carbine | 7 / **0.40 s** | 30 / 1.9 s | 33 / 2.1 s | 24 / 1.5 s |
| Longwatch marksman | 2 / 0.50 s (1 headshot) | 7 / 3.0 s | 8 / 3.5 s | 4 / 1.5 s |
| Hadrin squad gun | 6 / 0.50 s | 24 / 2.3 s | 27 / 2.6 s | 13 / 1.2 s |
| Hammerwright coil | 1 / 0.35 s | 4 / 4.4 s | 5 / 5.8 s | 3 / 3.1 s |
| Cutter arc | 9 / 0.80 s | 35 / 3.4 s | 32 / **3.1 s** | out of range (14 m) |
| Nailer rivet driver | 3 / 0.50 s | 11 / 2.5 s | 14 / 3.3 s | 8 / 1.8 s |
| Khal hook-axe | 1 | 3 / 2.0 s | 4 / 3.0 s | melee |

How to read the table:
- The rifle is the yardstick. Nothing is strictly better than it everywhere.
- Close-range weapons beat it inside their band and lose outside it.
- Precision weapons trade rate for single-shot authority.
- The arc projector is the fastest answer to a Warden but the slowest answer to everything that has no shield.

### 1.2 UEN issue

#### PS-4 "Vesper" Pulse Sidearm — TAC, secondary
- **How it works.** A twelve-shot capacitor cell feeds a short gas chamber. Every shot is a full-power packet, so the sidearm hits harder per shot (30) than the rifle (15) but cannot sustain it.
- **Feel.** A crisp, dry *tak*, with a rising whine as the capacitor recharges between shots. The muzzle kicks up and returns cleanly. The tracer is a short teal smear about a metre long.
- **Niche.** The backup that is never useless: three body shots kill a trooper. It has an infinite reserve (in-engine softlock guard). In-universe, crews recharge the cell from any ship socket.
- **Flaws.** Hard falloff past 22 m. Bloom builds quickly when you fire fast.
- **Reputation.** "The Vesper never ran dry on anyone." Every Survey Command officer is issued one at commissioning, and many carry the same one for thirty years.

#### Tessa-9 Pulse Rifle — TAC, primary
- **How it works.** A 32-packet cell runs through a rotating dual chamber, and alternating chambers let it fire at 620 rpm. "Tessa-9" is the ninth trial pattern submitted to the Earth Charter's first arms board. The board accepted it because a Torvan, a Selu and a human could each strip it with gloves on.
- **Feel.** A rhythmic *thrum-thrum-thrum* with a subsonic undertone. The muzzle climbs gently and the weapon walks right in long bursts. Teal tracers on every third packet.
- **Niche.** Generalist. Accurate to about 30 m, usable to 80.
- **Flaws.** Brutes' armor takes 2 off every packet. It is outclassed at close range by the carbine and at long range by the Longwatch.
- **Reputation.** Reliable and unloved. Its nickname, "the Survey Stick", comes from its original job of scaring wildlife off landing sites.

#### Breaker M3 Scattergun — TAC, primary
- **How it works.** One heavy cell discharges through a fluted choke into nine sub-packets.
- **Feel.** A deep *whump* with a crack on top, and the kick throws the muzzle high. The pump action is a capacitor vent: a hiss and a puff of steam. Nine short orange-teal streaks per shot.
- **Niche.** Boarding defence. One shot kills a trooper inside 6 m, and a Breaker is the first thing you want in your hands when a Vharek pod opens. Torvan security teams favour it.
- **Flaws.** Useless past 25 m. Armor eats pellet damage: each pellet loses 2 against a brute.
- **Reputation.** Sgt. Torv calls his "Doorkeeper." Its sound is the one Vharek boarders learn first.

#### SL-2 Shardlight Lance — Selumar Optics Collective, heavy
- **How it works.** A splinter of aether shard sits in a resonance cradle. The 0.75 s charge tunes the cradle, and release fires a coherent shard-light beam. It is the same principle as a ship's lance battery, scaled down about a thousandfold. Against shard-tuned fields the beam does ×1.25 damage, because the field tries to absorb its own kind of light and saturates.
- **Feel.** The charge rises from a glassy hum to a choir-like chord. The shot is a sharp *snap* followed by a ringing tail. The beam is a ruler-straight white-teal line that persists for 0.3 s, and dust motes sparkle along it. The weapon is heavy and rocks back on the shoulder.
- **Niche.** Kills Wardens and anything shielded at range. One-shots troopers. The scope zooms to 26° FOV.
- **Flaws.** The charge time gives you away. Only 4 shots per cell. A beam is light, so Murk smoke scatters it and blocks the shot.
- **Reputation.** Very few are made, because every one needs a shard. Losing one is a court-martial matter. Selu crews give each lance a name.

#### PL-6 "Maelstrom" Plasma Launcher — Torvan Pylonworks, heavy
- **How it works.** A magnetic bottle of unstable plasma, lobbed at 30 m/s. The bottle collapses on impact or at 120 m, whichever comes first.
- **Feel.** The launch is a hollow *thoomp*. The bolt is an orange-white sphere trailing sparks, arcing with visible drop. The detonation is a bass blast, a shockwave ring and a heat shimmer. The weapon recoils hard and the reload is a two-handed cassette swap.
- **Niche.** Groups, brutes, striders (×1.2 vs machines) and cover. Kills a trooper with one shot.
- **Flaws.** Slow projectile, 3-round cassette, 50% self-damage. Useless in a corridor fight that is already at point-blank.
- **Reputation.** Officially a "breaching and area-denial tool." Unofficially "the Argument."

#### PC-7 "Kestrel" Pulse Carbine — TAC, primary *(new)*
- **How it works.** A Tessa-9 cut down for shipboard security: shorter chamber, faster cycling, 40-packet cell.
- **Feel.** A high, buzzing *brrrt* that is almost a whine. Recoil is light but jittery, so the sights vibrate rather than climb. Tracers are thin, short and frequent.
- **Niche.** Corridors and the decks of the Meridian. At 195 dps inside 12 m it beats the rifle (155). It has the fastest swap (0.3 s) and +6% move speed.
- **Flaws.** Damage halves past 40 m. Armor removes 2 of its 13 per hit, which makes it the worst automatic against brutes.
- **Reputation.** Standard issue for ship security after the Tessa Station raids. Marines call it "the Hairdryer."

#### M-12 "Longwatch" Marksman Rifle — Selumar Optics Collective / TAC, primary *(new)*
- **How it works.** A semi-automatic pulse rifle with a long, cooled chamber and a Selu-built ranging scope. A shot is a tightly collimated packet that keeps 75% of its energy out to 160 m.
- **Feel.** A deep, ringing *crack*, then a brief cooling hiss. The muzzle jumps once and settles. The tracer is a thin teal needle. The scope reticle shows a range ladder.
- **Niche.** Counter-sniper and overwatch. A headshot (114) one-shots a trooper. It is the answer to Vharek Spotters.
- **Flaws.** Bloom is 0.9 per shot, so it rewards paced shots (about one every 0.6 s) and punishes spam. 10 rounds per cell.
- **Reputation.** Selu shooters like it for its patience. A UEN marksman logs every shot. Captain Marrow's standing order: "If you can't name the target, don't press."

#### SPG-14 "Hadrin" Squad Pulse Gun — TAC, primary *(new)*
- **How it works.** A belt of linked cells feeds a 90-packet drum. A heavy radiator shroud is what makes the sustained fire possible.
- **Feel.** A chugging *dun-dun-dun* lower than the rifle. The shroud glows orange as heat builds, and you hear a kettle-like hiss in pauses. The reload takes 4.4 s: open the feed tray, swap the belt, slap it shut.
- **Niche.** Holding a door or a corridor, suppressing waves. Its 16 damage loses less to armor than the rifle's 15. Spread halves again when crouched or aiming down sights.
- **Flaws.** 82% move speed and a 4.4 s reload. A dead gunner at the reload is the classic failure.
- **Reputation.** Nicknamed "the Kettle." Named after Cpl. Hadrin, the gunner who first used one to hold the Tessa ring junction.

#### KR-3 "Hammerwright" Coil Rifle — Torvan Pylonworks, heavy *(new)*
- **How it works.** Eleven stacked electromagnetic coils fire a 9 mm tungsten-iridium dart. It is kinetic: no plasma and no shard. The dart **ignores armor** and **pierces two bodies**. Shields bleed its momentum away (×0.7). The 0.35 s capacitor charge is short enough to feel like a heavy trigger.
- **Feel.** A rising electric *zzzip* on the trigger, then a sonic *CRACK-boom*, the second report being the dart breaking the sound barrier in atmosphere. In vacuum you hear only the coils' metallic ring. Its tracer is a faint ion wake, not a beam. The recoil is a hard straight-back shove.
- **Niche.** Brutes, Bulwarks (it punches through the slab), striders, and lines of troopers in a corridor. It fires straight through Murk smoke, so you can blind a target and still kill it.
- **Flaws.** Poor against Wardens and shielded players. 5 rounds per mag, 20 in reserve.
- **Reputation.** A Torvan mining tool turned into a weapon. Torvan say "a hammer doesn't care what the wall thinks."

#### AP-2 "Cutter" Arc Projector — Torvan Pylonworks, heavy *(new)*
- **How it works.** A hull-welding arc generator with the safety limiter removed. It finds the nearest target in a 10° cone within 14 m and holds a continuous arc on it, then jumps to 2 more targets within 4 m at 60%.
- **Damage.** ×2.2 against shields and ×2 against machines. It conducts straight through armor. Against flesh it deals only ×0.8.
- **Feel.** A sputtering, crackling buzz with an ozone feel. A violet-white branching arc dances between targets, bright enough to light up the room. The barrel vibrates. Releasing the trigger gives a short capacitor *thunk*.
- **Niche.** Drone swarms, Mites, Wardens (fastest kill in the game at 3.1 s), and dropping Bulwark slabs.
- **Flaws.** 14 m range. Mediocre against troopers and slow against brutes.
- **Reputation.** "Engineering's revenge." Chief Okoye allegedly keeps one under her bunk.

### 1.3 Captured Vharek arms

The Vharek do not build to export. Their weapons are industrial: rivet guns, spike-throwers and hook-axes are the same tools that built their orbital habitats. UEN forces issue captured arms only when supply lines fail.

**Mechanic:** captured weapons draw from the `vharek` ammo pool, which refills only from Vharek drops.

#### Ghor-pattern Rivet Driver ("Nailer") — Vharek foundry, primary
- **How it works.** A pneumatic-magnetic driver fires red-hot iron rivets at 90 m/s. Vharek name: *ghor-kesh*, "hull-mender." The same pattern fastens hull plates.
- **Feel.** A heavy, mechanical *CHUNK-CHUNK* with a pneumatic exhale. Rivets glow orange in flight and visibly drop. They stick in walls and glow for 10 s. The recoil is a jolt to the elbow.
- **Niche.** High per-hit damage (34): three rivets kill a trooper. It is good against armor-light targets at mid range.
- **Flaws.** The projectile must be led. It is poor against shields (×0.7) and its ammunition is scarce.
- **Reputation.** Every Vharek trooper is trained to repair a hull breach with it first and fight with it second.

#### Khal Boarding Hook-Axe — Vharek, melee
- **How it works.** A hardened bearded axe with a back-spike for prying hatches. Vharek boarders rate it above any gun in the first three seconds after a breach.
- **Feel.** Heavy and slow to wind up. The swing whooshes, and a hit lands as a meaty, metallic *chunk*. The camera lurches with the swing.
- **Niche.** Quick-melee on V once picked up. 110 damage one-hits a trooper, ×1.5 from behind. It **pries DOOR tiles in 1 s** instead of 3.
- **Flaws.** 2.2 m reach. Using it means you are standing next to whatever you missed.
- **Reputation.** Only one is taken intact per boarding action, from someone who will not need it. UEN marines collect them, and Vharek count this as desecration.

### 1.4 Grenades and deployables (G key / gear slot)

| Item | Effect | Counter it provides | Counter to it |
|---|---|---|---|
| **G-1 Splinter** frag (TAC) | 120 dmg, 5 m, 2.2 s fuse, bounces, can be cooked | Groups, cover campers, Spotter nests | Distance; Bulwark slab absorbs it |
| **G-4 Tinder** arc grenade (Torvan) | 40 dmg ×4 vs shields (160), ×2 vs machines, 6 m, stuns machines 3 s, drops Bulwark slab 4 s, detonates limpets | Wardens, drones, striders, minefields | Little effect on flesh |
| **G-7 Murk** obscurant (Selumar) | 7 m metallic cloud for 12 s. Blocks AI line of sight, lance beams and drone sensors | Spotters, lance-armed Wardens, drone tracking | Coil slugs pass through it; Breachers rush through it |
| **DB-2 Picket** field-wall (Torvan) | Deployable 2 m shard-field barrier, 300 hp, 30 s, one per mission | Holdouts, VIP escort | Plasma, arc |
| **WS-5 Watchdog** sentry (TAC) | Auto-turret with a rifle-equivalent pulse gun, 150 hp, 60 s | Flank cover during `use`/`hold` stages | Arc stun, Sapper limpets |
| **Lamplighter** sensor spike (Selumar) | Marks enemies through walls in 15 m for 20 s | Ambushes, Sapper mines (shows them) | Being shot, 50 hp |
| **"Doorknocker"** breaching charge | Opens a sealed DOOR tile; stuns enemies behind it 1.5 s | Boarding missions | 3 s plant |

### 1.5 Personal protection

- **SF-3 Survey Skinfield (UEN).** A skin-tight field projected from a shoulder emitter fed by a shard sliver. It holds 100 points. Recharge starts after 3 s without taking damage and refills in about 2.5 s. It hums faintly; when it fails the visor flashes white and the hum cuts out. It is weak against lances and arc, and slows kinetics without stopping them.
- **Survey hardshell (UEN).** Ceramic plates over a pressure suit, rated for vacuum for 40 minutes. It gives the player's 100 hp no armor value, because the UEN trades armor for mobility and shields.
- **Tithe-plate (Vharek).** Forged iron plate fitted at adolescence and replaced as the wearer grows; the scars it leaves are a mark of status. Brutes wear double plate (armor 2). Troopers wear light plate with no game armor.
- **Warden harness (Vharek).** The only Vharek skinfield, powered by a shard splinter in the helm. Removing the helm ends the rank (lore), and in game the shield stops regenerating. Warden shields flicker red-amber.

---

### 1.6 Machines vs people (robot rules)
UEN **Atlas combat frames** (engine kind `frame`; e.g. HOB, serial H0-B) and Vharek drones, Mites and Siege Striders are robots; everyone else (UEN personnel, Vharek troopers, Wardens, Black Helms) is a living person. Robots: no headshot bonus, heavy plate and no regenerating shield, ignore smoke and vacuum, never flinch, are stunned and take extra damage from arc/EMP weapons (Cutter, Tinder). Atlas frames repair themselves slowly out of combat and burst when destroyed. People: headshots, flinch, blinded by smoke, need air, shields regenerate. The Earth Charter forbids a frame to give an order to a person or to decide to kill outside a shipmind's watch. Frames are built at the Copernicus Yards on Luna; they never fight alone.

## 2. Vharek ground forces (enemy units)

Vharek infantry fight in *tithes*: a squad of 6–10, led by a Warden or a senior trooper. A boarding tithe is built around one Breacher, one Bulwark, a Sapper and troopers, with drones sent ahead.

| Unit | HP / Shield / Armor | Weapon | Behavior | Tell | Counter |
|---|---|---|---|---|---|
| **Trooper** (*kethri*) | 85 / – / 0 | Rifle (lore: Rivet driver) | `hunt`: advance, take cover, flank | Shouted callouts in Vharek | Anything; headshots |
| **Heavy / Brute** (*dhurak*) | 330 / – / 2 | Grinder-class scatter | `hunt`, slow and relentless | Heavy footfalls, plate clank | Lance, coil, launcher, frag; keep distance |
| **Warden** | 260 / 120 / 2 | Lance + rifle | `hunt`, high accuracy (×1.25), commands the tithe | Red-amber shield shimmer, lance charge chord | Arc projector, lance, Tinder grenade, Murk vs its lance |
| **Drone** (*skev*) | 45, machine | Stinger | `hunt`, flying | Rotor buzz | Arc, carbine, Tinder |
| **Spotter** *(new)* | 80 / – / 0 | Spike-thrower (45, 200 m, 0.9 s telegraph) | `snipe`: holds 30–45 m on the longest sightline, relocates after 2 shots | **Red ranging laser** sweeps on to the target before every shot | Murk smoke, Longwatch, flank, break line of sight during the telegraph |
| **Bulwark** *(new)* | 200 / – / 3 + slab 400 | Rivet driver | `escort`: walks in front of 1–3 allies, faces the player, slab blocks shots from the front 90° | Grinding iron slab, sparks when hit | Flank, frag over the top, Tinder (slab down 4 s), coil pierces the slab |
| **Breacher** *(new)* | 140 / – / 3 | Grinder scatter + hook-axe | `rush`: first through any door, charges in a straight line, melees at 2 m | War-cry, then sprint footsteps | Scattergun, Hadrin, sidestep (it cannot turn mid-charge) |
| **Sapper** *(new)* | 70 / – / 0 | Rivet driver + 3 limpets | `sapper`: mines chokepoints and objectives, retreats when engaged, re-mines | Magnetic *clank* when placing; limpets blink red every 1 s | Shoot limpets (10 hp), Tinder detonates them, Lamplighter reveals them, kill Sappers first |
| **Mite** *(new)* | 20, machine | Shaped charge (60, 3 m) | `kamikaze`: packs of 4–6 from vents, beeline, 0.5 s chirp before detonating | High chirp swarm | Arc projector (chains), carbine, close a door |
| **Siege Strider** *(new)* | 900 / – / 6, machine | Chain-driver (22 splash) + Ravager mortar | `siege`: plods toward the objective and stops to fire, turns slowly | 1 s spin-up whine, ground-shake footfalls | Coil (ignores armor), launcher, Tinder stun, **rear reactor vent ×2 and ignores armor** |
| **Archon Sool** | 3000 / 300 / 4 | Ravager + rifle | `boss` | — | See STORY.md |

**Behavior specs for the programmers** (extends the existing bot AI in `fps.js`):
- **`snipe`**: pick the reachable cell with the longest line of sight to the player inside 30–45 m. While charging, draw a red line from the muzzle to the aim point; it tracks the target with 0.25 s lag. After 2 shots, BFS to a new snipe cell. If the player is closer than 12 m, switch to `hunt`.
- **`escort`**: path to a point 2 m ahead of the nearest ally, toward the player. Always face the player. Hits whose direction is within ±45° of facing hit the slab. While `slab > 0`, allies directly behind it are treated as covered.
- **`rush`**: on spotting, lock the heading and sprint at speed ×1.6 for up to 3 s, with no turning after the first 0.3 s. Hitting a wall stuns it for 1 s; that stun is the reward for sidestepping. Melee at ≤2.2 m.
- **`sapper`**: walk to the nearest objective or door cell, place a limpet (arms in 1.5 s, trips at 3 m), then flee from the player to cover. Maximum of 3 live limpets.
- **`kamikaze`**: fly straight at the player, ignore cover. Detonate on contact, or 0.5 s after reaching 0 hp, so killing one next to you still hurts.
- **`siege`**: move toward the objective (console or core), stop when the player is in line of sight, fire. The vent hitbox is a sphere at the back of the model.

---

## 3. Starship weapons and systems

### 3.1 Systems list

| System | Fielded by | How it works | Beats | Loses to |
|---|---|---|---|---|
| **Pulse cannon** | Both | A magnetically confined plasma slug, 250 m/s in game units, flak-like rate | Frigates, strike craft, boarding pods | Armor (flat reduction makes it nearly harmless to battleships) |
| **Lance battery** (light / standard / heavy) | Both; UEN lances are better tuned | A shard-cradle beam, hitscan, charge-limited | Shield envelopes (×1.4) | Armor (×0.8 hull), small evasive ships (×0.85 hit chance) |
| **Plasma torpedo** | Both; Vharek doctrine is built around it | A homing magnetic bottle, 60 m/s | Hull (×1.8) | PD (50% kill per shot), jamming, live shields (×0.5) |
| **Point defense** | Both | Short pulse turrets with predictive fire control | Torpedoes, missiles, craft, mines | Saturation: one target per shot |
| **Shield projector** | Mender / Anvil | Tunes an ally's envelope to its own pylon | Attrition | Focus fire, Blackout |
| **Spinal coil driver** *(new)* | Vigil / Cleaver | Keel-length coil gun throwing a 40-tonne slug at 320 m/s game speed; ±5° arc, so the ship aims, not the gun | Armor (75% penetration), big slow targets at 480 range | Anything small that sidesteps, flanking attacks |
| **Guided missile rack** *(new)* | Quiver / Sleet | Six-cell salvo of small seekers, 440 range | Low-PD ships, ships trying to escape | PD (60% kill), flak, jammers |
| **Flak battery** *(new)* | Chorus, Vigil | Proximity-burst canister rounds that hit everything small in 22 m | Swarms, missile salvos, minefields | Ships themselves (×0.25) |
| **Proximity mine** *(new)* | Quiver ability | A stationary cluster charge, 25 m trigger, arms in 2 s, lasts 60 s | Pursuers, slow heavies | PD/flak sweeping, being seen (visible within 120) |
| **Jammer array** *(new)* | Chorus / Shroud | A 300-radius noise bubble: guided weapons lose lock at 35%/s, gun accuracy −15% | Torpedoes, missiles | Beams and rails (unaffected); the emitter ship is fragile |
| **Boarding pod** *(new)* | Threshold / Grapple; Vharek signature | A pod bounces off any envelope above 15%. Otherwise it latches, deals 40 hull over 8 s and knocks a weapon offline for 10 s | Crippled ships, tenders | Shields, PD, pulse |
| **Strike craft** | Haven / Hive | See 3.2 | Anything beyond gun range | PD, flak, interceptors |

### 3.2 Strike craft

| Type | UEN | Dominion | HP | Role |
|---|---|---|---|---|
| Interceptor | **Kite**: one pilot, pulse twin, shard-less battery drive, 40 s endurance | **Gnat** drone: no crew, built by the thousand at the Foundry | 14 | Kill craft, missiles and pods; harass |
| Torpedo bomber | **Harrow**: two crew, one light torpedo | **Wasp** drone torpedo | 24 | One shot against a capital ship, then 12 s to rearm |
| Boarding craft | **Threshold cutter**: 8 marines | **Tithe-pod**: 10 boarders, armored iron cone | 30 | Same rules as boarding pods |

**Why the Dominion builds drones.** Gnats need no shard and no pilot, and the Foundry builds them faster than the UEN can train Kite pilots. **Why the UEN does not.** The Earth Charter forbids autonomous killing machines outside a shipmind's direct supervision, so UEN craft are crewed.

### 3.3 The full rock-paper-scissors

```
lances ──strip──▶ shields ──soak──▶ pulse / missiles
armor  ──blunts─▶ pulse
rails/torps ──crack──▶ armor
PD/flak ──eat──▶ torps / missiles / craft / mines / pods
jammers ──break─▶ torps / missiles      (but not lances or rails)
small fast hulls ──dodge──▶ rails / heavy lances
pulse + flak ──kill──▶ small fast hulls and craft
boarding ──captures──▶ anything crippled and unshielded
live shields ──bounce──▶ boarding
```

---

## 4. Ship classes

### 4.0 Naming and registry
- **UEN.** Every hull is a *UES* (United Earth Ship). Type is shown by class name only, a habit kept from survey days. Class names are virtues or navigation terms. Builders:
  - **Copernicus Yards** (Luna): capital hulls and Atlas frames.
  - **Halden Yards** at Tessa: hull and ceramic.
  - **Torvan Pylonworks**: shard pylons.
  - **Selumar Optics Collective**: lances and sensors.
- **Dominion.** The class names the UEN uses (Talon, Fang, Reaver…) are **UEN reporting names**, not Vharek ones. Vharek ships carry the name of a debt, a grievance or a dead city, and their class is the foundry pattern that cut the hull. Vharek names are given in *italics*.
- In game, both factions use the same role ids and the same stats. The Dominion tilt in `fleet.js` (hull ×1.05, shield ×0.85, torpedo ×1.08) expresses the doctrine; adding +1 armor would complete it.

Game stats are in `SHIP_CLASSES`. The classes below are listed smallest to largest.

### 4.1 UEN Survey Command

#### Wayfinder-class Scout (FR, cost 2)
- **Size and crew.** 74 m, 2,100 t, 28 crew.
- **Role and doctrine.** Forward survey and picket. It flies ahead of the fleet and finds the enemy first, then breaks off. Best sensor range per credit.
- **Armament.** 2× bow pulse cannons (port and starboard chins), 1× dorsal PD.
- **Defenses.** Shield-heavy (140/220), no armor. *Emergency Burn* overdrives the drive pylon to 220%.
- **Strengths and weaknesses.** Dodges spinal drivers and heavy lances. Flak and pulse fire tear it apart, and it cannot stand in a line.
- **Visual.** A slender white ceramic dart with a single teal pylon ring two-thirds aft, swept sensor vanes like fins, and an amber running light on each vane tip. The engine glow is teal-white.
- **Notable.** *UES Long Reach* charted the Kessar Drift's inner lanes and was the first ship to report Vharek drives on the frontier.

#### Quiver-class Missile Frigate (MF, cost 4) *(new)*
- **Size and crew.** 96 m, 4,800 t, 46 crew.
- **Role and doctrine.** Stand-off fire support. It sits at 400 and ripples six-cell salvos guided by the fleet datalink. Designed after Tessa Station showed the UEN had nothing to reach a Vharek line that would not close.
- **Armament.**
  - 2× twelve-cell vertical missile racks, each firing a six-missile salvo.
  - 1× chin pulse cannon.
  - 1× PD.
- **Defenses.** 220 shield, no armor. *Mine Curtain* drops six mines astern while withdrawing.
- **Strengths and weaknesses.** Outranges everything; kites heavies. Destroyer PD, flak and Shroud jammers gut its salvos. It dies if anything catches it.
- **Visual.** A boxy white hull with two flat-topped launcher blocks (hatch grids, teal edge lights), short stubby pylons, and visible blast scorching around the hatches. Missile trails are white with teal heads.
- **Notable.** *UES Patient Answer*, the first of class, was commissioned in 18 months, the fastest build in Halden Yards' history.

#### Sentinel-class Escort (DD, cost 4)
- **Size and crew.** 140 m, 9,000 t, 96 crew.
- **Role and doctrine.** The fleet's shield against torpedoes. It stations between the heavies and the threat axis, and its twin PD mounts are why Vharek torpedo doctrine costs what it does.
- **Armament.**
  - 2× bow pulse turrets.
  - 1× spinal light lance.
  - 1× torpedo tube.
  - 2× PD.
- **Defenses.** 260 shield, armor 1. *Torpedo Salvo* fires four torpedoes at once.
- **Strengths and weaknesses.** It is cheap PD with real teeth, but it is outgunned by anything cruiser-sized.
- **Visual.** A wedge with two side sponsons carrying the pulse turrets, PD domes like white blisters on each flank, a teal pylon spine along the keel, and a red-and-white survey stripe on the bow.
- **Notable.** *UES Ardent* took eleven torpedoes meant for the *Meridian* at Tessa and was towed home.

#### Chorus-class Command Ship (EW, cost 6) *(new)*
- **Size and crew.** 180 m, 12,000 t, 160 crew, about half of them analysts.
- **Role and doctrine.** Eyes, ears and voice. It carries the longest sensors in the fleet (820), a jammer array that breaks guided-weapon locks within 300, and the flag datalink. The UEN fights as a network, and the Chorus is the network.
- **Armament.**
  - 2× pulse cannons.
  - 1× flak battery.
  - 2× PD.
  - The jammer array.
- **Defenses.** 400 shield, armor 1. *Blackout* drowns enemy sensors in a 380 radius: their sensors drop to 150 and their missiles go stupid for 7 s.
- **Strengths and weaknesses.** It makes torpedo and missile doctrine fail. It cannot hurt anything itself, and Vharek captains are taught to kill it first: "silence the choir."
- **Visual.** A long white spine bristling with antenna lattices and three large teal dish arrays that rotate slowly, a dorsal "crown" of emitter fins that glows faintly when jamming, and a lit observation gallery band near the bow.
- **Notable.** *UES Many Voices* is the flagship of the Frontier Squadron.

#### Mender-class Support Tender (SP, cost 5)
- **Size and crew.** 160 m, 11,000 t, 130 crew.
- **Role and doctrine.** Shield projector, repair drones, spare pylons and medical bays. UEN fleets rotate battered ships behind a Mender to rebuild their envelopes.
- **Armament.** 1× shield projector, 1× pulse cannon, 2× PD.
- **Defenses.** 420 shield, armor 1. *Repair Drones*.
- **Strengths and weaknesses.** Wins long fights. Missiles and boarding pods hunt it.
- **Visual.** A rounded white hull with a large forward ring-projector (teal, pulsing), green-lit drone bay doors along both flanks, and the UEN open-hand emblem painted in green as its medical mark.
- **Notable.** *UES Second Chance* has a crew who claim they never lost a ship under her projector.

#### Threshold-class Assault Transport (AS, cost 6) *(new)*
- **Size and crew.** 170 m, 16,000 t, 70 crew plus 240 marines.
- **Role and doctrine.** The UEN built its first boarding ship reluctantly, after the Iron Tithe proved boarding was how the Vharek won. It closes armored, launches cutters at crippled ships, and takes rather than destroys. Doctrine stresses capture for the shards aboard and for prisoners.
- **Armament.**
  - 4× forward pulse cannons.
  - 2× boarding cutter launchers.
  - 2× PD.
- **Defenses.** The heaviest UEN armor (4) over a modest 260 shield: it is built to be shot on approach. *Grapple & Board* latches a shieldless, crippled ship and captures it in 8 s.
- **Strengths and weaknesses.** Captures cruisers. It is useless against healthy shields, and lances and torpedoes kill it as it closes.
- **Visual.** A broad, squat hull with ablative grey ceramic plating, rare on a UEN ship. Six cutter bays line the ventral surface behind orange hazard doors, with a heavy forward grapple boom and only two teal pylons.
- **Notable.** *UES Open Door*, a name the marines find funnier than the Admiralty does.

#### Horizon-class Cruiser (CR, cost 7)
- **Size and crew.** 340 m, 48,000 t, about 410 crew (UES *Meridian*: 412).
- **Role and doctrine.** The backbone. Built as a long-range survey cruiser with more laboratories than guns, and armed as an afterthought that turned out to matter. Forward lances strip shields, torpedoes finish the hull.
- **Armament.**
  - 2× forward lance batteries.
  - Port and starboard pulse cannons.
  - 2× bow torpedo tubes.
  - 1× PD.
- **Defenses.** 480 shield, armor 2. *Shield Overcharge*.
- **Strengths and weaknesses.** Good at everything, best at nothing.
- **Visual.** A long white ceramic hull with a forward "hammerhead" sensor array, two teal pylon nacelle-rings set on short pylons amidships, a lit lab-deck window band, and a blue-grey hull-number stripe.
- **Notable.** *UES Meridian*, eleven years in service, Captain Ilse Marrow.

#### Vigil-class Battlecruiser (BC, cost 10) *(new)*
- **Size and crew.** 520 m, 140,000 t, 780 crew.
- **Role and doctrine.** Built around a Torvan spinal coil driver running the length of the keel, with a cruiser's speed and lances on top. It breaks Vharek armor at 480, outside every Vharek gun, then closes to finish with lances.
- **Armament.**
  - 1× spinal coil driver (fixed, ±5°).
  - 2× forward lances.
  - 2× broadside pulse cannons.
  - 1× torpedo tube.
  - 1× flak battery.
  - 1× PD.
- **Defenses.** 620 shield, armor 3. *Full Charge* fires one driver shot at ×2.5 that passes through every ship in line.
- **Strengths and weaknesses.** It kills dreadnoughts from beyond their reach. Frigates and raiders dodge the driver, and it must point at what it kills.
- **Visual.** A long, narrow white hull with the driver's muzzle as a dark ring in the bow, flanked by coil-segment bands that glow in sequence bow to stern when charging. Two large teal pylons are set far aft, and the hull is fluted like a lance-head.
- **Notable.** *UES Unflinching*. Torvan crews call the class "the Long Nail."

#### Haven-class Carrier (CV, cost 10)
- **Size and crew.** 460 m, 120,000 t, 1,100 crew and 36 Kite/Harrow craft (6 active per sortie in game).
- **Role and doctrine.** Strike at 420+, beyond every gun. Haven pilots are volunteers. The Earth Charter insists that a person, not a machine, decides to fire.
- **Armament.** 2× pulse cannons, 3× PD, hangar of 6.
- **Defenses.** 500 shield, armor 2. *Scramble Wing*.
- **Strengths and weaknesses.** It reaches everything. It cannot defend itself without escorts.
- **Visual.** A flat white flight deck with two parallel launch tunnels lit teal inside, an island superstructure on the starboard edge, and pylons slung beneath.
- **Notable.** *UES Lantern of Selumar*.

#### Bastion-class Battleship (BB, cost 12)
- **Size and crew.** 720 m, 380,000 t, 2,300 crew.
- **Role and doctrine.** Line of battle. Built only after the Vharek were first sighted. The Assembly argued for nine years about whether the UEN should own something like it.
- **Armament.**
  - 2× heavy bow lances.
  - 4× broadside lances.
  - Bow and stern pulse cannons.
  - 2× torpedo tubes.
  - 2× PD.
- **Defenses.** 900 shield, armor 4. *Alpha Strike*.
- **Strengths and weaknesses.** Wins any straight fight. It loses to being outranged by a Vigil or by missiles, to being mined, or to being boarded once crippled.
- **Visual.** Massive, stepped white ceramic terraces. Six teal pylon towers stand like a crown, broadside lance blisters glow along each flank, a gold-white bridge band runs at the top tier, and four huge drive bells sit at the stern.
- **Notable.** *UES Charter of Tessa*, the first of class, has never fired her heavy lances in anger. *UES Steadfast* has fired them in almost nothing else.

### 4.2 Vharek Dominion fleet

Vharek hulls are iron, layered and riveted. They are rust-red and gunmetal, lit by **orange-red** running lights and sodium-yellow work lamps. Their drives are dirty and orange. Every hull carries **tithe-marks**: welded plates recording the shards the ship has taken.

#### Talon-class Raider (FR, cost 2) — *Vharek pattern: "Kesh-skiff"*
- **Size and crew.** 60 m, 3,000 t, 22 crew.
- **Role.** Shard-raiding. It hits survey ships and runs.
- **Armament.** 2× pulse cannons, 1× PD.
- **Visual.** A hooked iron blade with a forward claw prow, exposed reactor fins glowing orange, and tithe-plates hammered along the spine.
- **Notable.** *Debt of Varkhul*, which has made forty raids and has been rebuilt from three different wrecks.

#### Sleet-class Rocket Frigate (MF, cost 4) *(new)* — *"Rain-of-Iron"*
- **Size and crew.** 90 m, 6,000 t, 40 crew.
- **Role.** The Vharek copy of the Quiver, cruder: unguided-boost rockets with simple terminal seekers, fired in sheets. Same stats; the Vharek accept the losses to UEN PD.
- **Visual.** A barrel-shaped iron hull ringed with open rocket tubes, scorched black, and an exposed ammunition hoist.
- **Notable.** *Ten Thousand Teeth*.

#### Fang-class Destroyer (DD, cost 4) — *"Bite-hull"*
- **Size and crew.** 150 m, 14,000 t, 120 crew.
- **Role.** A torpedo boat that is also an escort. It runs in under the UEN line and salvos.
- **Visual.** A twin-hulled iron fork (the "fang") with torpedo tubes between the tines, orange tube-mouth glow, and two crude flak-style PD turrets.
- **Notable.** *Cinder Oath*.

#### Shroud-class Jammer (EW, cost 6) *(new)* — *"Veil-mother"*
- **Size and crew.** 170 m, 15,000 t, 150 crew.
- **Role.** Noise ship. The Vharek lack UEN sensor quality, so they blind the enemy instead. It parks in the fleet center and blankets the battle. *Blackout* is the Vharek opening move before a torpedo run.
- **Visual.** A bulbous iron hull covered in crude dish clusters and trailing antenna cables that drift like tendrils, with a flickering orange emitter cage at the stern.
- **Notable.** *Silence for the Dead*.

#### Anvil-class Forge-Tender (SP, cost 5) — *"Hammer-mother"*
- **Size and crew.** 200 m, 30,000 t, 300 crew, mostly welders.
- **Role.** It welds armor back on mid-battle and carries a crude shield projector. The Vharek repair rather than replace.
- **Visual.** A boxy iron hull with two huge crane arms, a glowing forge-pit amidships, and constant spark showers.
- **Notable.** *Patience of Iron*.

#### Grapple-class Boarding Ship (AS, cost 6) *(new)* — *"Tithe-ship"*
- **Size and crew.** 190 m, 26,000 t, 60 crew plus 400 boarders.
- **Role.** **The signature Vharek warship.** The Dominion wants shards, and shards are inside ships. Grapples ride behind a torpedo run, launch Tithe-pods at anything whose envelope has dropped, and grapple crippled cruisers to tow home. A captured UEN hull becomes a Dominion ship within a year.
- **Visual.** A thick iron wedge with four huge clamp-arms folded forward like a beetle's mandibles and pod racks along the flanks (cone-shaped, rust-red). The bow is heavily armored and dented from rams.
- **Notable.** *Penance*, a Grapple converted into a brig-ship (campaign mission 8).

#### Reaver-class Cruiser (CR, cost 7) — *"War-hall"*
- **Size and crew.** 360 m, 90,000 t, 600 crew.
- **Role.** The Dominion line. It is twice the tonnage of a Horizon for the same role, because most of the extra is armor.
- **Visual.** A long iron hull with stacked armor plates like scales, a forward lance cradle (stolen shards, visibly mismatched glow colours), and broadside turret rows.
- **Notable.** Several Reavers are rebuilt UEN Horizons. UEN crews call them "turncoats."

#### Cleaver-class Ram-Cruiser (BC, cost 10) *(new)* — *"Oath-blade"*
- **Size and crew.** 540 m, 260,000 t, 900 crew.
- **Role.** The Vharek answer to the Vigil: a mass driver ("spike driver") down the keel, firing salvaged iron slugs, behind a reinforced ram prow. Same game stats; in the fiction the *Full Charge* ability is the spike fired at point-blank before a ram.
- **Visual.** A long iron axe-head bow with a massive dark slug-port, hull plates stacked toward the bow, and driver coils showing as exposed red-hot rings along the spine.
- **Notable.** Reportedly Warden Kessa Vrax's preferred class. Defer to STORY.md for her flagship.

#### Hive-class Drone-Carrier (CV, cost 10) — *"Swarm-mother"*
- **Size and crew.** 480 m, 200,000 t, 400 crew and 300+ Gnat/Wasp drones (6 active per sortie in game).
- **Role.** Saturation. Drones need no pilots, so Hives fly fat.
- **Visual.** A swollen, ribbed iron hull honeycombed with launch cells that glow orange as drones cycle, like a lit wasp nest.
- **Notable.** *Mother of Teeth*, launched from the Orrin Foundry.

#### Maul-class Dreadnought (BB, cost 12) — *"Iron-throne"*
- **Size and crew.** 900 m to 1.6 km (no two are alike), up to 4,000 crew.
- **Role.** Fleet anchor. Thick enough to absorb a UEN battle line's lances and keep coming.
- **Visual.** A slab-sided fortress with tiered armor ramparts, broadside lance ports, a forward heavy cradle, and banks of orange-lit torpedo doors. Rust streaks and old battle scars are left unrepaired on purpose, as a record.
- **Notable.** **Varkhul's Maw** (8 km) is not a Maul: it is a unique hull built around the spine of an evacuation ark from Varkhul. UEN intelligence files it "Maul-type" for lack of a better box.

---

## 5. Doctrine

### 5.1 UEN: "First the open hand"
- **Hail, then shield, then lance.** Rules of engagement require a hail. Ships open fights with shields at full and lances charged.
- **The network.** A Chorus links every sensor. Wayfinders spot, Quivers and lances fire on shared tracks. A UEN fleet is a single organism; kill the Chorus and it becomes a set of good ships.
- **Envelope management.** Ships rotate out of the line when shields fall below 40% and rebuild behind the Mender. Captains are graded on **ships brought home**, not kills.
- **Range is safety.** Vigils, Quivers and Havens strike from 400+. Bastions hold the line at 270 so the Vharek cannot reach the soft ships.
- **Weakness.** UEN ships are expensive, shard-dependent and few. The fleet cannot trade losses with the Dominion, and a long fight favours the iron.

### 5.2 Dominion: "Iron pays the tithe"
- **Close the distance.** The Vharek lose at range. Everything is built to survive the approach: armor, Shroud blackout, drone screens.
- **Saturate, then board.** A torpedo and rocket mass overwhelms UEN PD. When envelopes drop, Grapples launch pods. A ship destroyed is a shard lost; a ship boarded is a shard taken.
- **Attrition.** Drones and raiders are cheap, and losses are expected and mourned in ritual. The Dominion accepts three iron hulls for one UEN ship.
- **Wardens command from the front.** This gives fast, brave decisions, and it means decapitation works: kill the Warden and a tithe hesitates for about 10 s (game: Warden death → nearby troopers' accuracy ×0.7 for 10 s).
- **Weakness.** Poor sensors, few shards, predictable intent. A Vharek fleet always wants your shards, so it always comes to you.

---

## 6. How a real engagement unfolds

### 6.1 Boarding action (FPS scale): Deck 4, UES *Meridian*
1. **Minute 0.** Hull alarms. A Tithe-pod hits the outer plating, its clamp-teeth bite, and a cutting ring glows orange through the bulkhead. Security has about 40 s.
2. **Setup.** Sgt. Torv's team sets a Picket barrier across the corridor and a Watchdog sentry covering the junction. Breakers come out, and so does a Hadrin for the long corridor.
3. **The breach.** The ring falls inward. First out are drones and a pack of Mites; the arc projector earns its weight in the first 5 seconds. A Breacher follows, charging the line. A sidestep makes it hit the wall, and two Breaker shots finish it.
4. **The push.** A Bulwark advances, slab first, with troopers stacked behind. A Tinder grenade drops the slab, and the Hadrin hoses the stack. Meanwhile a Sapper slips into a side passage and mines the route to Engineering. The Lamplighter spike shows the blinking limpets.
5. **The Warden.** A red-amber shimmer: the tithe's Warden has a lance. Murk smoke blinds it, the arc strips its shield, and the rifles finish the job. The surviving troopers lose their nerve for ten seconds, which is enough.
6. **After.** The pod is welded shut, the dead are counted, and somebody keeps the hook-axe.

### 6.2 Squadron skirmish: Kessar Drift
A Wayfinder and two Sentinels escort a survey Horizon. A Talon pair appears on the Wayfinder's sensors at 560; the Talons have not seen the Horizon yet.
1. The Horizon turns away and charges lances. The Sentinels move into the threat axis.
2. The Talons are bait. A Fang has run silent in the debris and opens with a four-torpedo salvo from 300. Sentinel PD kills two, the Horizon's PD one, and the fourth hits a lowered envelope. The Horizon's shields drop to 55%.
3. The Wayfinder *Emergency Burns* around the debris and paints the Fang. The Horizon's lances strip the Fang's thin envelope at 290 (×1.4), and its torpedoes break the iron (×1.8).
4. The Talons orbit and pepper the Sentinels with pulse fire. Pulse versus pulse is a coin flip until the Horizon swings a broadside pulse turret onto them.
5. The Vharek break off: one shard is not worth a destroyer. The UEN reports, with a shrug, "contact lost, no casualties."

### 6.3 Fleet battle: Tessa approaches
UEN line: Bastion, Vigil, two Horizons, three Sentinels, Chorus, Quiver ×2, Mender, Haven. Dominion: Maul, Cleaver, two Reavers, four Fangs, Shroud, Hive, two Grapples, Talon screen.

1. **Contact (800–500).** The Chorus sees first. Haven Kites go out against Gnats. The Quivers fire salvos at 440, the Shroud's jammer spoils a third of them, and Fang PD kills another third. The first Fangs lose shields anyway.
2. **The long nail (480).** The Vigil fires its driver at the Maul. 190 damage passes through the armor (75% pen) and the iron rings. The Cleaver answers in kind. The Vharek line accelerates; the UEN line stays at range.
3. **Blackout (380).** The Shroud fires Blackout. UEN sensors drop to 150, and the Quivers' missiles fly blind. Under that cover the Fangs and Hive Wasps launch everything: 20+ torpedoes against six PD mounts.
4. **The squeeze (300–250).** Bastion lances strip the Reavers' envelopes, but Fang torpedoes reach one Horizon. Its shields collapse and two Grapple pods latch on. The Mender projects shields onto it and the pod bounces; the second pod got through first.
5. **Decision.** The Vigil swings and uses *Full Charge* through the Shroud and a Reaver in line. Sensors return. The Bastion uses *Alpha Strike* on the Maul's stripped flank. The UEN loses the boarded Horizon (captured: the Vharek tow her away). The Dominion loses the Shroud, a Reaver, three Fangs and the Maul's forward cradle.
6. **The arithmetic.** The Vharek retreat with a prize and call it a victory. The UEN holds Tessa and calls it one too. Both are right, and both will build more.

---

## 7. Programmer notes
- **Infantry.** Every new weapon fits the existing `WEAPONS` shape plus optional fields (see the header of `arsenal-data.js`). New engine work:
  - Per-target multipliers `shieldMult` / `hullMult` / `machineMult` and the `ignoresArmor` flag.
  - `ENEMY_KINDS.armor`: a flat per-hit deduction on hp (not shield), minimum 25%, applied per pellet.
  - `pierce` and `chain`.
  - Murk smoke volumes that block AI line of sight and lance hitscan, but not coil.
  - The Bulwark slab hitbox, Sapper limpets, the `snipe`/`escort`/`rush`/`sapper`/`kamikaze`/`siege` behaviors.
  - A grenade slot and the `vharek` ammo pool.
- **Fleet.**
  - `armor` per class: in `damage()`, after the shield block, `hullDmg = max(hullDmg*.25, hullDmg - armor*(1-armorPen))`.
  - New weapon types `rail` (fast unguided projectile, not PD-targetable), `missile` (salvo of homing small torps, PD kill 60%), `flak` (area PD), `mine`, `ew` (aura), `boarding`.
  - New ability ids `mines`, `blackout`, `driver`, `board` in `useAbility` and the AI `think`.
  - The weapon `count` field must be expanded into `count` helper calls with spread offsets.
- **Balance basis.** Power ≈ √(EHP × DPS) / cost lands in 41–57 for combat hulls (frigate 57, destroyer 52, battleship 51, cruiser 44, missile frigate 44, assault 43, battlecruiser 41). Utility hulls sit lower on purpose: command 27, support 22, carrier 21 before fighters. Missile and EW classes are force multipliers, not duelists.

# humans stream — journal
Status: DONE (see "Requests" for two small changes owned by other streams)

## Done
- Asset: `assets/uen-human.glb` (1.5 MB), Quaternius "SWAT", CC0 1.0, via Poly Pizza; license + source + sha256 in `assets/LICENSE.md`. Licence verified on the Poly Pizza model page (Licence "CC0 1.0", creator Quaternius) and on quaternius.com pack pages ("License CC0"). Tried first: Quaternius' own Google-Drive downloads (Ultimate Animated Character Pack has glTF) — "Quota exceeded", so used the same author's file on Poly Pizza.
- The glb: 4 skinned meshes sharing one 62-bone rig, 4 flat colour materials (Swat, Swat_Black, Skin, Visor), no textures, 24 clips (Idle_Gun_Pointing, Idle_Gun_Shoot, Walk, Run_Shoot, Run_Back, HitRecieve, Death used). Faces +Z (engine -Z, so the rig is turned 180°). Bind pose is a T-pose. It has a helmet and visor but NO face.
- `src/fps-humans.js` `loadHumans(url?)`: GLTFLoader + `SkeletonUtils.clone` per actor, one AnimationMixer per actor, shared geometry/materials/clips/flash. Kinds: `officer` (also team-0 `trooper`), `torv` (wider 1.12x, lighter navy, three sleeve bars), `vip` (cream/grey civilian, bare head). Everything else, and any team != 0, returns null (procedural). (Revised after coordinator review.) The glTF helmet is faceless, so every kind hides it and gets a built head: skin sphere (5 tones by name hash), ears, eyes, brows, nose, mouth. officer = hair or peaked navy cap with gold band; torv = hair + beard, x/z 1.14, lighter navy, grey vest, 3 bars; trooper (team-0 marine) = navy helmet dome with gold stripe, face open, wider 1.04; vip = hair, glasses, cream/grey, UNARMED (no gun mesh, Idle_Neutral / Run / Walk; fps.js never makes the vip fire).
- Colours: navy `#14233f`, kit `#0a1322`, gold `#c9a227` (shared metal material): epaulets, sleeve rank bars, belt plate, helmet stripe, all bone-attached.
- Animation by state: dead -> Death (LoopOnce, clamped); respawn resets the mixer; flinch>.6 -> HitRecieve once; backing up -> Run_Back; speed>2.7 -> Run_Shoot; slower -> Walk; still -> Idle_Gun_Pointing or Idle_Gun_Shoot when firing; crouch = 18% vertical squash (no crouch clip). Crossfade .18 s.
- Gun: merged procedural carbine (~0.9 m, held one-handed in the pointing pose) in the right hand (bone `WristR`, barrel along bone +Y, roll found by eye), muzzle `flash` (3 additive planes, shared texture, layer 1) is a child of it. `upper`/`head` are empty groups at 1.1 m / 1.7 m (the engine no longer drives them for glTF actors).
- Scale: bounding box of the template -> 1.85 m * engine scale, feet on y=0.
- Bounding spheres of the skinned meshes are computed from the bind pose and enlarged 1.6x so culling never pops a limb.
- Fallback: fetch/parse failure or a missing clip -> one `[fps] WARN humans: ...` line and `null`; game runs with procedural figures (tested with a 404 url).
- Three gotchas learned: GLTFLoader strips dots from node names (`Shoulder.L` -> `ShoulderL`); to attach a mesh to a bone at a bind-pose position use `boneInverse * inverse(skinnedMesh.matrixWorld) * T(P)` (the file's node pose is not the bind pose, and the mesh node carries the x100 scale); multi-primitive meshes are Groups named after the mesh, children are the SkinnedMeshes.

## Verified
- `npm test` ok. `test/humans.html` (new scratch page; `?raw=1&anims=` raw clips, default = loadHumans lineup, `&state=idle|walk|run|fire|crouch|dead`, `&kinds=`, `&cam=x,y,z,tx,ty,tz`, `&yaw=`, `&url=` fallback test) screenshots read.
- In-game screenshots: `test/chrome.sh h1 "fps.html?shot&level=0&q=high"`, skirmish `fps.html?shot&map=deck&q=medium&idle` at 6 s and 14 s (allies running, navy/gold, feet on floor, differing poses).
- Autoplay `fps.html?levels=0&ts=60&q=low&god` -> `{"won":true}` `rootChildren 0`. Skirmish autoplay (deaths and respawns): see final report.

## Requests (not done: files owned by others)
1. fps-models.js (models stream): `actor()` returns early at `let m = humans && humans.actor(...); if (m) return m;`, so glTF humans get no floating name tag (`m.tag`) for named allies. Please run the tag step for them too, e.g. `let m = humans && humans.actor(kind, team, scale, name); if (!m) {...existing branches...}` and keep the final `if (team === 0 && name) { m.tag = tag(name); m.tag.position.y = 2.3 / scale; m.group.add(m.tag); }`.
2. dispose.js (not owned by anyone listed): `disposeTrees` does not call `skeleton.dispose()` for SkinnedMesh (frees the bone texture). Harmless at the moment because the whole GL context is lost at the end of a mission; one line `if (n.isSkinnedMesh) n.skeleton.dispose();` would make it exact.

## For CLAUDE.md
- New row: `src/fps-humans.js` — loads `assets/uen-human.glb` (Quaternius SWAT, CC0, licence in `assets/LICENSE.md`), returns glTF handles for officer/torv/vip (team 0); null for everything else and on any failure (`[fps] WARN humans:`). `test/humans.html` is its scratch page.
- Gotchas: see "Three gotchas" above. `assets/` is the only place for non-code files; keep each asset CC0 and listed in `assets/LICENSE.md`.
- Photorealistic people remain a future item: this model is low-poly, helmeted, faceless.

# story-campaign journal
Status: DONE (story/campaign.js + story/STORY.md rewritten per EARTH.md; npm test passes; barks <= 140 chars).

## Done
- Names/dates mapped everywhere (briefs, intros, barks, pads, debriefs, notes, header, `variants.take`); AS -> CE (year = AS + 1889); no Concord/Accord/CSV/Calder/Selu/Torvan left in either file.
- Places/themes per EARTH.md §4: M3 `Tessa Burns` (over Tessaly), M4 Charter Archive, M5 Kessar IV colony, M11 Geneva annex `earth`, M15 Quito Skyhook `skyhook` (Okoye loads the Charter Shard on a climber car and fires it up the cargo line's emergency rail, detonates 30 km up), M16 Luna Copernicus Yards `luna`. Layout descriptions reworded to fit; room semantics unchanged. Stage mechanics untouched (same counts/tags/kinds/timers).
- HOB added to `allies` of M3, M5, M9, M13, M14, M16, M19, M20 (+ 1-2 clipped telemetry barks each, added to `start` arrays only, so `each` indices are unchanged). M3: Ilyan dropped from the ally list to stay at max 3 (his barks remain as radio). M18 and M21 already had 4 allies before this stream (one is the group "UEN Marines"); left as is.
- 'Diadem marines' ally renamed 'UEN Marines'.
- Tessa's reactor shard is now just "Tessa's reactor shard" (a Charter allotment); the Charter Shard is the Skyhook's (M15).

## Names invented
- Dry Dock Nine (Copernicus Yards), Quai Wilson (used in M11, from scenes), "UEN Marines" ally group, Colonial Office staff, Skyhook Anchor Manual (pad).

## Notes / requests
- M15 has no Skyhook-specific radio speaker: station alarms use CPL. HADD (existing CAST). Optional: add CAST key `'SKYHOOK CONTROL'` to story/interludes.js if you want a dedicated voice.
- Varn's petition dated 2120 (matches codex "asked again after Kethra"), reply 2124.
- Ilum Terms signing is "forty days later, in Geneva" (matches ENDINGS.down).

## For CLAUDE.md
- `story/campaign.js` header now says it is merged by `src/fps-layouts.js`; HOB speaker const `HB`.

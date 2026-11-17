// World bible for Starfall Concord, assembled from story/ (STORY.md is the narrative source of truth). Menu Codex, fps.js campaign and fleet.js flavor read from here.
import { CODEX as STORY_CODEX } from '../story/codex.js';
import { CODEX_HARDWARE } from '../story/codex-hardware.js';
// Entries may carry `after` (0-based mission index): the menu hides them until that mission has been won.
export const CODEX = [...STORY_CODEX, ...CODEX_HARDWARE];

// The menu and FPS share the complete campaign outline with the narrative source.
import { ACTS as STORY_ACTS, CAMPAIGN as STORY } from '../story/campaign.js';
export const ACTS = STORY_ACTS;
export const MISSIONS = STORY.map(({ act, name, place, brief }) => ({ act, name, place, brief }));

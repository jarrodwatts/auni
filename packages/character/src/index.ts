/**
 * Auni's character engine: the real Auni, rigged and alive. `Character` is one Auni (springs,
 * moods, habits, reactions, gaze and the hold) that only knows time and events; `mountAuni`
 * draws one in the page on a shared clock; `poseToSvg` and `moodToSvg` draw a still one as a
 * string. The motion bible (MOTION.md) holds every number and the reason for it.
 */
export { Character, type CharacterOptions, type Rect, type Task } from "./character.ts";
export { MOODS, MOOD_WORDS, STATE_MOODS, type LegacyState, type Mood } from "./moods.ts";
export { type Reaction } from "./reactions.ts";
export { settledPose, type Pose } from "./pose.ts";
export { detailFor, type Detail } from "./lod.ts";
export { PALETTES, type PaletteName } from "./palette.ts";
export { moodToSvg, poseToSvg, svgParts } from "./svg.ts";
export { ManualClock, pageClock, type Clock } from "./clock.ts";
export { mountAuni, type MountOptions, type MountedAuni } from "./dom.ts";

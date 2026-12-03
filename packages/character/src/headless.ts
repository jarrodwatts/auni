/**
 * The engine for a renderer with no page, such as the terminal `auni` starts in: one Auni alive
 * (`Character`), its poses, and a pose drawn as pixels (`posePixels`). Nothing here reaches for
 * the DOM, so a Node program can type-check and run it; `index.ts` adds the page's renderer.
 */
export { Character } from "./character.ts";
export { type Mood } from "./moods.ts";
export { type Pose } from "./pose.ts";
export { posePixels, type Raster } from "./pixels.ts";

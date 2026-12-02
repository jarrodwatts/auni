import { createLucideIcon } from "lucide-react";

/**
 * Settings' own line marks, drawn on the same 24px grid and strokes as its lucide ones, for what
 * no stock glyph says without saying something else.
 */

/**
 * The owner's AI, Auni's brain: a plain chip, one pin a side round a small core. Never the
 * four-point sparkle every product draws for "AI", and never Auni (the mascot is Auni alone).
 *
 *     |
 *   +-+-+
 * --| o |--
 *   +-+-+
 *     |
 */
export const AiMark = createLucideIcon("auni-ai", [
  ["rect", { x: "5", y: "5", width: "14", height: "14", rx: "3.5", key: "body" }],
  ["rect", { x: "9.5", y: "9.5", width: "5", height: "5", rx: "1.25", key: "core" }],
  ["path", { d: "M12 2v3M12 19v3M2 12h3M19 12h3", key: "pins" }],
]);

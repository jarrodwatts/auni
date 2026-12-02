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

/**
 * Moving Auni to another computer: two screens, this one in front and the other behind it (an
 * arrow here would say what the row's chevron already does).
 */
export const TwoScreens = createLucideIcon("auni-two-screens", [
  [
    "path",
    {
      d: "M9 13.5H4.5A1.5 1.5 0 0 1 3 12V5.5A1.5 1.5 0 0 1 4.5 4h9A1.5 1.5 0 0 1 15 5.5V9",
      key: "behind",
    },
  ],
  ["rect", { x: "9", y: "9", width: "12", height: "8.5", rx: "1.5", key: "front" }],
  ["path", { d: "M15 17.5V20M12.5 20h5", key: "stand" }],
]);

import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The scale's own steps in tokens.css, so `cn` knows `text-caption` is a size (which a colour like
 * `text-ink` never overrides), `rounded-card` a corner and `shadow-popup` a shadow. tokens.test.ts
 * holds these to the tokens.
 */
export const SCALE = {
  text: [
    "micro",
    "fine",
    "caption",
    "code",
    "ui",
    "reading",
    "touch",
    "section",
    "heading",
    "title",
    "hero",
    "card-money",
    "total",
    "hero-money",
  ],
  radius: ["item", "compact", "control", "card", "sheet"],
  shadow: ["control", "popup", "tooltip", "toast", "dialog", "modal", "sheet", "composer", "knob"],
} as const;

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [...SCALE.text],
      radius: [...SCALE.radius],
      shadow: [...SCALE.shadow],
      "inset-shadow": ["highlight", "pressed"],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

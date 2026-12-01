import "./opening.css";

import { Auni } from "./auni";

/**
 * Auni's opening, where Auni opens: the wordmark's tittle hops off its i, the word waits dotless
 * for a beat, the dot lands back as a head on a body that was the i, which sits back, and "aun"
 * steps away, leaving Tittle idle, centred, where the boot shell's mascot stands. Owners learn
 * once that the mascot is the i of the name. Under reduced motion it is that last frame.
 *
 *   aunı●   ->   aunı  ●   ->   aun ●/   ->     ●/
 *   (rest)      (the hop)     (lands as       (sits back,
 *                              a head)         "aun" goes)
 *
 * `size` is the word's font size in px; Tittle ends at 8/7 of it (64px at 56), as on the sheet.
 * The box is Tittle's own, so the end is centred wherever the opening is; the word hangs off its
 * left, and the whole slides right by half the word as it opens (opening.css, set for Geist 600).
 */
export function Opening({ size = 56 }: { readonly size?: number }) {
  return (
    <span
      role="img"
      aria-label="Auni"
      className="auni-opening font-semibold tracking-[-0.045em] whitespace-nowrap text-ink"
      style={{ fontSize: size }}
    >
      <span aria-hidden className="auni-opening-word">
        aun
      </span>
      <span aria-hidden className="auni-opening-at">
        <span className="auni-opening-figure">
          <Auni size={64} className="size-full" />
        </span>
        <span className="auni-opening-dot" />
      </span>
      <span aria-hidden className="auni-opening-i">
        ı
      </span>
    </span>
  );
}

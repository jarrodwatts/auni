import { cn } from "@/lib/utils";

/**
 * Auni's wordmark: "auni" in Geist 600, tracked in, its i dotless and its tittle a ball of
 * Auni's cobalt, centred on the stem. `size` is its font size in px (a mark is drawn at its
 * size, off the type scale): 20 in the sidebar, 44 on a hero.
 */
export function Wordmark({
  size = 20,
  className,
}: {
  readonly size?: number;
  readonly className?: string;
}) {
  return (
    <span
      role="img"
      aria-label="Auni"
      className={cn(
        "inline-block leading-none font-semibold tracking-[-0.045em] whitespace-nowrap text-ink",
        className,
      )}
      style={{ fontSize: size }}
    >
      <span aria-hidden>
        aunı
        <span className="relative inline-block size-0 after:absolute after:bottom-[0.595em] after:left-[-0.18em] after:size-[0.18em] after:rounded-full after:bg-auni after:content-['']" />
      </span>
    </span>
  );
}

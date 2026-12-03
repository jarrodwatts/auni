import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-6 text-caption",
  md: "size-8 text-ui",
  lg: "size-10 text-body",
} as const;

/**
 * The owner, as their initial: an ink disc with the first letter of their name in paper (Auni is
 * the cobalt one), or, `quiet`, a well's disc (wash on the paper, raised white on a wash group)
 * with the letter in ink-2, as light as the line marks it stands among (Settings' list). Without
 * a name, "Y", for You. Decoration beside words that name them.
 */
export function OwnerInitial({
  name,
  size = "md",
  quiet = false,
  className,
}: {
  readonly name: string | null | undefined;
  readonly size?: keyof typeof SIZES;
  readonly quiet?: boolean;
  readonly className?: string;
}) {
  const initial = name?.trim().charAt(0).toLocaleUpperCase() || "Y";
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid flex-none place-items-center rounded-full font-medium select-none",
        quiet ? "bg-well text-ink-2" : "bg-ink text-paper",
        SIZES[size],
        className,
      )}
    >
      {initial}
    </span>
  );
}

import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-6 text-caption",
  md: "size-8 text-ui",
  lg: "size-10 text-body",
} as const;

/**
 * The owner, as their initial: an ink disc with the first letter of their name in paper (Auni is
 * the cobalt one). Without a name, "Y", for You. Decoration beside words that name them.
 */
export function OwnerInitial({
  name,
  size = "md",
  className,
}: {
  readonly name: string | null | undefined;
  readonly size?: keyof typeof SIZES;
  readonly className?: string;
}) {
  const initial = name?.trim().charAt(0).toLocaleUpperCase() || "Y";
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid flex-none place-items-center rounded-full bg-ink font-medium text-paper select-none",
        SIZES[size],
        className,
      )}
    >
      {initial}
    </span>
  );
}

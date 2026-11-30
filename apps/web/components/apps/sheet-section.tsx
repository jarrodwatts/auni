import type { ReactNode } from "react";

/**
 * A block of an app's sheet: a 12px label over what it holds, as T3's sheet parts are; the
 * sheet's body spaces the blocks 24px apart.
 */
export function Section({
  title,
  end,
  children,
}: {
  readonly title: ReactNode;
  /** Something at the label's end: the site a key comes from. */
  readonly end?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={typeof title === "string" ? title : undefined}
      className="flex flex-col gap-2.5"
    >
      <div className="flex min-h-5 items-center justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-caption font-medium text-muted-foreground [&_svg]:size-3.5">
          {title}
        </h3>
        {end}
      </div>
      {children}
    </section>
  );
}

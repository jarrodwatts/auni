"use client";

import { Globe } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { siteMark } from "@/lib/sources";
import { cn } from "@/lib/utils";

/** The sites a step of the work read, in what the step opens to: each its own mark and name. */
export function SiteMarks({ sites }: { readonly sites: readonly string[] }) {
  if (sites.length === 0) return null;
  return (
    <ul aria-label="Pages it read" className="flex min-w-0 flex-col gap-1">
      {sites.map((site) => (
        <li key={site} className="flex min-w-0 items-center gap-1.5 text-ink-soft">
          <SiteMark site={site} size={14} />
          <span className="truncate">{site}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A site's own mark in a circle, or a plain globe for a site core found none for. Drawn as core
 * sends it, not through the image optimizer, which would ask core without the owner's session.
 */
function SiteMark({ site, size }: { readonly site: string; readonly size: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const missing = failed === site;
  return (
    <span
      className={cn(
        "inline-flex flex-none items-center justify-center overflow-hidden rounded-full",
        missing ? "text-icon-muted" : "bg-plate",
      )}
      style={{ width: size, height: size }}
    >
      {missing ? (
        <Globe aria-hidden style={{ width: size, height: size }} />
      ) : (
        <Image
          alt=""
          className="size-full object-cover"
          height={size}
          onError={() => setFailed(site)}
          src={siteMark(site)}
          unoptimized
          width={size}
        />
      )}
    </span>
  );
}

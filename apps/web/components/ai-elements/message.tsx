"use client";

import "./message.css";

import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { memo, useMemo } from "react";
import { Streamdown } from "streamdown";

type MessageResponseProps = ComponentProps<typeof Streamdown>;

const streamdownPlugins = { cjk, code, math, mermaid };

/** Whether a link in Auni's words goes to a place in this app: a path under /app, on this origin. */
function inApp(link: string): boolean {
  return (
    link.startsWith("/app") && new URL(link, window.location.href).origin === window.location.origin
  );
}

/**
 * How a link in Auni's words opens. One that leaves the app is asked about first, in a box that
 * shows where it goes (Streamdown's own). A place in the app is simply gone to, on this page.
 */
function useLinks(): NonNullable<MessageResponseProps["linkSafety"]> {
  const router = useRouter();
  return useMemo(
    () => ({
      enabled: true,
      // Streamdown calls this before it asks, and opens a new tab on yes or its box on no. A
      // place in the app wants neither, so its answer never comes.
      onLinkCheck: (link) => {
        if (!inApp(link)) return false;
        router.push(link);
        return new Promise<boolean>(() => {});
      },
    }),
    [router],
  );
}

/**
 * Auni's words, as T3 Code's chat draws markdown (message.css). Words render as they arrive, with
 * no caret and no word-by-word fade: each new block (a paragraph, a list, a table) fades in once
 * as it first appears, while `isAnimating` says more is coming. Words already shown never fade
 * again.
 */
export const MessageResponse = memo(
  function MessageResponse({ className, isAnimating = false, ...props }: MessageResponseProps) {
    const links = useLinks();
    return (
      // Streamdown keeps its own root's attributes, so the words' look and their fade hang here.
      <div className="auni-chat-markdown" data-streaming={isAnimating || undefined}>
        <Streamdown
          className={className}
          isAnimating={isAnimating}
          linkSafety={links}
          plugins={streamdownPlugins}
          {...props}
        />
      </div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.children === nextProps.children && nextProps.isAnimating === prevProps.isAnimating,
);

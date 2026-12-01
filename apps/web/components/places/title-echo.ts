"use client";

import { useEffect, useState, type RefObject } from "react";

/** Words as compared for an echo: lower case, letters and digits only, one space between. */
function plain(words: string): string {
  return words
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Whether a chat's title only repeats the owner's first words in it: the title is those words,
 * or how they start ("I want to go long bitcoin" for "I want to go long bitcoin with a bit of
 * leverage."), however they're punctuated.
 */
export function titleEchoes(title: string, firstWords: string): boolean {
  const said = plain(title);
  return said.length > 0 && plain(firstWords).startsWith(said);
}

/**
 * Whether the bar should hold its title back: while the owner's first words, which the title
 * only repeats, are whole on screen in the chat inside `chat`. Once they scroll away, the title comes
 * back, so the bar always says which chat this is when the chat itself doesn't.
 */
export function useTitleEchoed(chat: RefObject<HTMLElement | null>, title: string | null): boolean {
  const [echoed, setEchoed] = useState(false);
  useEffect(() => {
    const root = chat.current;
    if (!root || !title) return undefined;
    let watched: Element | null = null;
    // Whole in sight: a sliver left under the bar's edge no longer says which chat this is.
    const sight = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry) setEchoed(entry.intersectionRatio > 0.98);
      },
      { threshold: [0, 0.99, 1] },
    );
    // The first words land as the history does: find them again as the chat's turns change.
    const find = () => {
      const first = root.querySelector('[data-owner-turn] [data-slot="bubble-content"]');
      const echo = first && titleEchoes(title, first.textContent ?? "") ? first : null;
      if (echo === watched) return;
      if (watched) sight.unobserve(watched);
      watched = echo;
      if (echo) sight.observe(echo);
      else setEchoed(false);
    };
    find();
    const turns = new MutationObserver(find);
    turns.observe(root, { childList: true, subtree: true });
    return () => {
      turns.disconnect();
      sight.disconnect();
    };
  }, [chat, title]);
  return echoed;
}

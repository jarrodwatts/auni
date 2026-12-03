"use client";

import { moodToSvg } from "@auni/character";
import { useEffect } from "react";

import { tabMood } from "./direction";
import { useWaitingCount } from "./director";

/**
 * The browser tab's Auni: the favicon is Auni's own pose, drawn by the engine's static renderer
 * at a tab's 16px detail, as the director has it for the tab: waiting on the owner while any
 * card waits, else here (idle). Every icon link the page has (app/favicon.ico, app/icon.png)
 * shows it while the app is open, and is given back as the app goes; app/favicon.ico is the
 * same idle Auni, for the first paint. It changes only with the mood, never every frame.
 */
export function LiveFavicon() {
  const mood = tabMood(useWaitingCount());
  useEffect(() => {
    const href = `data:image/svg+xml,${encodeURIComponent(moodToSvg(mood, { size: 16, id: "tab" }))}`;
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')];
    const was = links.map((link) => ({ link, href: link.href, type: link.type }));
    for (const link of links) {
      link.type = "image/svg+xml";
      link.href = href;
    }
    return () => {
      for (const { link, href: given, type } of was) {
        link.href = given;
        link.type = type;
      }
    };
  }, [mood]);
  return null;
}

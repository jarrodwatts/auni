import type { DoctorFindingWire } from "@auni/shared";

import { chatHref } from "@/lib/app-links";

/** Each part Auni checks, by the name the owner knows it by. */
const PARTS: Readonly<Record<string, string>> = {
  version: "Auni",
  database: "Auni's records",
  runner: "Auni's work",
  service: "Keeping Auni running",
  rpc: "Networks",
  brain: "Your AI",
  wallet: "Your wallet",
  apps: "Apps",
  web: "This web app",
  "always-on": "Reaching Auni",
};

export function partName(check: string): string {
  return PARTS[check] ?? check;
}

/** How Auni stands, in a line, and what of it needs the owner, first. */
export function healthOf(findings: readonly DoctorFindingWire[]): {
  readonly headline: string;
  readonly needs: readonly DoctorFindingWire[];
} {
  const needs = findings.filter(({ status }) => status === "fix");
  return {
    headline:
      needs.length === 0
        ? "Everything's working"
        : needs.length === 1
          ? "1 thing to check"
          : `${needs.length} things to check`,
    needs,
  };
}

/**
 * What needs the owner, in a few words, as the Settings list's Health row says it: the moves
 * held in chats in Health's own words ("1 move to check", which its pane leads with), else how
 * many things there are to check; nothing when nothing needs them.
 */
export function needsSaid(needs: readonly DoctorFindingWire[]): string | null {
  const [one] = needs;
  if (!one) return null;
  return needs.length === 1 && one.chats.length > 0 && !one.heldMove
    ? firstClause(one.says)
    : `${needs.length} to check`;
}

/**
 * A link to each chat holding a card the finding is about, where the owner acts on it: a lone
 * one is just "Review" (what the owner does there), several are named so the owner can tell
 * which is which.
 */
export function chatLinks(
  chats: DoctorFindingWire["chats"],
): readonly { readonly href: string; readonly label: string }[] {
  return chats.map(({ id, title }) => ({
    href: chatHref(id),
    label: chats.length === 1 ? "Review" : `Open ${title ?? "untitled chat"}`,
  }));
}

/** A finding's words up to their first stop, as a row's one line: "1 move to check". */
export function firstClause(says: string): string {
  const [first = says] = says.split(/(?<=\w)(?:\. |: )/u);
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** A finding's words as a sentence: its first letter up, a full stop at its end. */
export function sentence(says: string): string {
  const said = says.charAt(0).toUpperCase() + says.slice(1);
  return /[.!?]$/u.test(said) ? said : `${said}.`;
}

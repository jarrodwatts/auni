import type { CardWire } from "@auni/shared";
import { useEffect, useSyncExternalStore } from "react";

type FeedbackCardWire = Extract<CardWire, { readonly kind: "feedback" }>;

/**
 * Where an offer to ask for an app is drawn. Auni offers one (send_feedback, an app) after a move
 * it made without that app, and core posts the offer in a later message of its own, so on its own
 * it would hang under a finished receipt, a second task the owner didn't come for. While the
 * receipt of a move through that app is on screen, the offer is drawn in that receipt's details
 * instead, one tap away ("Staked 40 MON with Kintsu" holds "Ask for a Kintsu app"); with no such
 * receipt it stands where core put it. The two meet here, by the app's name, as only one chat's
 * cards are ever on screen.
 *
 *   receipt (Kintsu) ── hosts ──▶ [ Ask for a Kintsu app ]  ◀── offers ── feedback card (Kintsu)
 */
interface Wishes {
  /** Receipts on screen that hold offers, by app name: how many of each. */
  readonly hosts: Map<string, number>;
  /** Offers on screen, by their card's id. */
  readonly offers: Map<string, FeedbackCardWire>;
}

const wishes: Wishes = { hosts: new Map(), offers: new Map() };
const listeners = new Set<() => void>();
/** Bumped on every change, so a snapshot read is a plain number. */
let version = 0;

function changed(): void {
  version += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const snapshot = () => version;

/** An app as an offer and a receipt both name it: "Kintsu". */
const appKey = (name: string) => name.trim().toLowerCase();

/** What app an offer asks for: its search words, which name the app ("Kintsu"). */
function wishedApp(card: FeedbackCardWire): string | null {
  return card.feedback.kind === "app" ? appKey(card.feedback.search) : null;
}

/**
 * The offers a receipt holds while it is on screen: those asking for the app its move went
 * through (`app`, by name), none for a move through no named app.
 */
export function useAppWishes(app: string | null): readonly FeedbackCardWire[] {
  const key = app ? appKey(app) : null;
  useEffect(() => {
    if (!key) return;
    wishes.hosts.set(key, (wishes.hosts.get(key) ?? 0) + 1);
    changed();
    return () => {
      const left = (wishes.hosts.get(key) ?? 1) - 1;
      if (left > 0) wishes.hosts.set(key, left);
      else wishes.hosts.delete(key);
      changed();
    };
  }, [key]);
  useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!key) return [];
  return [...wishes.offers.values()].filter((card) => wishedApp(card) === key);
}

/** Whether a receipt on screen holds this offer, so it draws nothing where core put it. */
export function useWishHeld(card: FeedbackCardWire): boolean {
  const key = wishedApp(card);
  useEffect(() => {
    if (!key) return;
    wishes.offers.set(card.id, card);
    changed();
    return () => {
      wishes.offers.delete(card.id);
      changed();
    };
  }, [card, key]);
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return key !== null && wishes.hosts.has(key);
}

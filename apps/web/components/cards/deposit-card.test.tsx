// @vitest-environment happy-dom
import type { DepositCardWire } from "@auni/shared";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { AuniDirector, AuniScope, useAuni } from "@/components/brand/director";
import { depositNetworks } from "@/lib/data/portfolio";

import { DepositCard } from "./deposit-card";

const EVM = "0x2222222222222222222222222222222222222222";

vi.mock(import("@/components/money/money-provider"), () => ({
  useMoney: () =>
    ({
      depositNetworks: depositNetworks({ evm: EVM, solana: null }),
      watchDeposits: () => () => undefined,
    }) as never,
}));
// A canvas the test's page can't draw: the code is its label here.
vi.mock(import("@/components/ui/qr-code"), () => ({
  QrCodeCanvas: ({ label }: { readonly label: string }) => <span>{label}</span>,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const waiting = {
  id: "deposit-1",
  kind: "deposit",
  title: "Add money",
  updatedAt: new Date().toISOString(),
  network: "base",
  tokens: [],
  landed: null,
} as unknown as DepositCardWire;
const landed = {
  ...waiting,
  landed: { network: "Base", moved: [{ amount: "750", symbol: "USDC" }], usdValue: "750" },
} as unknown as DepositCardWire;

/** What the chat's Auni shows, beside the card. */
function Mood() {
  return <i data-mood={useAuni().mood} />;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const show = (card: DepositCardWire) =>
  act(() =>
    root.render(
      <AuniDirector>
        <AuniScope id="thread:t1">
          <DepositCard card={card} />
          <Mood />
        </AuniScope>
      </AuniDirector>,
    ),
  );
const mood = () => host.querySelector("[data-mood]")?.getAttribute("data-mood");

// The card waiting for money in said nothing of it, and Auni beside it was idle: what the agent
// was really doing (waiting on the owner's money) showed nowhere (Auni in the app, 2026-12-02).
it("has the chat's Auni wait on the owner's money while it watches, and be glad once it lands", () => {
  show(waiting);
  expect(host.textContent).toContain("Base");
  expect(host.textContent).toContain("Copy address");
  expect(mood()).toBe("waiting");
  show(landed);
  expect(host.textContent).toContain("Arrived");
  expect(mood()).toBe("glad");
});

it("is never glad for money that had landed before it was drawn", () => {
  show(landed);
  expect(mood()).toBe("idle");
});

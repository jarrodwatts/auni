// @vitest-environment happy-dom
import type { Feedback } from "@auni/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { FeedbackBody } from "./feedback-body";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BUG: Feedback = {
  kind: "bug",
  heading: "Report a problem",
  why: "Auni's maintainers read every report.",
  title: "Bug: a stake failed",
  always: [{ field: "what", label: "What happened", value: "The stake failed." }],
  optional: [
    {
      field: "steps",
      label: "The steps that worked",
      value: "Called 0x1234abcd on Kintsu",
      warning: "Posted soon after, these can show which wallet is yours.",
    },
    {
      field: "error",
      label: "The error",
      value: "execution reverted",
      warning: "It is the service's own words.",
    },
  ],
  search: "stake",
};

it("starts with every part that could point at the owner's wallet unticked", () => {
  const html = renderToStaticMarkup(<FeedbackBody feedback={BUG} />);
  const ticks = [...html.matchAll(/role="checkbox" aria-checked="(\w+)"/gu)].map(
    ([, checked]) => checked,
  );
  expect(ticks).toEqual(["false", "false"]);
});

it("says nothing of the wallet goes in only while nothing that could is ticked", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<FeedbackBody feedback={BUG} />));
  expect(host.textContent).toContain("No amounts, addresses or keys");

  const steps = host.querySelector<HTMLElement>('[role="checkbox"]')!;
  act(() => steps.click());
  expect(steps.getAttribute("aria-checked")).toBe("true");
  expect(host.textContent).not.toContain("No amounts, addresses or keys");

  act(() => steps.click());
  expect(host.textContent).toContain("No amounts, addresses or keys");
  act(() => root.unmount());
});

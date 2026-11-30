import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SECRET } from "./fixtures.test-data";
import { SecretSheet } from "./secret-sheet";
import { isSecret, sheetOf } from "./sheet-model";

vi.mock("@/components/private-input/use-private-field", () => ({
  usePrivateField: () => ({
    kind: "ready",
    field: { id: "keys:elfa", confirms: false, link: "https://elfa.ai/keys" },
  }),
}));
// The field itself is the private input's, tested there: here, what the sheet hands it.
vi.mock("@/components/private-input/private-input", () => ({
  PrivateInput: (props: {
    readonly words: { readonly confirm: string };
    readonly secondary: { readonly label: string };
  }) => (
    <div data-field="">
      {props.secondary.label} {props.words.confirm}
    </div>
  ),
}));
vi.mock("@/components/auth/pair-again", () => ({ PairAgain: () => null }));

const sheet = (front = true) => {
  if (!isSecret(SECRET)) throw new Error("not a secret");
  return renderToStaticMarkup(
    <SecretSheet
      card={SECRET}
      model={sheetOf(SECRET)}
      front={front}
      edge={false}
      linked={false}
      onMotion={() => undefined}
      onDecline={() => undefined}
      onSaved={() => undefined}
      onResize={() => undefined}
      onBringForward={() => undefined}
      onExpand={() => undefined}
    />,
  );
};

// Auni's ask for a key sat in the thread in the old card frame, the mascot peeking over its edge
// (2026-12-01 review). It waits on the owner, so it is an ask on the dock's sheet.
describe("a secret's sheet", () => {
  it("is Auni's ask under the app's mark, its field, and Decline beside its one button", () => {
    const html = sheet();
    expect(html).toContain("Paste your Elfa key");
    expect(html).toContain("data-secret");
    expect(html).toMatch(/<div data-field="">Decline Save<\/div>/u);
    expect(html).not.toMatch(/mascot/iu);
  });

  it("keeps why, and where to get a key, one tap away", () => {
    const html = sheet();
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/<div id="[^"]+" hidden=""[^>]*><p>I could show you/u);
    expect(html).toContain('href="https://elfa.ai/keys"');
  });

  it("can't be typed into from behind the front", () => {
    expect(sheet(false)).toMatch(/<section[^>]*inert=""/u);
  });
});

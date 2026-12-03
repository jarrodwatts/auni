// @vitest-environment happy-dom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GLAD_MS, RELIEF_MS, type Direction, type Report } from "./direction";
import { AuniDirector, AuniScope, useAuni, useAuniReport } from "./director";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

/** What the Auni in a scope was last told. */
const seen: { direction: Direction | null } = { direction: null };
function Watcher() {
  const direction = useAuni();
  useEffect(() => {
    seen.direction = direction;
  });
  return null;
}
function Reporter({ report }: { readonly report: Report | null }) {
  useAuniReport(report);
  return null;
}

function Chat({ reports }: { readonly reports: readonly (Report | null)[] }) {
  return (
    <AuniScope id="thread:a">
      {reports.map((report, index) => (
        <Reporter key={index} report={report} />
      ))}
      <Watcher />
    </AuniScope>
  );
}

const draw = (reports: readonly (Report | null)[], other: readonly (Report | null)[] = []) =>
  act(() =>
    root.render(
      <AuniDirector>
        <Chat reports={reports} />
        <AuniScope id="thread:b">
          {other.map((report, index) => (
            <Reporter key={index} report={report} />
          ))}
        </AuniScope>
      </AuniDirector>,
    ),
  );

describe("the director", () => {
  it("gives a scope's Auni the mood its facts come to, and takes them back as they go", () => {
    draw([{ kind: "turn", phase: "thinking" }, null]);
    expect(seen.direction?.mood).toBe("thinking");
    draw([{ kind: "turn", phase: "working", task: "read", step: "s1" }, { kind: "card" }]);
    expect(seen.direction).toMatchObject({ mood: "working", task: "read", beat: "s1" });
    draw([null, { kind: "card" }]);
    expect(seen.direction?.mood).toBe("waiting");
    draw([null, null]);
    expect(seen.direction?.mood).toBe("idle");
  });

  it("keeps each scope's facts to itself", () => {
    draw([null], [{ kind: "failed" }]);
    expect(seen.direction?.mood).toBe("idle");
  });

  it("hands back the same direction for the same facts, so nothing redraws", () => {
    draw([{ kind: "card" }]);
    const first = seen.direction;
    draw([{ kind: "card" }]);
    expect(seen.direction).toBe(first);
  });

  it("is glad once a move really landed, for the hop's whole moment, then idle", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    draw([{ kind: "move", moment: "sending" }]);
    expect(seen.direction?.mood).toBe("working");
    draw([{ kind: "move", moment: "landed" }]);
    expect(seen.direction?.mood).toBe("glad");
    // The sheet folds early; the hop keeps its moment.
    draw([null]);
    expect(seen.direction?.mood).toBe("glad");
    act(() => vi.advanceTimersByTime(GLAD_MS + 100));
    expect(seen.direction?.mood).toBe("idle");
  });

  it("rests content after the hop while the landed sheet still shows, idle once it goes", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    draw([{ kind: "move", moment: "landed" }]);
    expect(seen.direction?.mood).toBe("glad");
    act(() => vi.advanceTimersByTime(GLAD_MS + 100));
    expect(seen.direction?.mood).toBe("content");
    draw([null]);
    expect(seen.direction?.mood).toBe("idle");
  });

  it("lets its breath go when the owner lets go before full, then waits again", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    const early = { progress: () => 0.4, pill: () => null };
    draw([{ kind: "card" }, { kind: "hold", hold: early }]);
    expect(seen.direction?.hold).toBe(early);
    draw([{ kind: "card" }, null]);
    expect(seen.direction?.mood).toBe("idle");
    act(() => vi.advanceTimersByTime(RELIEF_MS + 100));
    expect(seen.direction?.mood).toBe("waiting");
    // Let go at full, the yes is in: no relief.
    const full = { progress: () => 1, pill: () => null };
    draw([{ kind: "card" }, { kind: "hold", hold: full }]);
    draw([{ kind: "move", moment: "sending" }, null]);
    expect(seen.direction?.mood).toBe("working");
  });

  it("hands a new Auni the mood the place just left, for a moment", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    draw([{ kind: "typing", caret: () => null }]);
    draw([{ kind: "turn", phase: "thinking" }]);
    // An answer's Auni appearing as the owner sends starts listening, and plays "it heard you".
    expect(seen.direction).toEqual({ mood: "thinking", from: "listening" });
    act(() => vi.advanceTimersByTime(1_100));
    expect(seen.direction).toEqual({ mood: "thinking" });
  });

  it("is idle outside a scope, and a report there goes nowhere", () => {
    const outside: { direction: Direction | null } = { direction: null };
    function Outside() {
      useAuniReport({ kind: "failed" });
      const direction = useAuni();
      useEffect(() => {
        outside.direction = direction;
      });
      return null;
    }
    act(() =>
      root.render(
        <AuniDirector>
          <Outside />
        </AuniDirector>,
      ),
    );
    expect(outside.direction).toEqual({ mood: "idle" });
  });
});

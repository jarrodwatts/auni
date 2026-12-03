// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { Character } from "./character.ts";
import { ManualClock } from "./clock.ts";
import { mountAuni } from "./dom.ts";

const SVG = "http://www.w3.org/2000/svg";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function mounted(size = 96, character = new Character({ seed: 7 })) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(pointer: fine)",
    media: query,
  }));
  const svg = document.createElementNS(SVG, "svg") as SVGSVGElement;
  document.body.append(svg);
  const clock = new ManualClock();
  const auni = mountAuni(svg, character, { size, clock, id: "t" });
  return { svg, clock, auni };
}

describe("mountAuni", () => {
  it("draws once, then only sets attributes as it moves", () => {
    const { svg, clock } = mounted();
    expect(svg.getAttribute("viewBox")).toBe("100 100 400 400");
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(5);
    const added: Node[] = [];
    const removed: Node[] = [];
    const watcher = new MutationObserver((records) => {
      for (const record of records) {
        added.push(...record.addedNodes);
        removed.push(...record.removedNodes);
      }
    });
    watcher.observe(svg, { childList: true, subtree: true, attributes: true });
    const before = svg.innerHTML;
    for (let frame = 0; frame < 120; frame++) clock.tick(1000 / 60);
    const records = watcher.takeRecords();
    for (const record of records) {
      added.push(...record.addedNodes);
      removed.push(...record.removedNodes);
    }
    expect(added).toHaveLength(0);
    expect(removed).toHaveLength(0);
    expect(svg.innerHTML).not.toBe(before);
  });

  it("matches the string renderer frame for frame", async () => {
    const { svg, clock, auni } = mounted();
    const { poseToSvg } = await import("./svg.ts");
    const twin = new Character({ seed: 7 });
    for (let frame = 0; frame < 30; frame++) {
      clock.tick(1000 / 60);
      twin.advance(1000 / 60);
    }
    const html = poseToSvg(twin.pose(), { size: 96, id: "t" });
    const inner = html.slice(html.indexOf(">") + 1, html.lastIndexOf("</svg>"));
    // The DOM writes an empty element out in full; the string renderer closes it itself.
    expect(svg.innerHTML.replace(/<(\w+)([^<>]*)><\/\1>/g, "<$1$2/>")).toBe(inner);
    auni.destroy();
  });

  it("draws afresh only when its size changes its detail", () => {
    const { svg, clock, auni } = mounted(96);
    const first = svg.firstElementChild;
    auni.update({ size: 72 });
    clock.tick(16);
    expect(svg.firstElementChild).toBe(first);
    auni.update({ size: 24 });
    expect(svg.getAttribute("viewBox")).toBe("100 100 400 400");
    expect(svg.firstElementChild).not.toBe(first);
  });

  it("keeps time offscreen, and comes back in the mood it is in now", async () => {
    // The page's scrolling, by hand: the observer tells it when the svg leaves and comes back.
    let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { svg, clock, auni } = mounted();
    const { poseToSvg } = await import("./svg.ts");
    const drawn = () => {
      const html = poseToSvg(auni.character.pose(), { size: 96, id: "t" });
      return html.slice(html.indexOf(">") + 1, html.lastIndexOf("</svg>"));
    };
    report([{ isIntersecting: false }]);
    auni.character.setMood("glad");
    for (let frame = 0; frame < 360; frame++) clock.tick(1000 / 60);
    // Six seconds on, glad has long since gone back to idle, and what waits offscreen shows it.
    expect(auni.character.mood).toBe("idle");
    const pose = auni.character.pose();
    expect(pose.eyes[0].smile).toBe(0);
    expect(pose.eyes[0].close).toBeLessThan(0.05);
    for (const mark of pose.marks.joy) expect(mark.to - mark.from).toBe(0);
    const html = (inner: string) => inner.replace(/<(\w+)([^<>]*)><\/\1>/g, "<$1$2/>");
    expect(html(svg.innerHTML)).toBe(drawn());
    // Back in view: the first frame it is seen is idle, carrying on from there.
    report([{ isIntersecting: true }]);
    expect(html(svg.innerHTML)).toBe(drawn());
    expect(auni.character.mood).toBe("idle");
    clock.tick(1000 / 60);
    expect(auni.character.pose().eyes[0].smile).toBe(0);
  });

  it("stops when destroyed", () => {
    const { svg, clock, auni } = mounted();
    auni.destroy();
    const before = svg.innerHTML;
    clock.tick(500);
    expect(svg.innerHTML).toBe(before);
  });

  it("crossfades under reduced motion, in two fixed layers", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
    }));
    const svg = document.createElementNS(SVG, "svg") as SVGSVGElement;
    const clock = new ManualClock();
    const character = new Character({ seed: 7 });
    mountAuni(svg, character, { size: 96, clock, id: "r" });
    expect(character.reduced).toBe(true);
    expect(svg.children).toHaveLength(2);
    character.setMood("sorry");
    clock.tick(100);
    const [under, over] = [...svg.children];
    expect(Number(over!.getAttribute("opacity"))).toBeCloseTo(0.5, 1);
    expect(Number(under!.getAttribute("opacity"))).toBeGreaterThan(0.5);
    clock.tick(200);
    expect(svg.children).toHaveLength(2);
    expect(svg.children[1]!.getAttribute("opacity")).toBe("0.000");
  });
});

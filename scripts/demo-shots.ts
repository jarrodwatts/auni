// Takes a picture of every screen of the demo, so a change to the app can be compared with how
// it looked before:
//
//   pnpm demo:shots [folder] [light|dark]   (default: demo-shots/, which git ignores; both looks)
//
// It starts `auni demo` on a port of its own, signs a headless Chrome in with the link the demo
// prints, and visits Money (a take opened up, a receipt), the apps (the list, a sheet in each
// state the demo's owner has one in, and one Auni itself runs on), a new chat, each pane of
// Settings, every conversation the demo's owner has, and the states between them (the search
// palette, a thread's details pane, Needs you, a phone's Chats and More, a turn's work opened up,
// a message that may not have reached Auni, a page that isn't there, toasts, a delete's confirm,
// a chat while it first loads, the ask for a star, a browser that isn't paired, or brings a link
// already used, one Auni can't answer yet, and one whose Auni moved), and first run as a new
// owner meets it (the take, and the ask for an AI), each at a desktop and a phone width, in Auni's light look and then, in a folder `dark` beside them, its dark one.
// A screen longer than the window is taken a window at a time: a conversation from its end back
// to its start, a page from its top down. The demo makes the same owner every time (apps/core/src/demo), and here its clock
// and the browser's both stand at one moment in one time zone, so two runs of one build give the
// same pictures byte for byte, on any day and any machine: a picture differs only where the app
// does.
import { spawn } from "node:child_process";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";

import {
  openShotFolder,
  SHOT_WIDTHS,
  shotLookDir,
  type ShotFolder,
  type ShotLook,
  type ShotSize,
} from "../apps/core/src/demo/shots.ts";
import { launch, type Page } from "./browser.ts";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(process.argv[2] ?? join(ROOT, "demo-shots"));
/** The looks to take, each as the system's: Auni follows it when the owner has picked none. */
const LOOKS: readonly ShotLook[] = (["light", "dark"] as const).filter(
  (look) => !process.argv[3] || look === process.argv[3],
);
if (LOOKS.length === 0) throw new Error(`"${process.argv[3]}" is no look: light or dark.`);
/** Its own port, unless `SHOTS_PORT` names another, so two runs on one machine can go side by side. */
const PORT = Number(process.env.SHOTS_PORT ?? 3941);
/** Only the screens whose names match `SHOTS_ONLY` (a regular expression), when it's set. */
const ONLY = process.env.SHOTS_ONLY ? new RegExp(process.env.SHOTS_ONLY, "u") : null;
/** The moment every picture is taken at, and the time zone its dates are read in. */
const AT = "2026-11-11T12:00:00Z";
const TIME_ZONE = "UTC";

/**
 * Starts the demo and resolves with the link that signs a browser in: its seeded owner, or with
 * `--first-run` a new one, before their first take.
 */
function startDemo(
  signal: AbortSignal,
  ...flags: readonly string[]
): {
  readonly link: Promise<string>;
  stop(): Promise<void>;
} {
  const demo = spawn(
    process.execPath,
    [
      join(ROOT, "apps/core/bin/auni.mjs"),
      "demo",
      "--no-open",
      "--port",
      String(PORT),
      "--at",
      AT,
      ...flags,
    ],
    // The demo's owner lives in this process's time zone (demo/seed.ts).
    {
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, TMPDIR: scratch.path, TZ: TIME_ZONE },
      signal,
    },
  );
  const stop = () => {
    demo.kill("SIGTERM");
  };
  process.once("exit", stop);
  const closed = new Promise<void>((resolve) =>
    demo.once("close", () => {
      process.off("exit", stop);
      resolve();
    }),
  );
  const link = new Promise<string>((found, failed) => {
    createInterface({ input: demo.stdout }).on("line", (line) => {
      const open = /Open (\S+#pair=\S+)/u.exec(line);
      if (open) found(open[1]!);
    });
    demo.on("error", failed);
    demo.once("close", (code, signal) =>
      failed(new Error(`The demo stopped (${code ?? signal}) before it was up.`)),
    );
  });
  return {
    link,
    stop() {
      stop();
      return closed;
    },
  };
}

const interrupt = new AbortController();
process.on("SIGINT", () => interrupt.abort(130));
process.on("SIGTERM", () => interrupt.abort(143));
process.on("SIGHUP", () => interrupt.abort(129));

async function withBrowser(
  look: (typeof LOOKS)[number],
  capture: (page: Page) => Promise<void>,
  hosts: readonly string[] = [],
): Promise<void> {
  const browser = await launch(undefined, interrupt.signal, { hosts });
  try {
    const { page } = browser;
    await page.look(look);
    await page.standAt(Date.parse(AT), TIME_ZONE);
    await capture(page);
  } finally {
    await browser.close();
  }
}

async function withDemo(
  look: (typeof LOOKS)[number],
  flags: readonly string[],
  capture: (page: Page, link: URL) => Promise<void>,
): Promise<void> {
  await withBrowser(look, async (page) => {
    interrupt.signal.throwIfAborted();
    const demo = startDemo(interrupt.signal, ...flags);
    try {
      const link = await demo.link;
      await page.open(link);
      // The demo's link lands on a new chat, signed in once the code is off the address.
      await page.until("location.pathname.startsWith('/app') && !location.hash");
      await capture(page, new URL(link));
    } finally {
      await demo.stop();
    }
  });
}

/** "Buy $250 of Nvidia" as "buy-250-of-nvidia". */
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "")
    .slice(0, 40);

/**
 * Moves the page's main scroller (what's open over the page, such as a sheet or Settings, else a
 * conversation's list of messages, or the page itself): to its top or its end when `to` says
 * which, else one window back from that end. Says whether it moved.
 */
const SCROLL = (from: "top" | "end", to?: "top" | "end") => `(() => {
  const open = [...document.querySelectorAll('[role="dialog"]')].at(-1);
  const scrollers = (open ? [open, ...open.querySelectorAll("*")] : [document.scrollingElement, ...document.querySelectorAll("main, main *")]).filter(
    (el) => el && el.scrollHeight > el.clientHeight + 40 && getComputedStyle(el).overflowY !== "visible",
  );
  const scroller = scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
  if (!scroller) return false;
  const before = scroller.scrollTop;
  if (${JSON.stringify(to ?? null)}) scroller.scrollTop = ${to === "end" ? "scroller.scrollHeight" : "0"};
  else scroller.scrollTop += scroller.clientHeight * 0.85 * ${from === "top" ? 1 : -1};
  return Math.abs(scroller.scrollTop - before) > 5;
})()`;

/**
 * What the owner does on a screen before its picture, as script run in the page (false when
 * there was nothing to press), and what is true in the page once the state it opens shows.
 */
interface Opener {
  readonly does: string;
  readonly shows: string;
}

/**
 * Takes `url` into `out` at each width, a window at a time across all of it: from its top down
 * for a page, from its end back up for a conversation, which opens at its latest message, and
 * from wherever `first` left it ("here") down. `first` opens the state the picture is of; if it
 * can't, the run stops, so no picture of the screen it was opened over is ever saved under that
 * state's name. `only`
 * takes one width, for a state the other doesn't have (a phone's menu), and `once` one window,
 * for something open over the page (the page scrolling under it shows nothing new). `url` may
 * be one for each width (a gate's phone, from another device).
 */
async function take(
  page: Page,
  out: ShotFolder,
  name: string,
  url: string | ((size: ShotSize) => string),
  start: "top" | "end" | "here",
  first?: Opener,
  {
    only,
    once = false,
    fresh = false,
  }: {
    only?: ShotSize;
    once?: boolean;
    /** Opened as a link from elsewhere is: with nothing of Auni's behind it in the tab. */
    fresh?: boolean;
  } = {},
): Promise<void> {
  const from = start === "end" ? "end" : "top";
  if (ONLY && !ONLY.test(name)) return;
  const screen = out.screen(name);
  for (const { name: size, width, height } of SHOT_WIDTHS.filter((w) => !only || w.name === only)) {
    await page.picture(width, height);
    if (fresh) await page.open("about:blank");
    await page.open(typeof url === "string" ? url : url(size));
    // A blinking caret would make two pictures of one screen differ.
    await page.evaluate(
      `document.head.append(Object.assign(document.createElement("style"), { textContent: "* { caret-color: transparent !important }" }))`,
    );
    // What a page shows of money comes a moment after it loads.
    await sleep(1_200);
    if (first) {
      const at = `${name} at ${size} width`;
      const opened = await page.evaluate<unknown>(first.does);
      if (opened === false)
        throw new Error(`${at}: nothing on screen opens it (${first.does.trim().slice(0, 80)})`);
      // An opener may say how it opened it.
      if (typeof opened === "string") console.log(`${at}: ${opened}`);
      try {
        await page.until(first.shows, 5_000);
      } catch {
        throw new Error(`${at}: it never showed (${first.shows})`);
      }
      await sleep(600);
    }
    if (start !== "here") await page.evaluate(SCROLL(from, from));
    await sleep(300);
    for (let part = 1; part <= 8; part += 1) {
      const file = screen.save(size, part, await page.picture(width, height));
      console.log(file);
      if (once || !(await page.evaluate<boolean>(SCROLL(from)))) break;
      await sleep(300);
    }
  }
  screen.finish();
}

/**
 * Presses the first button the owner could press whose label or words (after any number) start
 * with `label`, and says whether there was one: in the dialog on top when one is open, since what's
 * behind it can't be pressed (a thread named "Solana" in the sidebar behind Add money, say).
 */
const PRESS = (label: string) => `(() => {
  const wanted = ${JSON.stringify(label)};
  const top = [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document;
  const button = [...top.querySelectorAll("button")].find(
    (el) =>
      el.getClientRects().length > 0 &&
      ((el.getAttribute("aria-label") ?? "").startsWith(wanted) ||
        // A step's words follow its number: "2Wallet".
        (el.textContent ?? "").trim().replace(/^\\d+/u, "").trim().startsWith(wanted)),
  );
  button?.click();
  return Boolean(button);
})()`;

/**
 * Opens the menu whose button's label starts with `menu`, in the dialog on top, and picks the
 * item whose words start with `item`, and says whether it was there. A menu opens on a pointer
 * going down, not a click.
 */
const PICK = (menu: string, item: string) => `(async () => {
  const top = [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document;
  const trigger = [...top.querySelectorAll('button[aria-haspopup="menu"]')].find((el) =>
    (el.getAttribute("aria-label") ?? "").startsWith(${JSON.stringify(menu)}),
  );
  if (!trigger) return false;
  trigger.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
  await new Promise((open) => setTimeout(open, 300));
  const choice = [...document.querySelectorAll('[role="menuitem"]')].find((el) =>
    (el.textContent ?? "").trim().startsWith(${JSON.stringify(item)}),
  );
  choice?.click();
  // A pick by hand leaves no keyboard ring on the button focus returns to; these events, sent by
  // no hand, would.
  await new Promise((closed) => setTimeout(closed, 100));
  document.activeElement?.blur();
  return Boolean(choice);
})()`;

/**
 * Holds the docked sheet's pill as an owner does, past the moment its fill is full, and lets go:
 * the one act that allows a money move (the dock's hold.ts).
 */
const HOLD = `(async () => {
  const pill = document.querySelector("[data-money-dock] [data-pill]");
  if (!pill) return false;
  const box = pill.getBoundingClientRect();
  const at = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", button: 0, isPrimary: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  pill.dispatchEvent(new PointerEvent("pointerdown", at));
  await new Promise((done) => setTimeout(done, 700));
  pill.dispatchEvent(new PointerEvent("pointerup", at));
  return true;
})()`;

/** Opens the receipt of the latest move on Money. */
const OPEN_RECEIPT: Opener = {
  does: `(() => {
  const row = document.querySelector('[aria-label="Recent"] ul button');
  row?.click();
  return row !== null;
})()`,
  shows: `document.querySelector('[role="dialog"]')`,
};

/**
 * Frames Money for the README, one window at each width, from the top: the total, its week, its
 * line and the take opened where it stands, what it holds, all above a phone's tab bar. A phone's
 * picture scrolled to the list lost the hero, the page's strongest picture (council, 2026-12-02).
 */
const README_MONEY: Opener = {
  does: `(() => {
  const scroller = document.querySelector("[data-page-scroller]");
  if (!scroller?.querySelector('[aria-label="Where your money is"] [aria-expanded="true"]')) return false;
  scroller.scrollTop = 0;
  return true;
})()`,
  shows: "true",
};

/**
 * What core answers a browser that isn't let in, by the picture it makes: null is no answer,
 * "hang" one that never comes (the page still asking who this browser is).
 */
const CORE_ANSWERS: Record<
  string,
  { status: number; body: Record<string, string> } | null | "hang"
> = {
  "gate-opening": "hang",
  "gate-starting": null,
  "gate-database": { status: 503, body: { error: "database_unreachable" } },
  "gate-tailscale-only": {
    status: 401,
    body: { error: "tailscale_owner_only", at: "https://evo-t1.tailnet-example.ts.net" },
  },
  // This computer's Auni, handed over to another machine of the owner's.
  "gate-moved": {
    status: 409,
    body: {
      error: "handed_over",
      to: "https://evo-t1.tailnet-example.ts.net",
      machine: "evo-t1",
      at: "2026-11-10T12:00:00Z",
    },
  },
};

/**
 * A gate on a phone, which is always another device: it reaches Auni at the machine's tailnet
 * name, so the gate says where to run a command as it does there; a computer's picture is Auni's
 * own (localhost). A handed-over Auni is reached at the machine it moved from.
 */
const PHONE_AT: Record<string, string> = { "gate-moved": "studio.tailnet-example.ts.net" };
const PHONE_HOST = "evo-t1.tailnet-example.ts.net";
const PHONE_HOSTS = [PHONE_HOST, ...Object.values(PHONE_AT)];

/**
 * `url` from another of the owner's devices at every width, at `host`: a gate whose way on is a
 * command to run where Auni runs, which says where ("Run on evo-t1") whenever that isn't here, so
 * a computer's picture says it as a phone's does.
 */
const fromAnother =
  (url: string, host = PHONE_HOST) =>
  (): string => {
    const there = new URL(url);
    there.hostname = host;
    return there.href;
  };

/** `url` at each width: on a phone, at `host` (this machine, by its tailnet name). */
const fromPhone =
  (url: string, host = PHONE_HOST) =>
  (size: ShotSize): string => {
    if (size !== "phone") return url;
    const there = new URL(url);
    there.hostname = host;
    return there.href;
  };

/** A page whose every request to core gets `answer`, or never reaches it. */
const answerCore = (answer: (typeof CORE_ANSWERS)[string]) => `(() => {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (!new URL(url, location.href).pathname.startsWith("/core/")) return real(input, init);
    const answer = ${JSON.stringify(answer)};
    if (answer === "hang") return new Promise(() => {});
    if (!answer) return Promise.reject(new TypeError("Failed to fetch"));
    return Promise.resolve(new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { "content-type": "application/json" },
    }));
  };
})()`;

/**
 * The opening played out: Auni has woken for the owner (components/brand/opening.tsx), on the
 * opening and on a start alike. Pictured sooner, it is caught asleep or mid-wake.
 */
const OPENED: Opener = {
  does: "true",
  shows: `document.querySelector("[data-opened]")`,
};

/** Opens the search palette, as its shortcut does. */
const SEARCH: Opener = {
  does: `void window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }))`,
  shows: `document.querySelector('[role="dialog"] [role="combobox"]')`,
};

/** The palette with words typed into it, as T3 groups what they find. */
const SEARCH_TYPED: Opener = {
  does: `(async () => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  await new Promise((done) => setTimeout(done, 400));
  const field = document.querySelector('[role="dialog"] [role="combobox"]');
  if (!field) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "ai");
  field.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
})()`,
  shows: `document.querySelector('[role="dialog"] [role="combobox"]')?.value === "ai" && document.querySelector('[role="dialog"] [role="option"]')`,
};

/** Hides the sidebar, as its toggle does: the page then starts clear of the toggle. */
const HIDE_SIDEBAR: Opener = {
  does: `(() => {
  const toggle = document.querySelector('[aria-label="Hide sidebar"]');
  toggle?.click();
  return toggle !== null;
})()`,
  shows: `document.querySelector('[aria-label="Show sidebar"]')`,
};

/**
 * Opens the latest answer's work, folded behind its "Worked for" line, and the run of steps in
 * it, so every step Auni took shows.
 */
const OPEN_WORK: Opener = {
  does: `(async () => {
  const folded = [...document.querySelectorAll('[data-slot="turn-fold"][aria-expanded="false"]')];
  folded.at(-1)?.click();
  await new Promise((done) => setTimeout(done, 300));
  const turn = [...document.querySelectorAll('[data-slot="turn-body"]')].at(-1);
  turn?.querySelector('[data-slot="steps"] button[aria-expanded="false"]')?.click();
  return folded.length > 0;
})()`,
  shows: `document.querySelector('[data-slot="turn-fold"][aria-expanded="true"]')`,
};

/**
 * A turn as the page hears it, bent for a picture. Installed before the page's own scripts, it
 * waits on `__auniShot`, which an opener sets before it sends: "hold" stops hearing core's live
 * stream at the first step that finishes, so what the page showed then stays (core answers as
 * ever, unheard); "fail" hears the turn through, and its end as a failure. The step's shine,
 * which pictures (taken with reduced motion) never show, is drawn as work-log.css draws it,
 * standing still with its band over the words' middle, so the picture shows it and two runs give
 * one picture.
 */
const LIVE_AS_TOLD = `(() => {
  const Real = globalThis.EventSource;
  globalThis.EventSource = class extends Real {
    #held = false;
    get onmessage() {
      return super.onmessage;
    }
    set onmessage(handler) {
      super.onmessage = handler && ((event) => {
        const data = String(event.data);
        if (globalThis.__auniShot === "hold") {
          if (this.#held || data.includes('"type":"tool-output-available"')) {
            this.#held = true;
            return;
          }
        }
        if (globalThis.__auniShot === "fail" && data.includes('"kind":"turn-end"'))
          return handler(new MessageEvent("message", {
            data: data.replace('"kind":"turn-end",', '"kind":"turn-end","failed":true,'),
          }));
        handler(event);
      });
    }
  };
  addEventListener("DOMContentLoaded", () =>
    document.head.append(Object.assign(document.createElement("style"), {
      textContent: \`.auni-shine {
        color: transparent;
        background: linear-gradient(to right, var(--ink-2) 0 38%, var(--ink-3) 50%, var(--ink-2) 62% 100%)
          50% 0 / 300% 100% no-repeat;
        -webkit-background-clip: text;
        background-clip: text;
      }\`,
    })),
  );
})()`;

/**
 * Asks the chat about SOL again, which has Auni look up live prices before it answers. Asked
 * again by an earlier picture already, the question is asked again in that one's place, as the
 * app's own Ask again does (it replaces the words it asks again), so the chat holds its first
 * answer and the one asked now, never a pile of the same question.
 */
const askAboutSol = (shot: "hold" | "fail") => `(async () => {
  const asked = "What's the story with SOL this week?";
  const asks = () => [...document.querySelectorAll("[data-owner-turn]")].filter((turn) => turn.textContent.includes(asked));
  let how = "asked anew";
  if (asks().length > 1) {
    // The earlier picture's turn runs on in core, unheard: asked again only once it has ended,
    // as an owner's Ask again is, so the answer that follows answers these words.
    const thread = location.pathname.split("/").pop();
    for (let waited = 0; waited < 30000; waited += 250) {
      const { threads } = await fetch("/core/threads").then((answer) => answer.json());
      if (threads.find(({ id }) => id === thread)?.state !== "running") break;
      await new Promise((done) => setTimeout(done, 250));
    }
    how = "asked anew: the earlier one never became editable";
    // The earlier picture's turn may still be answering: its Edit comes once it has.
    for (let waited = 0; waited < 20000; waited += 250) {
      const edit = asks().at(-1)?.querySelector('button[aria-label="Edit message"]');
      if (edit) {
        edit.click();
        how = "asked in place of the earlier one, after " + waited + "ms";
        await new Promise((done) => setTimeout(done, 400));
        break;
      }
      await new Promise((done) => setTimeout(done, 250));
    }
  }
  globalThis.__auniShot = ${JSON.stringify(shot)};
  const box = document.querySelector("textarea");
  if (!box) return false;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(box, asked);
  box.dispatchEvent(new Event("input", { bubbles: true }));
  box.form?.requestSubmit();
  return how;
})()`;

/** A turn held at work on its first step. */
const AT_WORK: Opener = {
  does: askAboutSol("hold"),
  shows: `[...document.querySelectorAll('[data-slot="turn-body"] .auni-shine')].some((el) => el.textContent.trim().length > 0 && !/^Thinking$/u.test(el.textContent.trim()))`,
};

/** A turn that ends as a failure, and the banner it pins over the chat. */
const TURN_FAILS: Opener = {
  does: askAboutSol("fail"),
  shows: `[...document.querySelectorAll('[role="alert"]')].some((el) => el.textContent.includes("mid-answer"))`,
};

/** First run's step for a wallet the owner already has, from its starting point under the box. */
const BRING_WALLET: Opener = {
  does: PRESS("Bring your wallet"),
  shows: `document.querySelector('[role="dialog"]')`,
};

/**
 * The owner in the page's box (a new take's or a chat's), as a tap puts them there: its chips (Ask
 * first, the AI) wait for words (composer.css `data-reveal`), or show always on Auto.
 */
const FOCUS_BOX = `document.querySelector('[data-slot="composer"] textarea')?.focus();
  await new Promise((done) => setTimeout(done, 150));`;

/**
 * Which AI answers, opened from its chip in the box, a new take's or a chat's, a chat read to its
 * end (the picture's own scroll can't reach the chat once a sheet is open).
 */
const AI_PICKER: Opener = {
  // The AI chip waits for words (composer.css), so with the box still empty it opens by its
  // shortcut, Ctrl+Shift+M, as an owner can before typing; on Auto its chip shows.
  does: `(async () => {
  const thread = document.querySelector(".auni-transcript");
  if (thread) thread.scrollTop = thread.scrollHeight;
  await new Promise((done) => setTimeout(done, 300));
  ${FOCUS_BOX}
  const chip = [...document.querySelectorAll('[aria-label$="Change the AI."]')].find(
    (el) => el.getClientRects().length > 0,
  );
  if (chip) chip.click();
  else
    document.activeElement?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "M", ctrlKey: true, shiftKey: true, bubbles: true }),
    );
  return true;
})()`,
  shows: `document.querySelector('[role="dialog"][aria-label="Choose the AI"]')`,
};

/** What a take may spend, open from the box's chip: on Ask first, Auto's budget to hold for. */
const SPENDING_CHIP = `document.querySelector('[data-slot="composer"] [data-testid="autonomy-picker"]')`;
const SPENDING_SHEET = `document.querySelector('[role="dialog"][aria-label="Spending"]')`;
const SPENDING: Opener = {
  does: `(async () => {
  ${FOCUS_BOX}
  const chip = ${SPENDING_CHIP};
  chip?.click();
  return chip !== null;
})()`,
  shows: SPENDING_SHEET,
};

/**
 * Auto turned on as an owner does, by holding its sheet's pill past full once the pill has been
 * there long enough for a press to count: the sheet gone, and the box's chip on Auto. Events made
 * here aren't a pointer the browser saw, so the focus the sheet hands back to the chip would wear
 * the keyboard's ring, which a real press never shows: it is let go.
 */
const AUTO_ON: Opener = {
  does: `(async () => {
  ${FOCUS_BOX}
  const chip = ${SPENDING_CHIP};
  chip?.click();
  await new Promise((done) => setTimeout(done, 800));
  const pill = document.querySelector('[role="dialog"][aria-label="Spending"] [data-pill]');
  if (!pill) return false;
  const box = pill.getBoundingClientRect();
  const at = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", button: 0, isPrimary: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  pill.dispatchEvent(new PointerEvent("pointerdown", at));
  await new Promise((done) => setTimeout(done, 700));
  pill.dispatchEvent(new PointerEvent("pointerup", at));
  await new Promise((done) => setTimeout(done, 300));
  document.activeElement?.blur();
  return true;
})()`,
  shows: `${SPENDING_CHIP}?.dataset.mode === "auto" && !${SPENDING_SHEET}`,
};

/**
 * A chat on Auto, read to its end, its budget raised a step: what it has spent, and the hold that
 * would grant it. The picture's own scroll to the end can't reach the chat once a sheet is open.
 */
const AUTO_RAISED: Opener = {
  does: `(async () => {
  const thread = document.querySelector(".auni-transcript");
  if (thread) thread.scrollTop = thread.scrollHeight;
  await new Promise((done) => setTimeout(done, 300));
  const chip = ${SPENDING_CHIP};
  chip?.click();
  await new Promise((done) => setTimeout(done, 200));
  const raise = document.querySelector('[role="dialog"][aria-label="Spending"] [aria-label="Raise the budget"]');
  raise?.click();
  return chip !== null && raise !== null;
})()`,
  // The pill's words as they are said: it also draws the words of its other moments, hidden.
  shows: `(() => {
  const pill = document.querySelector('[role="dialog"][aria-label="Spending"] [data-pill]')?.cloneNode(true);
  pill?.querySelectorAll("[aria-hidden]").forEach((hidden) => hidden.remove());
  return pill?.textContent?.startsWith("Hold to raise from") ?? false;
})()`,
};

/**
 * A first take whose start is asked for twice and both answers are lost (neither reaches core
 * here), sent from the first starting point, which puts its words in the box: its words back in
 * the box, and the line under it.
 */
const START_LOST: Opener = {
  does: `(async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) =>
    new URL(typeof input === "string" ? input : input.url, location.href).pathname === "/core/places/chat"
      ? Promise.reject(new TypeError("Failed to fetch"))
      : real(input, init);
  const point = [...document.querySelectorAll("li > button")].find((el) => el.getClientRects().length > 0);
  point?.click();
  await new Promise((done) => setTimeout(done, 300));
  document.querySelector("textarea")?.form?.requestSubmit();
  return Boolean(point);
})()`,
  shows: `[...document.querySelectorAll('[role="alert"]')].some((el) => el.textContent?.includes("couldn't confirm"))`,
};

/** The AI's sign-in under way, as its Cancel shows. */
const SIGNING_IN = `[...document.querySelectorAll("button")].some((el) => el.textContent?.trim() === "Cancel")`;

/**
 * Starts the AI's own sign-in from first run's ask for one; at the next width it's still under
 * way (core keeps it), so there's nothing to press.
 */
const SIGN_IN: Opener = {
  does: `(${SIGNING_IN}) || ${PRESS("Sign in")}`,
  shows: SIGNING_IN,
};

/**
 * Sends a message core never confirms: the page's own fetch answers the send with a server fault,
 * so the thread shows what it says when a message may not have reached Auni.
 */
const SEND_UNCONFIRMED: Opener = {
  does: `(() => {
  const real = window.fetch;
  window.fetch = (input, init) =>
    init?.method === "POST" && /\\/messages$/u.test(typeof input === "string" ? input : input.url)
      ? Promise.resolve(new Response("{}", { status: 503, headers: { "content-type": "application/json" } }))
      : real(input, init);
  const box = document.querySelector("textarea");
  if (!box) return false;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(box, "Is now a good time to add more?");
  box.dispatchEvent(new Event("input", { bubbles: true }));
  box.form?.requestSubmit();
  return true;
})()`,
  shows: `document.querySelector('[role="alert"]')`,
};

/**
 * Money landing while Add money is open: every read of what landed from here on carries one more
 * deposit, as if it had just been sent from an exchange, and the picture waits for the next read
 * (every 10 seconds while Add money watches) and the landing it plays. It opens as the money
 * lands, so the picture is of the landing itself (Auni glad, within GLAD_MS of it), not of
 * whatever came after in the next 15 seconds.
 */
const LAND = `new Promise((landed) => {
  const real = window.fetch;
  window.fetch = async (input, init) => {
    const response = await real(input, init);
    if (!/\\/core\\/portfolio\\/deposits\\?/u.test(String(input instanceof Request ? input.url : input))) return response;
    const body = await response.json();
    body.deposits = [{ id: "shot-landed", symbol: "USDC", amount: "250", network: "Base", usdValue: "250", cash: "base" }, ...body.deposits];
    return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
  };
  let waited = 0;
  const watch = setInterval(() => {
    waited += 100;
    if (!document.querySelector("[data-landed]") && waited < 15_000) return;
    clearInterval(watch);
    landed(waited < 15_000);
  }, 100);
})`;

/**
 * Add money opened while core can't mark where its watch starts (restarting, say): every ask for
 * the mark fails, and the address shows all the same, the watch's line saying it's getting ready.
 */
const NO_MARK = `(async () => {
  const real = window.fetch;
  window.fetch = async (input, init) => {
    if (/\\/core\\/portfolio\\/deposits$/u.test(String(input instanceof Request ? input.url : input)))
      return new Response("{}", { status: 503 });
    return real(input, init);
  };
  document.querySelector('a[href*="fund="]').click();
  await new Promise((wait) => setTimeout(wait, 4_000));
  return true;
})()`;

/**
 * Withdraw's read of the cash coming back late, with two places money went before, as an owner
 * starts typing a new address before it lands: what they typed stays picked once it does.
 */
const LATE_PLACES = `(() => {
  const real = window.fetch;
  window.fetch = async (input, init) => {
    const response = await real(input, init);
    if (!/\\/core\\/withdrawals\\/cash$/u.test(String(input instanceof Request ? input.url : input))) return response;
    const body = await response.json();
    body.recent = [
      { address: "0x1111111111111111111111111111111111111111", network: "base", destination: "exchange", at: "2026-11-20T03:00:00Z" },
      { address: "0x3333333333333333333333333333333333333333", network: "arbitrum", destination: "wallet", at: "2026-11-12T03:00:00Z" },
    ];
    await new Promise((later) => setTimeout(later, 3_000));
    return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
  };
  return true;
})()`;

/** Types `value` into the field named `name`, as a person would, so the page's own state hears it. */
const FILL = (name: string, value: string) => `(() => {
  const field = document.querySelector(${JSON.stringify(`[name="${name}"]`)});
  if (!field) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${JSON.stringify(value)});
  field.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
})()`;

/** Waits a moment, as a page does between a person's taps. */
const PAUSE = (ms: number) => `new Promise((done) => setTimeout(() => done(true), ${ms}))`;

/**
 * Picks `words` from the open chat's own menu, which its title in the header opens (a menu opens
 * on a pointer going down, not a click), and says whether it was there.
 */
const FROM_CHAT_MENU = (words: string) => `(async () => {
  const menu = document.querySelector('header h1 button[aria-haspopup="menu"]');
  if (!menu) return false;
  menu.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
  await ${PAUSE(300)};
  const item = [...document.querySelectorAll('[role="menuitem"]')].find((el) =>
    (el.textContent ?? "").trim().startsWith(${JSON.stringify(words)}),
  );
  item?.click();
  await ${PAUSE(400)};
  return Boolean(item);
})()`;

/**
 * Toasts as a chat raises them, spread as a pointer over them spreads them: a pin that fails, and
 * an archive with its Undo, which leaves the chat. Neither reaches core (the archive is answered
 * here, the pin refused), so no later picture changes. Every read of the chats on this page then
 * says what the answer said, as core's would: the archived chat has left the list (the pin's
 * failure reads it again).
 */
const TOASTS: Opener = {
  does: `(async () => {
  const real = window.fetch;
  const answered = new Map();
  const json = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    if (url.pathname === "/core/threads" && (init?.method ?? "GET") === "GET") {
      const { threads, ...rest } = await (await real(input, init)).json();
      return json({ ...rest, threads: threads.map((row) => ({ ...row, ...answered.get(row.id) })) });
    }
    const id = /^\\/core\\/threads\\/([^/]+)$/u.exec(url.pathname)?.[1];
    if (!id || init?.method !== "PATCH") return real(input, init);
    const change = JSON.parse(init.body);
    if ("pinned" in change) return json({}, 503);
    // Core's rows say when a chat was archived, not whether.
    const { archived, ...rest } = change;
    const archivedAt = archived === undefined ? {} : { archivedAt: archived ? new Date().toISOString() : null };
    answered.set(id, { ...answered.get(id), ...rest, ...archivedAt });
    const { threads } = await (await real("/core/threads")).json();
    return json({ thread: { ...threads.find((row) => row.id === id), ...answered.get(id) } });
  };
  const done = (await ${FROM_CHAT_MENU("Pin")}) && (await ${FROM_CHAT_MENU("Archive")});
  document.querySelector("[data-sonner-toast]")?.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
  return done;
})()`,
  shows: `document.querySelectorAll("[data-sonner-toast]").length === 2 && document.querySelector('[data-sonner-toast][data-expanded="true"]')`,
};

/**
 * The first chat, as core lists them, free to pin, archive and delete, whose title is more than
 * its owner's first words (compared as title-echo.ts does): its id, or null.
 */
const TITLED_CHAT = `(async () => {
  const plain = (words) => words.toLocaleLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();
  const { threads } = await (await fetch("/core/threads")).json();
  for (const { id, title, archivedAt, pinnedAt, waiting, status, moving } of threads) {
    // Free to pin, archive and delete: nothing waiting on the owner, under way or landing.
    const landing = moving && moving.done + moving.failed < moving.total;
    if (archivedAt || pinnedAt || waiting || status === "running" || landing) continue;
    const { messages } = await (await fetch("/core/threads/" + id + "/messages")).json();
    const first = messages.find((message) => message.role === "user");
    const words = (first?.parts ?? []).filter((part) => part.type === "text").map((part) => part.text).join(" ");
    if (title && !plain(words).startsWith(plain(title))) return id;
  }
  return null;
})()`;

/** Delete from the chat's menu: the confirm, Cancel holding the focus. */
const CONFIRM_DELETE: Opener = {
  does: FROM_CHAT_MENU("Delete"),
  shows: `document.querySelector('[role="alertdialog"]')`,
};

/**
 * Every page from here on whose address says `shot-hold=<path>,<path>...` never hears back from
 * core's reads of those paths, so it shows what it draws while they first load; others are
 * untouched.
 */
const HOLD_CORE_READS = `(() => {
  const held = new URLSearchParams(location.search).get("shot-hold");
  if (!held) return;
  const paths = new Set(held.split(",").map((path) => "/core/" + path));
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    return paths.has(url.pathname) ? new Promise(() => {}) : real(input, init);
  };
})()`;

/**
 * Every screen, into `out`, as an owner whose system is set to `look` sees it. Each look gets a
 * demo and a browser of its own, since looking changes what a screen shows next (a row that
 * was new, a chat that was unread): both looks picture the same owner at the same moment.
 */
async function shoot(look: ShotLook, out: ShotFolder): Promise<void> {
  await withDemo(look, [], async (page, { origin, href }) => {
    // A browser that isn't this one: unpaired, and then with the link this one already spent.
    await withBrowser(
      look,
      async (stranger) => {
        await take(stranger, out, "pairing-unpaired", fromAnother(`${origin}/app`), "top");
        await take(stranger, out, "pairing-link-used", fromAnother(href), "top");
      },
      PHONE_HOSTS,
    );
    // Auni can be still starting, its database down, or open only through Tailscale.
    for (const [name, answer] of Object.entries(CORE_ANSWERS)) {
      await withBrowser(
        look,
        async (waiting) => {
          await waiting.beforeEachPage(answerCore(answer));
          await take(
            waiting,
            out,
            name,
            name === "gate-database"
              ? fromAnother(`${origin}/app`)
              : fromPhone(`${origin}/app`, PHONE_AT[name]),
            "top",
            name === "gate-opening" || name === "gate-starting" ? OPENED : undefined,
          );
        },
        PHONE_HOSTS,
      );
    }
    const core = <T>(path: string) =>
      page.evaluate<T>(`fetch("/core/${path}").then((response) => response.json())`);
    const { threads } = await core<{
      threads: { id: string; title: string | null; actMode: string }[];
    }>("threads");

    await take(page, out, "money", `${origin}/app`, "top");
    // Money as a link to its largest take leaves it (one of one thing, which opens nothing: its
    // row is its chat), then with the largest of several opened up, and a move's receipt open
    // over it.
    const { takes } = await core<{ takes: { threadId: string; holdings: unknown[] }[] }>("takes");
    if (takes[0])
      await take(page, out, "money-take", `${origin}/app?take=${takes[0].threadId}`, "top");
    // And the largest holding more than one thing, each with what it made.
    const mixed = takes.find(({ holdings }) => holdings.length > 1);
    if (mixed)
      await take(page, out, "money-take-mixed", `${origin}/app?take=${mixed.threadId}`, "top");
    await take(page, out, "money-receipt", `${origin}/app`, "top", OPEN_RECEIPT, { once: true });
    await take(page, out, "apps", `${origin}/app/apps`, "top");
    // One sheet for each state an app the owner acts through is in: with money there, needing a
    // key, and what its switch says when pressed (the question, or why it must stay on).
    const { apps } = await core<{
      apps: {
        id: string;
        canSwitch: boolean;
        inUse: boolean;
        jobs: string[];
        needs: string[];
        stays: string | null;
        account: { usd: string | null } | null;
      }[];
    }>("apps");
    const yours = apps.filter((app) => app.canSwitch);
    const holds = (app: (typeof yours)[number]) => Number(app.account?.usd ?? 0) > 0;
    const sheet = (id: string) => `${origin}/app/apps?app=${id}`;
    // Turning an app off is the quiet words at its sheet's foot.
    const SWITCH: Opener = {
      does: `(() => {
        const off = document.querySelector('[data-testid="app-turn-off"]');
        return off ? (off.click(), true) : false;
      })()`,
      shows: `document.querySelector('[data-testid="app-switch-question"], [data-testid="app-switch-refused"]')`,
    };
    const stays = yours.find((app) => holds(app) && app.stays);
    const leaves = yours.find((app) => holds(app) && !app.stays && app.needs.length === 0);
    const needs = yours.find((app) => !app.account && app.needs.length > 0);
    if (stays) {
      await take(page, out, "app-with-money", sheet(stays.id), "top");
      await take(page, out, "app-stays-on", sheet(stays.id), "end", SWITCH);
    }
    if (leaves) await take(page, out, "app-turn-off", sheet(leaves.id), "end", SWITCH);
    if (needs) await take(page, out, "app-needs-a-key", sheet(needs.id), "top");
    // One with money there that still waits for its keys.
    const waits = yours.find((app) => holds(app) && app.needs.length > 0);
    if (waits) await take(page, out, "app-with-money-needs-keys", sheet(waits.id), "top");
    // One Auni itself runs on, the one that does the most jobs: each job as a scene.
    const [runsOn] = apps
      .filter((app) => !app.canSwitch && app.inUse)
      .toSorted((a, b) => b.jobs.length - a.jobs.length);
    if (runsOn) await take(page, out, "app-auni-runs-on", sheet(runsOn.id), "top");
    // A problem the owner reports themselves, as it opens from an app's sheet.
    if (leaves)
      await take(
        page,
        out,
        "report-a-problem",
        `${origin}/app/apps?report=app:${leaves.id}`,
        "top",
      );
    await take(page, out, "new-chat", `${origin}/app/new`, "top");
    // Its box's AI picker, and what the take may spend: Auto's budget, then Auto held on.
    const fresh = `${origin}/app/new`;
    await take(page, out, "new-chat-picker", fresh, "top", AI_PICKER, { once: true });
    await take(page, out, "new-chat-spending", fresh, "top", SPENDING, { once: true });
    await take(page, out, "new-chat-auto", fresh, "top", AUTO_ON, { once: true });
    // Settings: a phone's list of its panes, then each pane.
    await take(page, out, "settings", `${origin}/app?settings=open`, "top", undefined, {
      only: "phone",
    });
    for (const section of ["you", "ai", "wallet", "devices", "health"])
      await take(page, out, `settings-${section}`, `${origin}/app?settings=${section}`, "top");
    // A link from before the panes were folded lands on the setting it named, opened up and
    // scrolled to: the run stops if Networks never comes into view.
    await take(page, out, "settings-old-network-link", `${origin}/app?settings=network`, "top", {
      does: "true",
      shows: `(() => {
        const at = document.getElementById("setting-networks")?.getBoundingClientRect();
        return at && at.top >= 0 && at.top < innerHeight;
      })()`,
    });
    for (const thread of threads.toReversed()) {
      const name = slug(thread.title ?? thread.id);
      await take(page, out, `chat-${name}`, `${origin}/app/chat/${thread.id}`, "end");
    }
    // The states between screens. The take that holds the most is the one to open up.
    const busiest =
      threads.find((thread) => /long bitcoin/iu.test(thread.title ?? "")) ?? threads[0];
    await take(page, out, "search", `${origin}/app`, "top", SEARCH, { once: true });
    await take(page, out, "search-typed", `${origin}/app`, "top", SEARCH_TYPED, { once: true });
    // A chat's box: its AI picker, and a chat on Auto offered a bigger budget.
    const chat = (thread: { id: string }) => `${origin}/app/chat/${thread.id}`;
    if (busiest)
      await take(page, out, "composer-picker", chat(busiest), "end", AI_PICKER, { once: true });
    const auto = threads.find((thread) => thread.actMode === "within_limits");
    if (auto)
      await take(page, out, "composer-auto", chat(auto), "end", AUTO_RAISED, { once: true });
    // Details stay open on this device once opened: shut them, so every chat pictured after
    // these opens as an owner's first does.
    await page.evaluate(`localStorage.removeItem("auni:details-open")`);
    await take(page, out, "needs-you", `${origin}/app/needs-you`, "top");
    await take(page, out, "chats", `${origin}/app/chats`, "top", undefined, { only: "phone" });
    const more: Opener = {
      does: PRESS("More"),
      shows: `document.querySelector('[role="dialog"]')`,
    };
    await take(page, out, "phone-more", `${origin}/app`, "top", more, {
      only: "phone",
      once: true,
    });
    // A dead link, as one opened from outside Auni meets it: nothing of Auni's to go back to.
    await take(page, out, "page-not-found", `${origin}/app/nothing-here`, "top", undefined, {
      fresh: true,
    });
    // The sidebar hidden, as its toggle leaves it on this device: shown again straight after.
    await take(page, out, "sidebar-hidden", `${origin}/app/new`, "top", HIDE_SIDEBAR, {
      only: "desktop",
      once: true,
    });
    await page.evaluate(`document.querySelector('[aria-label="Show sidebar"]')?.click()`);
    // Toasts and a delete's confirm, from the menu in a chat's bar: the first chat whose title
    // isn't only its owner's first words, since a bar holds such a title (and its menu) back
    // while those words show.
    const titled = await page.evaluate<string | null>(TITLED_CHAT);
    if (titled) {
      const chat = `${origin}/app/chat/${titled}`;
      // Archived from its own menu, the chat is left for where the owner goes next: that page
      // from its top.
      await take(page, out, "toasts", chat, "top", TOASTS, { once: true });
      await take(page, out, "confirm-delete", chat, "end", CONFIRM_DELETE, { once: true });
    }
    // A chat and its list while they first load, in the chat the demo opens first.
    const first = threads[0];
    if (first) {
      const chat = `${origin}/app/chat/${first.id}`;
      await page.beforeEachPage(HOLD_CORE_READS);
      const held = `threads,threads/${first.id}/messages`;
      await take(page, out, "first-load", `${chat}?shot-hold=${held}`, "top", undefined, {
        once: true,
      });
    }
    // A message that may not have reached Auni, in a chat no later picture opens.
    const quiet = threads.find((thread) => /nvidia/iu.test(thread.title ?? ""));
    if (quiet)
      await take(
        page,
        out,
        "send-unconfirmed",
        `${origin}/app/chat/${quiet.id}`,
        "end",
        SEND_UNCONFIRMED,
        {
          once: true,
        },
      );
    // A turn's steps opened, in a chat whose answer looked a few things up before it spoke (its
    // chat-... picture shows them folded to one line).
    const looked = threads.find((thread) => /story with sol/iu.test(thread.title ?? ""));
    if (looked)
      await take(page, out, "work-open", `${origin}/app/chat/${looked.id}`, "end", OPEN_WORK);
    // Money in and out: Add money, for a card and as money lands, Withdraw and its review, and
    // the wallet's keys, asked for and shown. Each is opened in the sheet on top, and pictured
    // once what it opened shows.
    const once = { once: true } as const;
    const onTop = (words: string) =>
      `[...document.querySelectorAll('[role="dialog"]')].at(-1)?.textContent.includes(${JSON.stringify(words)})`;
    const wallet = `${origin}/app?settings=wallet`;
    const KEYS = `(async () => { ${PRESS("Private keys")}; await ${PAUSE(800)}; return true; })()`;
    const SHOWN = `(async () => { await ${KEYS}; ${PRESS("Show")}; await ${PAUSE(1_500)}; return true; })()`;
    const shots: readonly [string, string, Opener | undefined][] = [
      ["add-money", `${origin}/app?fund=open`, undefined],
      [
        "add-money-solana",
        `${origin}/app?fund=open`,
        {
          does: PICK("Network to send on", "Solana"),
          shows: `document.querySelector('[role="dialog"] [data-networks="solana"][aria-haspopup="menu"]')`,
        },
      ],
      ["add-money-for-a-card", `${origin}/app?fund=50-base`, undefined],
      [
        "add-money-no-mark",
        `${origin}/app`,
        { does: NO_MARK, shows: onTop("Getting ready to watch for your transfer") },
      ],
      [
        "add-money-landed",
        `${origin}/app?fund=open`,
        { does: LAND, shows: `document.querySelector('[data-landed] [data-mood="glad"]')` },
      ],
      ["withdraw", `${origin}/app`, { does: PRESS("Withdraw"), shows: onTop("Withdraw") }],
      [
        "withdraw-over-limit",
        `${origin}/app`,
        {
          // With an address in, so the amount is all that keeps Review off.
          does: `(async () => {
            ${PRESS("Withdraw")};
            await ${PAUSE(800)};
            ${FILL("amount", "6000")};
            ${FILL("address", "0x8ba1f109551bD432803012645Ac136ddd64DBA72")};
            await ${PAUSE(300)};
            return true;
          })()`,
          shows: onTop("One withdrawal on"),
        },
      ],
      [
        "withdraw-review",
        `${origin}/app`,
        {
          does: `(async () => {
            ${PRESS("Withdraw")};
            await ${PAUSE(800)};
            ${FILL("amount", "120")};
            ${FILL("address", "0x8ba1f109551bD432803012645Ac136ddd64DBA72")};
            await ${PAUSE(300)};
            await ${PICK("Network it's on", "Monad")};
            await ${PAUSE(300)};
            ${PRESS("Review")};
            await ${PAUSE(2_500)};
            return true;
          })()`,
          shows: onTop("Hold to withdraw"),
        },
      ],
      [
        "withdraw-new-address",
        `${origin}/app`,
        {
          does: `(async () => {
            ${LATE_PLACES};
            ${PRESS("Withdraw")};
            await ${PAUSE(500)};
            ${FILL("amount", "20")};
            ${FILL("address", "0x2222222222222222222222222222222222222222")};
            await ${PAUSE(300)};
            await ${PICK("Network it's on", "Monad")};
            await ${PAUSE(4_000)};
            return true;
          })()`,
          // With an address in, the places are behind its (x): the field holds one control.
          shows: `document.querySelector('[role="dialog"] [data-address]')`,
        },
      ],
      ["wallet-keys", wallet, { does: KEYS, shows: onTop("Anyone with this can take") }],
      // The key just shown, its minute full; then a few seconds on, the ring running down.
      [
        "wallet-keys-shown",
        wallet,
        { does: SHOWN, shows: `document.querySelector('[role="dialog"] [data-key-shown]')` },
      ],
      [
        "wallet-keys-revealed",
        wallet,
        {
          does: `(async () => { await ${SHOWN}; await ${PAUSE(6_000)}; return true; })()`,
          shows: `document.querySelector('[role="dialog"] [data-key-shown]')`,
        },
      ],
    ];
    for (const [name, url, opener] of shots) await take(page, out, name, url, "top", opener, once);
    // A waiting card's details, opened from its caption, as the sheet grows upward to show them.
    const closing = threads.find((thread) => /close my bitcoin long/iu.test(thread.title ?? ""));
    if (closing)
      await take(
        page,
        out,
        "chat-details-open",
        `${origin}/app/chat/${closing.id}`,
        "end",
        {
          does: `(() => {
          const face = document.querySelector('[data-money-dock] [data-sheet] button[aria-expanded="false"]');
          face?.click();
          return face !== null;
        })()`,
          shows: `document.querySelector('[data-money-dock] [data-sheet] button[aria-expanded="true"]')`,
        },
        { once: true },
      );
    // The README's one take, from its card to Money: Double down on AI waits on its sheet (its
    // chat-... picture); the owner holds it until it fills and lets go, it folds into its receipt,
    // and Money holds it as a take. Late, as it changes Money for every picture after it.
    const story = threads.find((thread) => /double down on ai/iu.test(thread.title ?? ""));
    if (story && (!ONLY || ONLY.test("readme-allowed") || ONLY.test("readme-money"))) {
      const chat = `${origin}/app/chat/${story.id}`;
      await page.open(chat);
      await page.until(`document.querySelector("[data-money-dock] [data-pill]")`, 10_000);
      // A sheet takes no press for its first half second.
      await sleep(800);
      await page.evaluate(HOLD);
      await page.until(
        `document.querySelector("[data-receipt]")?.textContent.includes("Bought Nvidia and Tesla")`,
        60_000,
      );
      // The README shows this one on a phone alone, as step 2 of three phone pictures: what
      // the README shows is what is taken, with no desktop beside it to shrink the receipt.
      await take(page, out, "readme-allowed", chat, "end", undefined, { only: "phone" });
      // Money as a newcomer meets it and the README shows it, one window at each width.
      await take(
        page,
        out,
        "readme-money",
        `${origin}/app?take=${story.id}`,
        "here",
        README_MONEY,
        {
          once: true,
        },
      );
    }
    // A turn at work ("Working for", the thought it began on, the step under way with its shine,
    // held there), and one that fails, with the banner it pins over the chat. Late, as each adds
    // a turn to that chat and moves its row.
    if (looked && (!ONLY || ONLY.test("chat-working") || ONLY.test("chat-failed"))) {
      const chat = `${origin}/app/chat/${looked.id}`;
      await page.beforeEachPage(LIVE_AS_TOLD);
      await take(page, out, "chat-working", chat, "end", AT_WORK, { once: true });
      await take(page, out, "chat-failed", chat, "end", TURN_FAILS, { once: true });
    }
    if (busiest) {
      const chat = `${origin}/app/chat/${busiest.id}`;
      // A wide screen opens the card beside the chat by itself; a phone opens it as a sheet.
      const details: Opener = {
        does: `(() => {
  const toggle = [...document.querySelectorAll('[aria-label="Show details"]')].find(
    (el) => el.getClientRects().length > 0,
  );
  toggle?.click();
  return true;
})()`,
        shows: `document.querySelector('[aria-label="Hide details"]')`,
      };
      // At the chat's end, where opening a chat lands: its latest answer, Auni by it, beside the
      // details (from its top, an older answer looked like the last, with no Auni by it).
      await take(page, out, "thread-details", chat, "end", details, {
        once: true,
      });
    }
    // The ask for a star, under the Apps page's apps once a page has sat idle half a minute
    // (components/star). Last, as it clears the tab's note that it asked already from every page
    // after it.
    if (!ONLY || ONLY.test("star-prompt")) {
      await page.beforeEachPage(
        `try { sessionStorage.removeItem("auni:star-prompt:asked") } catch {}`,
      );
      await take(
        page,
        out,
        "star-prompt",
        `${origin}/app/apps`,
        "top",
        { does: PAUSE(31_000), shows: `document.querySelector("[data-star-ask]")` },
        { once: true },
      );
    }
  });
}

/**
 * First run, as a new owner meets it (`auni demo --first-run`): their first take's question (and
 * what it says when both answers to its start are lost), as one who made a wallet already sees it
 * and as one with none yet does (`--no-wallet`, with the dialog to bring one), and, with their AI
 * not yet signed in (`--signed-out`), its ask for one and the sign-in it starts.
 */
async function shootFirstRun(look: ShotLook, out: ShotFolder): Promise<void> {
  for (const flags of [[], ["--no-wallet"], ["--signed-out"]]) {
    await withDemo(look, ["--first-run", ...flags], async (page, { origin }) => {
      const url = `${origin}/app/new`;
      if (flags.includes("--no-wallet")) {
        await take(page, out, "first-run-no-wallet", url, "top");
        await take(page, out, "first-run-bring-wallet", url, "top", BRING_WALLET, {
          once: true,
        });
      } else if (flags.includes("--signed-out")) {
        await take(page, out, "first-run-pick-your-ai", url, "top");
        await take(page, out, "first-run-signing-in", url, "top", SIGN_IN, { once: true });
      } else {
        await take(page, out, "first-run", url, "top");
        await take(page, out, "first-run-start-lost", url, "top", START_LOST, { once: true });
      }
    });
  }
}

using scratch = mkdtempDisposableSync(join(tmpdir(), "auni-shots-"));
try {
  for (const look of LOOKS) {
    const out = openShotFolder(shotLookDir(OUT, look), { prune: !ONLY });
    await shoot(look, out);
    if (!ONLY || ONLY.test("first-run")) await shootFirstRun(look, out);
    interrupt.signal.throwIfAborted();
    out.finish();
  }
  console.log(`\nThe demo's screens are in ${OUT}`);
} catch (error) {
  if (!interrupt.signal.aborted) throw error;
  process.exitCode = interrupt.signal.reason;
}

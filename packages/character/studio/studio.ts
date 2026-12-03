// The studio: every mood, reaction and transition of the live engine on one page, for the owner
// and the judges. Built into one standalone file by scripts/studio.ts.
import {
  Character,
  MOODS,
  MOOD_WORDS,
  mountAuni,
  pageClock,
  type Mood,
  type MountedAuni,
  type Reaction,
} from "../src/index.ts";
import { freshUi, pillWords, playTurn, TURN_LENGTH, type TurnUi, type Variant } from "./turn.ts";

const $ = <T extends HTMLElement | SVGSVGElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const button = (text: string, onClick: () => void, pressed?: boolean) => {
  const element = document.createElement("button");
  element.textContent = text;
  if (pressed !== undefined) element.setAttribute("aria-pressed", String(pressed));
  element.addEventListener("click", onClick);
  return element;
};

// The frame's cost, measured around every Auni on the page's one clock.
let started = 0;
const costs: number[] = [];
pageClock().subscribe({ frame: () => void (started = performance.now()) });

let mounts = 0;
const light: MountedAuni[] = [];
const all: MountedAuni[] = [];
function live(
  svg: SVGSVGElement,
  size: number,
  { dark = false, follows = false } = {},
): MountedAuni {
  mounts += 1;
  const character = new Character({ seed: 7 + mounts, size });
  const mounted = mountAuni(svg, character, {
    size,
    follows,
    id: `s${mounts}`,
    palette: dark ? "dark" : "light",
  });
  if (!dark) light.push(mounted);
  all.push(mounted);
  return mounted;
}

const hero = live($<SVGSVGElement>("hero"), 260, { follows: true });
live($<SVGSVGElement>("mark"), 20);
const SIZES = [16, 20, 24, 32, 40, 48, 56, 64, 72, 96];
for (const [row, dark] of [
  ["sizes", false],
  ["darkSizes", true],
] as const)
  for (const size of SIZES) {
    const figure = document.createElement("figure");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    const caption = document.createElement("figcaption");
    caption.textContent = `${size}`;
    figure.append(svg, caption);
    $(row).append(figure);
    live(svg, size, { dark });
  }

pageClock().subscribe({
  frame() {
    costs.push(performance.now() - started);
    if (costs.length < 120) return;
    const sorted = [...costs].sort((a, b) => a - b);
    const mean = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
    $("perf").textContent =
      `${all.length} Aunis on one clock: ${mean.toFixed(2)} ms a frame on average, ${sorted[Math.floor(sorted.length * 0.95)]!.toFixed(2)} ms at the 95th percentile`;
    costs.length = 0;
  },
});

// ------------------------------------------------------------------------------------ moods
let intensity = 1;
let mood: Mood = "idle";
const moodButtons = new Map<Mood, HTMLButtonElement>();

function setMood(next: Mood, options: { task?: "read" | "do"; intensity?: number } = {}): void {
  mood = next;
  for (const mounted of all) mounted.character.setMood(next, { intensity, ...options });
  for (const [name, element] of moodButtons)
    element.setAttribute("aria-pressed", String(name === next));
  $("moodName").textContent = MOOD_WORDS[next];
}

for (const name of MOODS) {
  const element = button(
    name[0]!.toUpperCase() + name.slice(1),
    () => (stopTurn(), setMood(name)),
    name === "idle",
  );
  moodButtons.set(name, element);
  $("moods").append(element);
}
// The moods' own clock: glad returns to idle by itself, and dozing and waking change it too.
pageClock().subscribe({
  frame() {
    const now = hero.character.mood;
    if (now !== mood) {
      mood = now;
      for (const [name, element] of moodButtons)
        element.setAttribute("aria-pressed", String(name === now));
      $("moodName").textContent = MOOD_WORDS[now];
    }
  },
});

const slider = $<HTMLInputElement>("intensity");
slider.addEventListener("input", () => {
  intensity = Number(slider.value);
  $("intensityOut").textContent = intensity.toFixed(2);
  for (const mounted of all) mounted.character.setIntensity(intensity);
});

const REACTIONS: [Reaction, string][] = [
  ["nod", "Nod"],
  ["hop", "Hop"],
  ["perk", "Perk"],
  ["flinch", "Flinch"],
  ["shake", "Shake"],
  ["sigh", "Sigh"],
  ["wink", "Wink"],
  ["lookAround", "Look around"],
];
for (const [kind, text] of REACTIONS)
  $("reactions").append(
    button(text, () => all.forEach((mounted) => mounted.character.react(kind))),
  );

const later = (ms: number, run: () => void) => window.setTimeout(run, ms);
$("moments").append(
  button("The opening", () => {
    stopTurn();
    for (const mounted of all) mounted.character.snapTo("asleep");
    later(800, () => all.forEach((mounted) => mounted.character.wake()));
    later(2000, () => setMood("thinking", { intensity: 0.5 }));
    later(4200, () => setMood("idle"));
  }),
  button("Doze off", () => (stopTurn(), setMood("asleep"))),
  button("Wake", () => all.forEach((mounted) => mounted.character.wake())),
  button("A new step", () => setMood("working", { task: "do" })),
  button("A block lands", () => all.forEach((mounted) => mounted.character.streamed())),
  button("A second card", () => setMood("waiting")),
);

// ------------------------------------------------------------------------------- the toggles
const theme = $("theme");
theme.addEventListener("click", () => {
  const dark = theme.getAttribute("aria-pressed") !== "true";
  theme.setAttribute("aria-pressed", String(dark));
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  for (const mounted of light) mounted.update({ palette: dark ? "dark" : "light" });
});
const reduce = $("reduce");
reduce.addEventListener("click", () => {
  const on = reduce.getAttribute("aria-pressed") !== "true";
  reduce.setAttribute("aria-pressed", String(on));
  for (const mounted of all) mounted.character.setReducedMotion(on);
});
const follow = $("follow");
follow.addEventListener("click", () => {
  const on = follow.getAttribute("aria-pressed") !== "true";
  follow.setAttribute("aria-pressed", String(on));
  hero.update({ follows: on });
});

// ------------------------------------------------------------------------------------ the hold
/** A pill the owner presses: it fills in 500 ms, and Auni holds its breath with them. */
function holdable(
  pill: HTMLElement,
  fill: HTMLElement,
  text: HTMLElement,
  words: { rest: string; armed: string; doing: string },
  onCommit: () => void,
): void {
  let p = 0;
  let pressed = false;
  let sending = false;
  let last = 0;
  const frame = (time: number) => {
    if (sending) return;
    const dt = last ? time - last : 16;
    last = time;
    p = pressed ? Math.min(1, p + dt / 500) : Math.max(0, p - dt / 300);
    fill.style.width = `${p * 100}%`;
    text.textContent = pressed && p >= 1 ? words.armed : words.rest;
    const box = pill.getBoundingClientRect();
    for (const mounted of all) mounted.hold(p, box);
    if (pressed || p > 0) requestAnimationFrame(frame);
    else last = 0;
  };
  pill.addEventListener("pointerdown", (event) => {
    if (sending) return;
    pressed = true;
    pill.setPointerCapture(event.pointerId);
    last = 0;
    requestAnimationFrame(frame);
  });
  const up = () => {
    if (!pressed) return;
    pressed = false;
    const full = p >= 1;
    for (const mounted of all) mounted.character.release();
    if (!full) return;
    // Sent: the pill stays full of light and says so until the move lands.
    sending = true;
    p = 0;
    last = 0;
    fill.style.width = "100%";
    text.textContent = words.doing;
    later(SENDING, () => {
      sending = false;
      fill.style.width = "0%";
      text.textContent = words.rest;
      for (const mounted of all) mounted.hold(0);
    });
    onCommit();
  };
  pill.addEventListener("pointerup", up);
  pill.addEventListener("pointercancel", up);
}

/** How long a held move takes to land here. */
const SENDING = 900;
const commit = () => {
  setMood("working", { task: "do" });
  later(SENDING, () => setMood("glad"));
};
const BUY = { rest: "Hold to buy", armed: "Let go to buy", doing: "Buying" };
holdable($("pill"), $("fill"), $("pillText"), BUY, () => {
  stopTurn();
  ui.card = false;
  ui.done = "Bought Nvidia and Tesla";
  ui.line = "Done. Nvidia carries most, Tesla is the long shot.";
  render();
  commit();
});
holdable(
  $("pill2"),
  $("fill2"),
  $("pillText2"),
  { rest: "Hold to allow", armed: "Let go to allow", doing: "Allowing" },
  commit,
);
$("decline").addEventListener("click", () => {
  stopTurn();
  ui.card = false;
  ui.line = "Declined. Nothing moved.";
  render();
  setMood("idle");
});

// ------------------------------------------------------------------------------ the turn
let ui: TurnUi = freshUi();
let playing: { variant: Variant; start: number; at: number } | null = null;

function render(): void {
  $("me").hidden = !ui.sent;
  $("line").hidden = !ui.line;
  $("lineText").textContent = ui.line;
  $("card").hidden = !ui.card;
  if (playing) $("fill").style.width = `${ui.fill * 100}%`;
  $("pillText").textContent = pillWords(ui);
  $("done").hidden = !ui.done;
  $("done").textContent = ui.done;
  const box = $("box");
  box.textContent = ui.typed || "What's your take?";
  box.classList.toggle("typing", Boolean(ui.typed));
}

function stopTurn(): void {
  playing = null;
}

function tick(time: number): void {
  if (!playing) return;
  const at = time - playing.start;
  playTurn(
    playing.variant,
    260,
    all.map((mounted) => mounted.character),
    ui,
    playing.at,
    at,
  );
  playing.at = at;
  render();
  if (at < TURN_LENGTH[playing.variant]) requestAnimationFrame(tick);
  else playing = null;
}

for (const element of document.querySelectorAll<HTMLButtonElement>("[data-variant]"))
  element.addEventListener("click", () => {
    ui = freshUi();
    render();
    playing = { variant: element.dataset.variant as Variant, start: performance.now(), at: -1 };
    requestAnimationFrame(tick);
  });

render();

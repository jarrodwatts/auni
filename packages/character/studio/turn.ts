import type { Character, Rect } from "../src/character.ts";
import { Random } from "../src/random.ts";

/**
 * The reference turn (the motion bible, section 12): the owner types a take, Auni thinks, reads,
 * drafts, answers, a card docks, the owner holds Allow, and the move lands. The studio's "Play a
 * turn" and the recorder's full-turn clip both play this, so what the judges watch is what the
 * owner sees. Variants: let go early then Decline, and a turn that fails then is retried.
 */
export type Variant = "landed" | "relief" | "failed";

export const TURN_LENGTH: Record<Variant, number> = {
  landed: 19_000,
  relief: 17_000,
  failed: 15_000,
};

/** What the page around Auni shows at a moment of the turn. */
export interface TurnUi {
  /** The agent's line under the owner's message. */
  line: string;
  /** The owner's words so far, in the box. */
  typed: string;
  sent: boolean;
  card: boolean;
  /** The hold pill's fill, 0..1. */
  fill: number;
  pressed: boolean;
  /** Let go at full: the move is on its way, and the pill, full of light, says so. */
  sending: boolean;
  done: string;
}

/** What the pill says: held, let go to buy at full, and buying once let go. */
export const pillWords = (ui: TurnUi): string =>
  ui.sending ? "Buying" : ui.pressed && ui.fill >= 1 ? "Let go to buy" : "Hold to buy";

export const freshUi = (): TurnUi => ({
  line: "",
  typed: "",
  sent: false,
  card: false,
  fill: 0,
  pressed: false,
  sending: false,
  done: "",
});

/** Where things are around the hero, in CSS px from its centre, for a hero `size` px across. */
export function layout(size: number): { composer: Rect; pill: Rect } {
  return {
    composer: { left: -size * 0.8, top: size * 0.98, width: size * 1.7, height: 40 },
    pill: { left: size * 0.12, top: size * 0.62, width: size * 1.05, height: 44 },
  };
}

const WORDS = "I think the AI buildout has years to run. Double down?";

interface Beat {
  readonly at: number;
  run(aunis: readonly Character[], ui: TurnUi): void;
}

/** The owner's keystrokes: a caret position (0..1 across, line) for each, typed in bursts. */
function keystrokes(): { at: number; chars: number; across: number; line: number }[] {
  const rng = new Random(11);
  const keys: { at: number; chars: number; across: number; line: number }[] = [];
  let at = 120;
  let chars = 0;
  while (at < 2350 && chars < WORDS.length) {
    chars += 1;
    // A line wraps at 1600 ms: the caret jumps back to the left a line down.
    const line = at >= 1600 ? 1 : 0;
    const across = line === 0 ? Math.min(1, at / 1600) : (at - 1600) / 2400;
    keys.push({ at, chars, across, line });
    at += rng.chance(0.12) ? rng.uniform(260, 420) : rng.uniform(70, 140);
  }
  return keys;
}

/** The beats of the turn, in time order. */
function turnBeats(variant: Variant, size: number): readonly Beat[] {
  const { composer, pill } = layout(size);
  const all = (run: (auni: Character) => void) => (aunis: readonly Character[]) =>
    aunis.forEach(run);
  const caret = (across: number, line: number) => ({
    x: composer.left + 24 + across * (composer.width - 48),
    y: composer.top + 12 + line * 16,
  });
  const beats: Beat[] = [
    {
      at: 0,
      run: (aunis, ui) => {
        ui.line = "";
        all((a) => (a.lookAt(caret(0, 0)), a.setMood("listening")))(aunis);
      },
    },
    ...keystrokes().map(({ at, chars, across, line }): Beat => ({
      at,
      run: (aunis, ui) => {
        ui.typed = WORDS.slice(0, chars);
        all((a) => (a.input(), a.lookAt(caret(across, line))))(aunis);
      },
    })),
    {
      at: 2400,
      run: (aunis, ui) => {
        ui.sent = true;
        ui.typed = "";
        ui.line = "Thinking";
        all((a) => (a.lookAt(null), a.setMood("thinking")))(aunis);
      },
    },
    {
      at: 4600,
      run: (aunis, ui) => (
        (ui.line = "Reading Nvidia's filings"),
        all((a) => a.setMood("working", { task: "read" }))(aunis)
      ),
    },
  ];
  if (variant === "failed") {
    beats.push(
      {
        at: 7600,
        run: (aunis, ui) => (
          (ui.line = "That didn't go through"),
          all((a) => a.setMood("sorry"))(aunis)
        ),
      },
      {
        at: 12_000,
        run: (aunis, ui) => ((ui.line = "Trying again"), all((a) => a.setMood("idle"))(aunis)),
      },
      {
        at: 13_200,
        run: (aunis, ui) => ((ui.line = "Thinking"), all((a) => a.setMood("thinking"))(aunis)),
      },
    );
    return beats;
  }
  beats.push(
    {
      at: 7600,
      run: (aunis, ui) => (
        (ui.line = "Drafting the order"),
        all((a) => a.setMood("working", { task: "do" }))(aunis)
      ),
    },
    {
      at: 9400,
      run: (aunis, ui) => (
        (ui.line = "Chips are the surest part, so Nvidia carries most."),
        all((a) => a.setMood("idle"))(aunis)
      ),
    },
    { at: 9800, run: all((a) => a.streamed()) },
    { at: 11_000, run: all((a) => a.streamed()) },
    {
      at: 11_600,
      run: (aunis, ui) => {
        ui.card = true;
        all(
          (a) => (
            a.lookAt({ x: pill.left + pill.width / 2, y: pill.top + pill.height / 2 }),
            a.setMood("waiting")
          ),
        )(aunis);
      },
    },
    { at: 13_400, run: (aunis, ui) => ((ui.pressed = true), all((a) => a.input())(aunis)) },
  );
  if (variant === "landed") {
    beats.push(
      {
        at: 14_300,
        run: (aunis, ui) => {
          ui.pressed = false;
          ui.sending = true;
          ui.line = "Buying Nvidia and Tesla";
          all((a) => (a.release(), a.lookAt(null), a.setMood("working", { task: "do" })))(aunis);
        },
      },
      {
        at: 15_200,
        run: (aunis, ui) => {
          ui.card = false;
          ui.sending = false;
          ui.done = "Bought Nvidia and Tesla";
          ui.line = "Done. Nvidia carries most, Tesla is the long shot.";
          all((a) => a.setMood("glad"))(aunis);
        },
      },
    );
  } else {
    beats.push(
      { at: 13_700, run: (aunis, ui) => ((ui.pressed = false), all((a) => a.release())(aunis)) },
      {
        at: 15_000,
        run: (aunis, ui) => {
          ui.card = false;
          ui.line = "Declined. Nothing moved.";
          all((a) => (a.lookAt(null), a.setMood("idle")))(aunis);
        },
      },
    );
  }
  return beats;
}

/** The pill's fill at `ms`: it follows the finger, and drains when let go early. */
function fillAt(variant: Variant, ms: number): number {
  if (variant === "failed") return 0;
  if (variant === "landed") {
    if (ms < 13_400 || ms >= 14_300) return ms >= 14_300 && ms < 15_200 ? 1 : 0;
    return Math.min(1, (ms - 13_400) / 500);
  }
  if (ms < 13_400) return 0;
  if (ms < 13_700) return (ms - 13_400) / 500;
  return Math.max(0, 0.6 - (ms - 13_700) / 400);
}

/**
 * Plays the turn from `from` to `to` ms for `aunis`: every beat in between, and the hold's fill
 * each frame.
 */
export function playTurn(
  variant: Variant,
  size: number,
  aunis: readonly Character[],
  ui: TurnUi,
  from: number,
  to: number,
): void {
  for (const beat of turnBeats(variant, size))
    if (beat.at >= from && beat.at < to) beat.run(aunis, ui);
  ui.fill = fillAt(variant, to);
  const { pill } = layout(size);
  if (ui.pressed) for (const auni of aunis) auni.hold(ui.fill, pill);
  else if (ui.fill === 0) for (const auni of aunis) auni.hold(0);
}

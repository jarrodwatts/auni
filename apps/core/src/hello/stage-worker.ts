import { parentPort, workerData } from "node:worker_threads";

import type { ColorMode } from "./scene.ts";
import { FRAME_MS, Stage, type StageEvent, type StageSignal } from "./stage.ts";
import { toTerminal } from "./terminal.ts";

// The stage, played on a thread of its own (telling.ts starts it), so Auni never freezes in the
// terminal while its own thread is busy: loading the rest of core takes a second or two of it
// as `auni` starts. Frames go straight to the terminal's file, not through the main thread. The
// clock runs only while Auni moves: once the scene has ended and Auni rests, it still listens,
// without a clock, for an AI signed in later (its line fills in place and Auni settles again),
// until it's cleared: the terminal is then the owner's.

/** What telling.ts starts this with. */
export interface StageStart {
  readonly color: ColorMode;
  readonly columns: number;
  readonly version: string | null;
  /** Set to 1, and woken, once the scene is cleared off the terminal (`clear` below). */
  readonly cleared: Int32Array;
}

/** A message from telling.ts: something that happened, or clear the scene off the terminal now. */
export type ToStage = StageEvent | { readonly kind: "clear" };

const { color, columns, version, cleared } = workerData as StageStart;
const port = parentPort!;
// A terminal that can't take more just now says so; wait a moment and write the rest.
const pause = new Int32Array(new SharedArrayBuffer(4));
/** The terminal is gone, its window closed: nothing more is drawn. */
let gone = false;
function write(text: string): void {
  let bytes = Buffer.from(text);
  while (bytes.length > 0 && !gone) {
    try {
      const wrote = toTerminal(bytes);
      if (wrote === false) gone = true;
      else bytes = bytes.subarray(wrote);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EAGAIN") throw error;
      Atomics.wait(pause, 0, 0, 5);
    }
  }
}

const stage = new Stage({
  color,
  columns,
  version,
  now: Date.now(),
  seed: Date.now() % 2_147_483_647,
  write,
  signal: (signal: StageSignal) => port.postMessage(signal),
});

let timer: ReturnType<typeof setInterval> | null = null;
/** Runs the clock while Auni moves, the cursor hidden so it never flickers over Auni. */
function play(): void {
  if (timer || !stage.moving) return;
  write("\u001B[?25l");
  const frame = () => {
    stage.tick(Date.now());
    if (!stage.moving) still();
  };
  timer = setInterval(frame, FRAME_MS);
  frame();
}
/** Auni rests: no more frames, and the cursor back. */
function still(): void {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  write("\u001B[?25h");
}
play();

port.on("message", (message: ToStage) => {
  if (message.kind !== "clear") {
    stage.hear(message, Date.now());
    play();
    return;
  }
  stage.clear();
  still();
  port.close();
  Atomics.store(cleared, 0, 1);
  Atomics.notify(cleared, 0);
});

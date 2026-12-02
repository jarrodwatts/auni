import type { Character, Rect } from "./character.ts";
import { pageClock, type Clock } from "./clock.ts";
import { PALETTES, type PaletteName } from "./palette.ts";
import { scene, type SvgNode } from "./scene.ts";

const SVG = "http://www.w3.org/2000/svg";

export interface MountOptions {
  /** CSS px of the box (its level of detail). */
  readonly size: number;
  readonly palette?: PaletteName;
  /** It looks at the pointer (a fine one, motion allowed). */
  readonly follows?: boolean;
  /** Defaults to the page's one shared clock. */
  readonly clock?: Clock;
  /** Prefix for gradient ids, unique on the page. */
  readonly id?: string;
}

export interface MountedAuni {
  readonly character: Character;
  /** A new size, look or follow. */
  update(options: Partial<Omit<MountOptions, "clock" | "id">>): void;
  /** Look at a point on the screen (client px), or let go. */
  lookAt(point: { readonly x: number; readonly y: number } | null): void;
  /** The owner's hold: progress 0..1, and the pill's box on the screen (client px). */
  hold(progress: number, pill?: DOMRectReadOnly | Rect): void;
  /** Draws the current pose now (after a change made between frames). */
  draw(): void;
  destroy(): void;
}

let mounted = 0;

/** A live SVG element and the node it was drawn from, kept side by side. */
interface Live {
  readonly el: Element;
  attrs: Readonly<Record<string, string>>;
  readonly children: Live[];
}

function build(node: SvgNode): Live {
  const el = document.createElementNS(SVG, node.tag);
  for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
  const children = (node.children ?? []).map(build);
  for (const child of children) el.append(child.el);
  return { el, attrs: node.attrs, children };
}

/** Sets only the attributes that changed. The tree's shape is the same, so nothing is added or removed. */
function patch(live: Live, node: SvgNode): void {
  if (live.attrs !== node.attrs) {
    for (const [name, value] of Object.entries(node.attrs))
      if (live.attrs[name] !== value) live.el.setAttribute(name, value);
    live.attrs = node.attrs;
  }
  const children = node.children ?? [];
  for (let index = 0; index < children.length; index++)
    patch(live.children[index]!, children[index]!);
}

/** The shape of a tree, so a change of size or look (which changes it) rebuilds instead of patching. */
const shapeOf = (node: SvgNode): string =>
  `${node.tag}(${(node.children ?? []).map(shapeOf).join(",")})`;

/** How often an offscreen Auni catches up and redraws, unseen (ms). */
const UNSEEN_EVERY = 250;

/**
 * Draws `character` into `svg` and keeps it alive on the page's shared clock: one
 * requestAnimationFrame for every Auni. Offscreen, it costs next to nothing but its time goes on:
 * every quarter second, and whenever its mood changes, it skips ahead (`Character.skip`) and
 * redraws, settled, so it never comes back into view showing a mood it has left. Each frame only
 * the attributes that changed are set.
 */
export function mountAuni(
  svg: SVGSVGElement,
  character: Character,
  options: MountOptions,
): MountedAuni {
  const id = options.id ?? `auni${(mounted += 1)}`;
  let size = options.size;
  let palette: PaletteName = options.palette ?? "light";
  let follows = options.follows ?? false;
  let visible = true;
  /** Time that passed offscreen, not yet caught up; and the mood last drawn. */
  let unseen = 0;
  let shown = character.mood;
  let pointer: { x: number; y: number } | null = null;
  let pointerMoved = false;
  let shape = "";
  let lives: Live[] = [];

  const dpr = typeof devicePixelRatio === "number" ? devicePixelRatio : 2;
  const reduced =
    typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const fine = typeof matchMedia === "function" ? matchMedia("(pointer: fine)") : null;
  const applyMedia = () => {
    character.setReducedMotion(reduced?.matches ?? false);
    character.follows = follows && (fine?.matches ?? true) && !(reduced?.matches ?? false);
  };
  applyMedia();
  reduced?.addEventListener?.("change", applyMedia);
  character.setSize(size);

  const centre = () => {
    const box = svg.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };

  /**
   * The drawing for this frame, as the svg's children: one pose, or under reduced motion two
   * layers (always both, so a crossfade only changes their opacity).
   */
  const frame = (): { view: string; nodes: readonly SvgNode[] } => {
    const layers = character.layers();
    const look = PALETTES[palette];
    if (!character.reduced) {
      const tree = scene(layers[0]!.pose, { size, palette: look, id, dpr });
      return { view: tree.attrs.viewBox!, nodes: tree.children ?? [] };
    }
    const both = layers.length === 2 ? layers : [layers[0]!, { pose: layers[0]!.pose, opacity: 0 }];
    let view = "";
    const nodes = both.map((layer, index): SvgNode => {
      const tree = scene(layer.pose, { size, palette: look, id: `${id}-${index}`, dpr });
      view = tree.attrs.viewBox!;
      return { tag: "g", attrs: { opacity: layer.opacity.toFixed(3) }, children: tree.children };
    });
    return { view, nodes };
  };

  const draw = () => {
    shown = character.mood;
    const { view, nodes } = frame();
    const next = nodes.map(shapeOf).join("|");
    if (svg.getAttribute("viewBox") !== view) svg.setAttribute("viewBox", view);
    if (next !== shape) {
      // A new size or look: drawn afresh, once.
      shape = next;
      svg.setAttribute("overflow", "visible");
      lives = nodes.map(build);
      svg.replaceChildren(...lives.map((live) => live.el));
      return;
    }
    nodes.forEach((node, index) => patch(lives[index]!, node));
  };

  /** What passed unseen, caught up: the moods move on and it is drawn settled. */
  const catchUp = () => {
    if (unseen > 0) character.skip(unseen);
    unseen = 0;
    draw();
  };

  // A little ahead of the viewport, so it has caught up before it scrolls into view.
  const observer =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const was = visible;
              visible = entry.isIntersecting;
              if (visible && !was) catchUp();
            }
          },
          { rootMargin: "64px" },
        )
      : null;
  observer?.observe(svg);

  const unsubscribe = (options.clock ?? pageClock()).subscribe({
    frame(ms) {
      if (!visible) {
        unseen += ms;
        if (unseen >= UNSEEN_EVERY || character.mood !== shown) catchUp();
        return;
      }
      if (pointerMoved && pointer) {
        pointerMoved = false;
        const at = centre();
        character.pointer({ x: pointer.x - at.x, y: pointer.y - at.y });
      }
      character.advance(ms);
      draw();
    },
    returned(ms) {
      character.returned(ms);
    },
    input() {
      character.input();
    },
    pointer(at) {
      pointer = at;
      pointerMoved = at !== null;
      if (!at) character.pointer(null);
    },
  });
  draw();

  return {
    character,
    update(next) {
      if (next.size !== undefined && next.size !== size) {
        size = next.size;
        character.setSize(size);
      }
      if (next.palette) palette = next.palette;
      if (next.follows !== undefined) {
        follows = next.follows;
        applyMedia();
      }
      draw();
    },
    lookAt(point) {
      if (!point) return character.lookAt(null);
      const at = centre();
      character.lookAt({ x: point.x - at.x, y: point.y - at.y });
    },
    hold(progress, pill) {
      if (!pill) return character.hold(progress);
      const at = centre();
      character.hold(progress, {
        left: pill.left - at.x,
        top: pill.top - at.y,
        width: pill.width,
        height: pill.height,
      });
    },
    draw,
    destroy() {
      unsubscribe();
      observer?.disconnect();
      reduced?.removeEventListener?.("change", applyMedia);
    },
  };
}

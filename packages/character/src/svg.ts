import { PALETTES, type PaletteName } from "./palette.ts";
import { settledPose, type Pose } from "./pose.ts";
import { scene, type SvgNode } from "./scene.ts";
import type { Mood } from "./moods.ts";

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** An SVG tree as markup. */
export function markup(tree: SvgNode, root: Record<string, string> = {}): string {
  const write = (node: SvgNode, extra: Record<string, string>): string => {
    const attrs = Object.entries({ ...node.attrs, ...extra })
      .map(([name, value]) => ` ${name}="${escape(value)}"`)
      .join("");
    const inner = node.children?.map((child) => write(child, {})).join("") ?? "";
    return inner ? `<${node.tag}${attrs}>${inner}</${node.tag}>` : `<${node.tag}${attrs}/>`;
  };
  return write(tree, root);
}

export interface SvgOptions {
  /** CSS px: the level of detail, and the svg's width and height. */
  readonly size: number;
  readonly palette?: PaletteName;
  /** Prefix for its gradient ids, unique on the page. */
  readonly id?: string;
  /** Names it for a screen reader; without, it is decoration. */
  readonly label?: string;
}

/** A pose as a standalone SVG string: static exports, icons, and a server's first paint. */
export function poseToSvg(
  pose: Pose,
  { size, palette = "light", id = "auni", label }: SvgOptions,
): string {
  const tree = scene(pose, { size, palette: PALETTES[palette], id });
  return markup(tree, {
    xmlns: "http://www.w3.org/2000/svg",
    width: String(size),
    height: String(size),
    ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" }),
  });
}

/**
 * A pose's drawing as the parts an `<svg>` element needs: its viewBox and its inner markup. What
 * a component renders on the server, before the live renderer takes the element over.
 */
export function svgParts(
  pose: Pose,
  { size, palette = "light", id = "auni" }: SvgOptions,
): { viewBox: string; inner: string } {
  const tree = scene(pose, { size, palette: PALETTES[palette], id });
  return {
    viewBox: tree.attrs.viewBox!,
    inner: (tree.children ?? []).map((child) => markup(child)).join(""),
  };
}

/** A mood, settled and still, as an SVG string. */
export function moodToSvg(
  mood: Mood,
  options: SvgOptions & { readonly intensity?: number },
): string {
  return poseToSvg(settledPose(mood, options.intensity ?? 1, options.size), options);
}

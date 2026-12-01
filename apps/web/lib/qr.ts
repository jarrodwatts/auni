/**
 * A QR code's two colours. A canvas takes colours, not classes: the code is --color-plate-ink,
 * drawn on nothing, so the tile under it shows through (--color-code-plate: the wash in the
 * light, white in the dark, as a camera reads a code dark on light).
 */
export const QR_COLORS = { dark: "#0e1014", light: "#ffffff00" } as const;

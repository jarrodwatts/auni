"use client";

import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";

import { QR_COLORS } from "@/lib/qr";
import { cn } from "@/lib/utils";

/**
 * A crisp, scannable QR code, drawn to a canvas on its tile (`bg-code-plate`): a wash stage in
 * the light, with no edge round it, and white in the dark, so a camera reads it in both looks.
 * `mark` sits in its middle on a disc of the tile (Auni, on a code that opens Auni); the code
 * then carries its most error correction, so the modules the disc covers are read back anyway.
 */
export function QrCodeCanvas({
  value,
  label,
  size = 160,
  mark,
  className,
}: {
  readonly value: string;
  readonly label: string;
  readonly size?: number;
  readonly mark?: ReactNode;
  readonly className?: string;
}) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const marked = mark !== undefined;

  useEffect(() => {
    if (!canvas || !value) return;
    // Drawn at twice its size for a sharp code; the library then sets the canvas's own style to
    // that width, so it is put back to the size it shows at.
    void QRCode.toCanvas(canvas, value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: marked ? "H" : "M",
      color: QR_COLORS,
    }).then(() => {
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    });
  }, [canvas, marked, size, value]);

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center rounded-stage bg-code-plate p-3",
        className,
      )}
    >
      <canvas
        ref={setCanvas}
        role="img"
        aria-label={label}
        style={{ width: size, height: size }}
        className="block"
      />
      {marked ? (
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 grid -translate-1/2 place-items-center rounded-full bg-code-plate p-1"
        >
          {mark}
        </span>
      ) : null}
    </div>
  );
}

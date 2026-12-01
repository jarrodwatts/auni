"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { QR_COLORS } from "@/lib/qr";
import { cn } from "@/lib/utils";

/**
 * A crisp, scannable QR code, drawn to a canvas on its tile (`bg-code-plate`): a wash stage in
 * the light, with no edge round it, and white in the dark, so a camera reads it in both looks.
 */
export function QrCodeCanvas({
  value,
  label,
  size = 160,
  className,
}: {
  readonly value: string;
  readonly label: string;
  readonly size?: number;
  readonly className?: string;
}) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvas || !value) return;
    // Drawn at twice its size for a sharp code; the library then sets the canvas's own style to
    // that width, so it is put back to the size it shows at.
    void QRCode.toCanvas(canvas, value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: QR_COLORS,
    }).then(() => {
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    });
  }, [canvas, size, value]);

  return (
    <div
      className={cn(
        "inline-flex items-center justify-center rounded-stage bg-code-plate p-3",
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
    </div>
  );
}

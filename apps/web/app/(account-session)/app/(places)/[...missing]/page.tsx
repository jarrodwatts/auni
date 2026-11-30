import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Page not found" };

/** Any address in the app that names no page: not found, inside the app's frame. */
export default function MissingPage() {
  notFound();
}

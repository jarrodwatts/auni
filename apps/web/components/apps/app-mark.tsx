import {
  AuniIcon,
  hasMark,
  IntegrationMark,
  NeutralMark,
} from "@/components/integrations/integration-mark";

/**
 * An app's mark at any size: its logo on its own tile (or alone), Auni's own icon for Auni
 * itself, or, for one with no logo, a neutral tile of the same shape, so its name beside it does
 * the naming. Never its initials.
 */
export function AppMark({
  id,
  size,
  bare = false,
}: {
  readonly id: string;
  readonly name?: string;
  readonly size: number;
  /** Its logo alone, no tile (IntegrationMark's `bare`). */
  readonly bare?: boolean;
}) {
  if (id === "auni") return <AuniIcon size={size} />;
  if (hasMark(id)) return <IntegrationMark integration={id} size={size} bare={bare} />;
  return <NeutralMark size={size} bare={bare} />;
}

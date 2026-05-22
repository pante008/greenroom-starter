/**
 * Contract templates — structured deal categories for settlement.
 * Bookers pick a template at offer time; post-show they enter actuals only.
 */

import type { Deal } from "@/db/schema";

export type DealType = Deal["dealType"];

export type RecoupPolicy = "outside_expense_cap" | "inside_expense_cap";

export type DealTemplate = {
  id: string;
  dealType: DealType;
  name: string;
  shortDescription: string;
  /** Fields the booker must confirm (attestation target in a full product). */
  lockedFields: string[];
  /** Plain-language formula shown on the settle worksheet. */
  formulaSummary: string;
};

export const DEAL_TEMPLATES: Record<DealType, DealTemplate> = {
  flat: {
    id: "tpl_flat",
    dealType: "flat",
    name: "Flat guarantee",
    shortDescription:
      "Fixed guarantee to artist. Expenses are venue-side unless noted; bonuses may apply.",
    lockedFields: ["guarantee_amount", "bonuses"],
    formulaSummary: "Total to artist = guarantee + triggered bonuses",
  },
  percentage_of_gross: {
    id: "tpl_pct_gross",
    dealType: "percentage_of_gross",
    name: "Percentage of gross",
    shortDescription: "Artist receives a % of gross box office. No expense deductions.",
    lockedFields: ["percentage"],
    formulaSummary: "Total to artist = gross × % + bonuses",
  },
  percentage_of_net: {
    id: "tpl_pct_net",
    dealType: "percentage_of_net",
    name: "Percentage of net",
    shortDescription:
      "Artist receives a % of net after fees and capped expenses. No guarantee floor.",
    lockedFields: ["percentage", "expense_cap"],
    formulaSummary:
      "Total to artist = (net − capped expenses − recoups per policy) × % + bonuses",
  },
  vs: {
    id: "tpl_vs",
    dealType: "vs",
    name: "Vs (guarantee vs %)",
    shortDescription:
      "Whichever is greater: guarantee or % of net/gross per deal basis, after fees, expenses, and recoups.",
    lockedFields: [
      "guarantee_amount",
      "percentage",
      "percentage_basis",
      "expense_cap",
      "recoup_policy",
    ],
    formulaSummary:
      "Total to artist = max(guarantee, % × net/gross basis) + walkout/ratchet bonuses",
  },
  door: {
    id: "tpl_door",
    dealType: "door",
    name: "Door deal",
    shortDescription:
      "Artist keeps net box office after fees, minus capped venue expenses passed through.",
    lockedFields: ["expense_cap"],
    formulaSummary:
      "Total to artist = net box office − capped expenses − recoups per policy",
  },
};

export const RECOUP_POLICY_LABELS: Record<
  RecoupPolicy,
  { label: string; description: string }
> = {
  outside_expense_cap: {
    label: "Recoup in addition to expense cap",
    description:
      "Marketing and other recoups come off before the expense cap is applied (Mariana’s Coastal Spell read).",
  },
  inside_expense_cap: {
    label: "Recoup inside expense cap",
    description:
      "Recoups count toward the capped expense bucket (WME / agent read on Coastal Spell).",
  },
};

export function dealTypeLabel(type: DealType): string {
  return DEAL_TEMPLATES[type]?.name ?? type;
}

export function hasMarketingRecoupAmbiguity(
  notes: string | null | undefined,
): boolean {
  if (!notes) return false;
  const n = notes.toLowerCase();
  return n.includes("marketing recoup") || n.includes("recoup");
}

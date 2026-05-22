/**
 * Offer-time attestation — agent locks contract template + recoup policy
 * via DocuSign / agent portal before post-show settlement is "just math."
 */

import type { Deal, Recoup } from "@/db/schema";
import { compareRecoupPolicies, type CalcInput } from "@/lib/dealMath";
import { hasMarketingRecoupAmbiguity } from "@/lib/settlementTemplates";

export function isTermsLocked(deal: Deal): boolean {
  return deal.termsLockedAt != null;
}

/** Deals where agent must sign before settlement math is binding. */
export function requiresOfferAttestation(deal: Deal): boolean {
  if (deal.dealType === "flat" || deal.dealType === "percentage_of_gross") {
    return false;
  }
  if (
    deal.dealType === "vs" ||
    deal.dealType === "percentage_of_net" ||
    deal.dealType === "door"
  ) {
    return deal.expenseCap != null;
  }
  return false;
}

export function hasActiveRecoups(recoups: Recoup[]): boolean {
  return recoups.some((r) => r.status !== "withdrawn");
}

/** Agent must pick outside vs inside when recoups + cap can change the total. */
export function requiresRecoupPolicyOnSign(
  deal: Deal,
  recoups: Recoup[],
  calcInput: Omit<CalcInput, "recoupPolicy">,
): boolean {
  if (!deal.expenseCap || !hasActiveRecoups(recoups)) return false;
  if (
    deal.dealType !== "vs" &&
    deal.dealType !== "percentage_of_net" &&
    deal.dealType !== "door"
  ) {
    return false;
  }
  if (hasMarketingRecoupAmbiguity(deal.dealNotesFreetext)) return true;
  const cmp = compareRecoupPolicies(calcInput);
  return cmp?.differ ?? false;
}

export function portalSignUrl(showId: string): string {
  return `/portal/sign/${showId}`;
}

export function portalSettlementUrl(showId: string): string {
  return `/portal/settlement/${showId}`;
}

export function makeEnvelopeId(showId: string): string {
  return `DS-${showId}-${Date.now().toString(36).toUpperCase()}`;
}

import type { Deal, Expense, Settlement } from "@/db/schema";
import { parseBonuses } from "@/lib/dealMath";
import {
  isTermsLocked,
  requiresOfferAttestation,
} from "@/lib/offerAttestation";

export type ReadinessFlag = {
  severity: "warning" | "info";
  title: string;
  detail: string;
};

export function getSettlementReadinessFlags(input: {
  deal: Deal;
  expenses: Expense[];
  settlement: Settlement | null;
}): ReadinessFlag[] {
  const flags: ReadinessFlag[] = [];
  const { deal, expenses, settlement } = input;

  if (deal.hospitalityCap != null) {
    const hosp = expenses.find((e) => e.category === "hospitality");
    if (
      hosp &&
      hosp.amount > deal.hospitalityCap &&
      !hosp.absorbedByVenue
    ) {
      flags.push({
        severity: "warning",
        title: "Hospitality over cap",
        detail: `Logged ${hosp.amount.toLocaleString()} vs $${deal.hospitalityCap.toLocaleString()} cap — confirm with TM before settling.`,
      });
    }
  }

  const bonuses = parseBonuses(deal);
  if (deal.dealNotesFreetext) {
    const prose = deal.dealNotesFreetext.toLowerCase();
    const structuredMismatch =
      prose.includes("structured field still") ||
      prose.includes("confirm before settlement") ||
      prose.includes("phone call");
    if (structuredMismatch) {
      flags.push({
        severity: "warning",
        title: "Prose vs structured fields may differ",
        detail:
          "Deal notes mention a change that might not match bonuses_json — confirm before using the worksheet.",
      });
    }
  }

  if (
    settlement?.status === "disputed" &&
    settlement.signoffText &&
    /good|ok|👍|wire/i.test(settlement.signoffText)
  ) {
    flags.push({
      severity: "info",
      title: "Disputed status with positive TM sign-off",
      detail:
        "Tour manager signed off at the table; dispute may be from the agent later. Read sign-off and notes together.",
    });
  }

  if (settlement?.status === "paid" && settlement.recoupsJson) {
    try {
      const recoups = JSON.parse(settlement.recoupsJson) as {
        status?: string;
      }[];
      if (recoups.some((r) => r.status === "disputed")) {
        flags.push({
          severity: "warning",
          title: "Paid with unresolved recoup dispute",
          detail:
            "Settlement is marked paid but a recoup line is still disputed in the record.",
        });
      }
    } catch {
      // ignore
    }
  }

  if (requiresOfferAttestation(deal) && !isTermsLocked(deal)) {
    flags.push({
      severity: "warning",
      title: "Offer not signed in agent portal",
      detail:
        "Vs / % net / door deals with an expense cap need DocuSign before settlement is binding. Send the agent portal link from the show page.",
    });
  }

  const ratchet = bonuses.find((b) => b.type === "tier_ratchet");
  if (ratchet && ratchet.type === "tier_ratchet") {
    flags.push({
      severity: "info",
      title: "Tier ratchet on deal",
      detail:
        "Sell-through may change the effective %. Worksheet uses capacity when available.",
    });
  }

  return flags;
}

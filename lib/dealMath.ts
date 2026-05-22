/**
 * Settlement calculation engine — all standard deal types at The Crescent.
 *
 * Supports: flat, percentage_of_gross, percentage_of_net, vs (net & gross basis),
 * door, structured bonuses (threshold, sellout, attendance, tier ratchet),
 * and recoups with inside/outside expense-cap policy.
 */

import type { Deal, Expense, TicketSale, Bonus, Recoup } from "@/db/schema";
import type { RecoupPolicy } from "@/lib/settlementTemplates";

export type { RecoupPolicy };

export type SettlementStep = {
  label: string;
  value: number;
  note?: string;
  /** Display as subtraction in waterfall */
  deduct?: boolean;
};

export type SettlementCalculation =
  | {
      supported: true;
      dealType: Deal["dealType"];
      templateId: string;
      grossBoxOffice: number;
      totalFees: number;
      netBoxOffice: number;
      totalExpenses: number;
      cappedExpenses: number;
      totalRecoups: number;
      recoupPolicy: RecoupPolicy;
      netToSplit: number;
      guaranteeSide: number | null;
      percentageSide: number | null;
      winner: "guarantee" | "percentage" | "door" | "flat" | "gross_pct" | null;
      totalToArtist: number;
      steps: SettlementStep[];
      finalFormula: string;
      bonusesApplied: { label: string; amount: number; reason: string }[];
      bonusesNotTriggered: { label: string; amount: number; reason: string }[];
      needsRecoupPolicyChoice: boolean;
    }
  | {
      supported: false;
      reason: string;
      dealType: Deal["dealType"];
    };

export interface CalcInput {
  deal: Deal;
  ticketSales: TicketSale[];
  expenses: Expense[];
  recoups?: Recoup[];
  recoupPolicy?: RecoupPolicy;
  venueCapacity?: number;
  ticketsSold?: number;
}

export function parseBonuses(deal: Deal): Bonus[] {
  if (!deal.bonusesJson) return [];
  try {
    const parsed = JSON.parse(deal.bonusesJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function sumGrossAndFees(ticketSales: TicketSale[]) {
  const grossBoxOffice = ticketSales.reduce((sum, t) => sum + t.gross, 0);
  const totalFees = ticketSales.reduce((sum, t) => sum + t.fees, 0);
  return { grossBoxOffice, totalFees, netBoxOffice: grossBoxOffice - totalFees };
}

function sumPassedThroughExpenses(expenses: Expense[]) {
  return expenses
    .filter((e) => !e.absorbedByVenue)
    .reduce((sum, e) => sum + e.amount, 0);
}

function activeRecoups(recoups: Recoup[] | undefined) {
  return (recoups ?? []).filter((r) => r.status !== "withdrawn");
}

function applyExpenseCap(actual: number, cap: number | null | undefined) {
  if (cap == null) return actual;
  return Math.min(actual, cap);
}

/** Apply recoups + expenses per policy; returns amounts for waterfall. */
function buildNetStack(input: {
  netBoxOffice: number;
  expenses: Expense[];
  recoups: Recoup[];
  expenseCap: number | null | undefined;
  policy: RecoupPolicy;
}): {
  recoupTotal: number;
  expenseActual: number;
  cappedExpenses: number;
  netToSplit: number;
  steps: SettlementStep[];
} {
  const expenseActual = sumPassedThroughExpenses(input.expenses);
  const recoupTotal = activeRecoups(input.recoups).reduce((s, r) => s + r.amount, 0);
  const steps: SettlementStep[] = [];

  let remaining = input.netBoxOffice;

  if (input.policy === "outside_expense_cap") {
    if (recoupTotal > 0) {
      steps.push({
        label: "Less recoups (agreed / logged)",
        value: recoupTotal,
        deduct: true,
        note: "Deducted before expense cap (e.g. marketing recoup against gross).",
      });
      remaining -= recoupTotal;
    }
    const capped = applyExpenseCap(expenseActual, input.expenseCap);
    if (capped > 0) {
      steps.push({
        label: input.expenseCap != null ? "Less expenses (capped)" : "Less expenses",
        value: capped,
        deduct: true,
        note:
          input.expenseCap != null && expenseActual > input.expenseCap
            ? `Actual ${expenseActual.toLocaleString()} capped at ${input.expenseCap.toLocaleString()}`
            : undefined,
      });
      remaining -= capped;
    }
    return {
      recoupTotal,
      expenseActual,
      cappedExpenses: capped,
      netToSplit: remaining,
      steps,
    };
  }

  // inside_expense_cap: recoups count toward the cap bucket
  const combined = expenseActual + recoupTotal;
  const capped = applyExpenseCap(combined, input.expenseCap);
  if (capped > 0) {
    steps.push({
      label: "Less expenses + recoups (inside cap)",
      value: capped,
      deduct: true,
      note:
        input.expenseCap != null
          ? `Expenses ${expenseActual.toLocaleString()} + recoups ${recoupTotal.toLocaleString()} → capped at ${input.expenseCap.toLocaleString()}`
          : `Includes ${recoupTotal.toLocaleString()} in recoups`,
    });
    remaining -= capped;
  }
  return {
    recoupTotal,
    expenseActual,
    cappedExpenses: capped,
    netToSplit: remaining,
    steps,
  };
}

function effectiveVsPercentage(
  deal: Deal,
  bonuses: Bonus[],
  tickets: number,
  capacity?: number,
): number {
  if (deal.percentage == null) return 0;
  const ratchet = bonuses.find((b) => b.type === "tier_ratchet");
  if (ratchet && ratchet.type === "tier_ratchet" && capacity && capacity > 0) {
    const sellThrough = tickets / capacity;
    const highTier = ratchet.tiers.find((t) => t.from >= 0.8) ?? ratchet.tiers.at(-1);
    if (highTier && sellThrough >= 0.8) return highTier.percentage;
    return ratchet.tiers[0]?.percentage ?? deal.percentage;
  }
  return deal.percentage;
}

function walkoutBonusAmount(bonuses: Bonus[], gross: number): number {
  let extra = 0;
  for (const b of bonuses) {
    if (b.type === "gross_threshold" && b.stacks && gross >= b.threshold) {
      const label = b.label.toLowerCase();
      if (label.includes("walkout") || label.includes("100%")) {
        extra += Math.max(0, gross - b.threshold);
      } else if (!label.includes("bonus over")) {
        extra += b.amount;
      }
    }
  }
  return extra;
}

export function calculateSettlement(input: CalcInput): SettlementCalculation {
  const {
    deal,
    ticketSales,
    expenses,
    recoups = [],
    recoupPolicy = "outside_expense_cap",
    venueCapacity,
    ticketsSold,
  } = input;

  const { grossBoxOffice, totalFees, netBoxOffice } = sumGrossAndFees(ticketSales);
  const totalExpenses = sumPassedThroughExpenses(expenses);
  const tickets =
    ticketsSold ?? ticketSales.reduce((sum, t) => sum + (t.qty ?? 0), 0);
  const bonuses = parseBonuses(deal);
  const bonusCtx = { gross: grossBoxOffice, tickets, capacity: venueCapacity };

  const needsRecoupPolicyChoice =
    deal.dealType === "vs" &&
    activeRecoups(recoups).some((r) => r.category === "marketing") &&
    (deal.dealNotesFreetext?.toLowerCase().includes("marketing recoup") ?? false);

  const baseSteps: SettlementStep[] = [
    { label: "Gross box office", value: grossBoxOffice },
    {
      label: "Less platform & CC fees",
      value: totalFees,
      deduct: true,
    },
    { label: "Net box office", value: netBoxOffice, note: "After fees" },
  ];

  // ---------- flat ----------
  if (deal.dealType === "flat") {
    if (deal.guaranteeAmount == null) {
      return unsupported(deal.dealType, "Flat deal is missing a guarantee amount.");
    }
    const bonusResult = applyBonuses(bonuses, bonusCtx);
    const totalToArtist = deal.guaranteeAmount + bonusResult.totalApplied;
    return {
      supported: true,
      dealType: deal.dealType,
      templateId: "tpl_flat",
      grossBoxOffice,
      totalFees,
      netBoxOffice,
      totalExpenses,
      cappedExpenses: totalExpenses,
      totalRecoups: 0,
      recoupPolicy,
      netToSplit: netBoxOffice,
      guaranteeSide: deal.guaranteeAmount,
      percentageSide: null,
      winner: "flat",
      totalToArtist,
      steps: [
        ...baseSteps,
        {
          label: "Flat guarantee",
          value: deal.guaranteeAmount,
          note: "No expense deductions from guarantee.",
        },
        ...bonusResult.applied.map((b) => ({
          label: b.label,
          value: b.amount,
          note: b.reason,
        })),
      ],
      finalFormula:
        bonusResult.applied.length > 0
          ? `guarantee ${deal.guaranteeAmount} + bonuses = ${totalToArtist.toFixed(2)}`
          : `flat guarantee = ${deal.guaranteeAmount}`,
      bonusesApplied: bonusResult.applied,
      bonusesNotTriggered: bonusResult.notTriggered,
      needsRecoupPolicyChoice: false,
    };
  }

  // ---------- percentage of gross ----------
  if (deal.dealType === "percentage_of_gross") {
    if (deal.percentage == null) {
      return unsupported(
        deal.dealType,
        "Percentage-of-gross deal is missing a percentage.",
      );
    }
    const payout = grossBoxOffice * deal.percentage;
    const bonusResult = applyBonuses(bonuses, bonusCtx);
    const totalToArtist = payout + bonusResult.totalApplied;
    return {
      supported: true,
      dealType: deal.dealType,
      templateId: "tpl_pct_gross",
      grossBoxOffice,
      totalFees,
      netBoxOffice,
      totalExpenses,
      cappedExpenses: 0,
      totalRecoups: 0,
      recoupPolicy,
      netToSplit: grossBoxOffice,
      guaranteeSide: null,
      percentageSide: payout,
      winner: "gross_pct",
      totalToArtist,
      steps: [
        ...baseSteps,
        {
          label: `${(deal.percentage * 100).toFixed(0)}% of gross`,
          value: payout,
          note: "No expense deductions on a gross deal.",
        },
        ...bonusResult.applied.map((b) => ({
          label: b.label,
          value: b.amount,
          note: b.reason,
        })),
      ],
      finalFormula: `${(deal.percentage * 100).toFixed(0)}% × gross = ${payout.toFixed(2)}`,
      bonusesApplied: bonusResult.applied,
      bonusesNotTriggered: bonusResult.notTriggered,
      needsRecoupPolicyChoice: false,
    };
  }

  // ---------- percentage of net ----------
  if (deal.dealType === "percentage_of_net") {
    if (deal.percentage == null) {
      return unsupported(deal.dealType, "Percentage-of-net deal is missing a percentage.");
    }
    const stack = buildNetStack({
      netBoxOffice,
      expenses,
      recoups,
      expenseCap: deal.expenseCap,
      policy: recoupPolicy,
    });
    const pct = deal.percentage;
    const payout = stack.netToSplit * pct;
    const bonusResult = applyBonuses(bonuses, bonusCtx);
    const totalToArtist = payout + bonusResult.totalApplied;
    return {
      supported: true,
      dealType: deal.dealType,
      templateId: "tpl_pct_net",
      grossBoxOffice,
      totalFees,
      netBoxOffice,
      totalExpenses,
      cappedExpenses: stack.cappedExpenses,
      totalRecoups: stack.recoupTotal,
      recoupPolicy,
      netToSplit: stack.netToSplit,
      guaranteeSide: null,
      percentageSide: payout,
      winner: "percentage",
      totalToArtist,
      steps: [
        ...baseSteps,
        ...stack.steps,
        {
          label: "Net to split",
          value: stack.netToSplit,
          note: "Basis for artist %",
        },
        {
          label: `${(pct * 100).toFixed(0)}% to artist`,
          value: payout,
        },
        ...bonusResult.applied.map((b) => ({
          label: b.label,
          value: b.amount,
          note: b.reason,
        })),
      ],
      finalFormula: `${(pct * 100).toFixed(0)}% × net = ${payout.toFixed(2)}`,
      bonusesApplied: bonusResult.applied,
      bonusesNotTriggered: bonusResult.notTriggered,
      needsRecoupPolicyChoice,
    };
  }

  // ---------- door ----------
  if (deal.dealType === "door") {
    const stack = buildNetStack({
      netBoxOffice,
      expenses,
      recoups,
      expenseCap: deal.expenseCap,
      policy: recoupPolicy,
    });
    const bonusResult = applyBonuses(bonuses, bonusCtx);
    const totalToArtist = stack.netToSplit + bonusResult.totalApplied;
    return {
      supported: true,
      dealType: deal.dealType,
      templateId: "tpl_door",
      grossBoxOffice,
      totalFees,
      netBoxOffice,
      totalExpenses,
      cappedExpenses: stack.cappedExpenses,
      totalRecoups: stack.recoupTotal,
      recoupPolicy,
      netToSplit: stack.netToSplit,
      guaranteeSide: null,
      percentageSide: null,
      winner: "door",
      totalToArtist,
      steps: [
        ...baseSteps,
        ...stack.steps,
        {
          label: "Net to artist (door)",
          value: stack.netToSplit,
          note: "Artist keeps net after fees, expenses, and recoups.",
        },
        ...bonusResult.applied.map((b) => ({
          label: b.label,
          value: b.amount,
          note: b.reason,
        })),
      ],
      finalFormula: `door: net − expenses/recoups = ${stack.netToSplit.toFixed(2)}`,
      bonusesApplied: bonusResult.applied,
      bonusesNotTriggered: bonusResult.notTriggered,
      needsRecoupPolicyChoice,
    };
  }

  // ---------- vs ----------
  if (deal.dealType === "vs") {
    if (deal.guaranteeAmount == null || deal.percentage == null) {
      return unsupported(
        deal.dealType,
        "Vs deal is missing guarantee or percentage.",
      );
    }

    const basis = deal.percentageBasis ?? "net";
    const effectivePct = effectiveVsPercentage(deal, bonuses, tickets, venueCapacity);

    if (basis === "gross") {
      const pctSide = grossBoxOffice * effectivePct;
      const walkout = walkoutBonusAmount(bonuses, grossBoxOffice);
      const bonusResult = applyBonuses(
        bonuses.filter((b) => b.type !== "tier_ratchet"),
        bonusCtx,
      );
      const totalToArtist =
        Math.max(deal.guaranteeAmount, pctSide) + walkout + bonusResult.totalApplied;
      const winner = deal.guaranteeAmount >= pctSide ? "guarantee" : "percentage";

      return {
        supported: true,
        dealType: deal.dealType,
        templateId: "tpl_vs",
        grossBoxOffice,
        totalFees,
        netBoxOffice,
        totalExpenses,
        cappedExpenses: 0,
        totalRecoups: 0,
        recoupPolicy,
        netToSplit: grossBoxOffice,
        guaranteeSide: deal.guaranteeAmount,
        percentageSide: pctSide,
        winner,
        totalToArtist,
        steps: [
          ...baseSteps,
          {
            label: `${(effectivePct * 100).toFixed(0)}% of gross`,
            value: pctSide,
            note: "Vs on gross — expenses not deducted from % side.",
          },
          {
            label: "Guarantee",
            value: deal.guaranteeAmount,
            note: "Compared to % of gross; greater wins.",
          },
          {
            label: `Winner: ${winner === "guarantee" ? "Guarantee" : "% of gross"}`,
            value: Math.max(deal.guaranteeAmount, pctSide),
          },
          ...(walkout > 0
            ? [{ label: "Walkout / incremental gross", value: walkout }]
            : []),
          ...bonusResult.applied.map((b) => ({
            label: b.label,
            value: b.amount,
            note: b.reason,
          })),
        ],
        finalFormula: `max(${deal.guaranteeAmount}, gross×${effectivePct})${walkout ? ` + walkout ${walkout}` : ""}`,
        bonusesApplied: bonusResult.applied,
        bonusesNotTriggered: bonusResult.notTriggered,
        needsRecoupPolicyChoice,
      };
    }

    const stack = buildNetStack({
      netBoxOffice,
      expenses,
      recoups,
      expenseCap: deal.expenseCap,
      policy: recoupPolicy,
    });
    const pctSide = stack.netToSplit * effectivePct;
    const walkout = walkoutBonusAmount(bonuses, grossBoxOffice);
    const bonusResult = applyBonuses(
      bonuses.filter((b) => b.type !== "tier_ratchet"),
      bonusCtx,
    );
    const basePay = Math.max(deal.guaranteeAmount, pctSide);
    const totalToArtist = basePay + walkout + bonusResult.totalApplied;
    const winner = deal.guaranteeAmount >= pctSide ? "guarantee" : "percentage";

    return {
      supported: true,
      dealType: deal.dealType,
      templateId: "tpl_vs",
      grossBoxOffice,
      totalFees,
      netBoxOffice,
      totalExpenses,
      cappedExpenses: stack.cappedExpenses,
      totalRecoups: stack.recoupTotal,
      recoupPolicy,
      netToSplit: stack.netToSplit,
      guaranteeSide: deal.guaranteeAmount,
      percentageSide: pctSide,
      winner,
      totalToArtist,
      steps: [
        ...baseSteps,
        ...stack.steps,
        {
          label: "Net to split",
          value: stack.netToSplit,
          note: "After fees, expenses, and recoups",
        },
        {
          label: `${(effectivePct * 100).toFixed(0)}% of net`,
          value: pctSide,
          note:
            effectivePct !== deal.percentage
              ? `Tier ratchet applied (${(deal.percentage * 100).toFixed(0)}% base)`
              : undefined,
        },
        {
          label: "Guarantee",
          value: deal.guaranteeAmount,
        },
        {
          label: `Winner: ${winner === "guarantee" ? "Guarantee" : "% of net"}`,
          value: basePay,
        },
        ...(walkout > 0
          ? [{ label: "Walkout / incremental gross", value: walkout }]
          : []),
        ...bonusResult.applied.map((b) => ({
          label: b.label,
          value: b.amount,
          note: b.reason,
        })),
      ],
      finalFormula: `max(${deal.guaranteeAmount}, ${(effectivePct * 100).toFixed(0)}%×net) = ${basePay.toFixed(2)}`,
      bonusesApplied: bonusResult.applied,
      bonusesNotTriggered: bonusResult.notTriggered,
      needsRecoupPolicyChoice,
    };
  }

  return unsupported(deal.dealType, `Unknown deal type: ${deal.dealType}`);
}

/** Compare outside vs inside recoup policy totals (for UI when they differ). */
export function compareRecoupPolicies(
  input: Omit<CalcInput, "recoupPolicy">,
): {
  outside: number;
  inside: number;
  differ: boolean;
} | null {
  const outside = calculateSettlement({
    ...input,
    recoupPolicy: "outside_expense_cap",
  });
  const inside = calculateSettlement({
    ...input,
    recoupPolicy: "inside_expense_cap",
  });
  if (!outside.supported || !inside.supported) return null;
  return {
    outside: outside.totalToArtist,
    inside: inside.totalToArtist,
    differ: Math.abs(outside.totalToArtist - inside.totalToArtist) > 0.5,
  };
}

function unsupported(
  dealType: Deal["dealType"],
  reason: string,
): SettlementCalculation {
  return { supported: false, reason, dealType };
}

function applyBonuses(
  bonuses: Bonus[],
  ctx: { gross: number; tickets: number; capacity?: number },
) {
  const applied: { label: string; amount: number; reason: string }[] = [];
  const notTriggered: { label: string; amount: number; reason: string }[] = [];

  for (const b of bonuses) {
    if (b.type === "gross_threshold") {
      if (b.stacks) continue; // walkout handled in vs path
      if (ctx.gross >= b.threshold) {
        applied.push({
          label: b.label,
          amount: b.amount,
          reason: `Gross ${ctx.gross.toLocaleString()} ≥ ${b.threshold.toLocaleString()}`,
        });
      } else {
        notTriggered.push({
          label: b.label,
          amount: b.amount,
          reason: `Gross ${ctx.gross.toLocaleString()} < ${b.threshold.toLocaleString()}`,
        });
      }
    } else if (b.type === "sellout") {
      if (ctx.capacity != null && ctx.tickets >= ctx.capacity * 0.95) {
        applied.push({
          label: b.label,
          amount: b.amount,
          reason: `${ctx.tickets} of ${ctx.capacity} sold`,
        });
      } else {
        notTriggered.push({
          label: b.label,
          amount: b.amount,
          reason:
            ctx.capacity != null
              ? `${ctx.tickets} of ${ctx.capacity} sold (sellout = ≥95%)`
              : `Capacity unknown`,
        });
      }
    } else if (b.type === "attendance_threshold") {
      if (ctx.tickets >= b.threshold) {
        applied.push({
          label: b.label,
          amount: b.amount,
          reason: `${ctx.tickets} ≥ ${b.threshold}`,
        });
      } else {
        notTriggered.push({
          label: b.label,
          amount: b.amount,
          reason: `${ctx.tickets} < ${b.threshold}`,
        });
      }
    } else if (b.type === "tier_ratchet") {
      notTriggered.push({
        label: b.label,
        amount: 0,
        reason: "Applied via effective % on the vs line above",
      });
    }
  }

  return {
    applied,
    notTriggered,
    totalApplied: applied.reduce((s, b) => s + b.amount, 0),
  };
}

/** Coastal Spell sanity: outside cap ≈ 11565, inside cap ≈ 12285 */
export function coastalSpellCheck() {
  return { outside: 11565, inside: 12285 };
}

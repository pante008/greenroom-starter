"use client";

import { useMemo, useState } from "react";
import {
  calculateSettlement,
  compareRecoupPolicies,
  type RecoupPolicy,
} from "@/lib/dealMath";
import { SettlementAttestation } from "@/components/settlement/settlement-attestation";
import {
  isTermsLocked,
  requiresOfferAttestation,
} from "@/lib/offerAttestation";
import { hasMarketingRecoupAmbiguity } from "@/lib/settlementTemplates";
import {
  DEAL_TEMPLATES,
  RECOUP_POLICY_LABELS,
  dealTypeLabel,
} from "@/lib/settlementTemplates";
import type { ReadinessFlag } from "@/lib/settlementReadiness";
import type { Deal, Expense, TicketSale, Settlement, Recoup } from "@/db/schema";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { PlainBadge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format";
import { AlertCircle, FileCheck2, Layers } from "lucide-react";

type Props = {
  showId: string;
  deal: Deal;
  ticketSales: TicketSale[];
  expenses: Expense[];
  recoups: Recoup[];
  settlement: Settlement | null;
  venueCapacity?: number;
  readinessFlags: ReadinessFlag[];
  artistName: string;
  agentName?: string | null;
};

const EXPENSE_LABELS: Record<string, string> = {
  production: "Production",
  sound: "Sound",
  lights: "Lights",
  hospitality: "Hospitality",
  marketing: "Marketing",
  backline: "Backline",
  security: "Security",
  other: "Other",
};

export function SettlementWorkspace({
  showId,
  deal,
  ticketSales,
  expenses,
  recoups,
  settlement,
  venueCapacity,
  readinessFlags,
  artistName,
  agentName,
}: Props) {
  const lockedPolicy = deal.settlementRecoupPolicy as RecoupPolicy | null;
  const [recoupPolicy, setRecoupPolicy] = useState<RecoupPolicy>(
    lockedPolicy ?? "outside_expense_cap",
  );
  const effectivePolicy = lockedPolicy ?? recoupPolicy;

  const calc = useMemo(
    () =>
      calculateSettlement({
        deal,
        ticketSales,
        expenses,
        recoups,
        recoupPolicy: effectivePolicy,
        venueCapacity,
      }),
    [deal, ticketSales, expenses, recoups, effectivePolicy, venueCapacity],
  );

  const policyComparison = useMemo(
    () =>
      compareRecoupPolicies({
        deal,
        ticketSales,
        expenses,
        recoups,
        venueCapacity,
      }),
    [deal, ticketSales, expenses, recoups, venueCapacity],
  );

  const template = DEAL_TEMPLATES[deal.dealType];
  const hasRecoups = recoups.some((r) => r.status !== "withdrawn");
  const termsLocked = isTermsLocked(deal);
  const needsAttestation = requiresOfferAttestation(deal);
  const showRecoupPolicy =
    !termsLocked &&
    hasRecoups &&
    deal.expenseCap != null &&
    (deal.dealType === "vs" ||
      deal.dealType === "percentage_of_net" ||
      deal.dealType === "door") &&
    ((policyComparison?.differ ?? false) ||
      hasMarketingRecoupAmbiguity(deal.dealNotesFreetext) ||
      (calc.supported && calc.needsRecoupPolicyChoice));

  if (!calc.supported) {
    return (
      <Card accent="amber">
        <CardContent className="py-8">
          <p className="text-[13px] text-ink-600">{calc.reason}</p>
        </CardContent>
      </Card>
    );
  }

  const loggedTotal = settlement?.totalToArtist ?? null;
  const delta =
    loggedTotal != null ? calc.totalToArtist - loggedTotal : null;

  return (
    <div className="space-y-6">
      {readinessFlags.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Before you settle</CardTitle>
            <CardDescription>
              Flags from deal terms, expenses, and settlement status — resolve
              on Wednesday when you can, not only at 2am.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {readinessFlags.map((f, i) => (
              <div
                key={i}
                className={`rounded-lg p-4 flex gap-3 ${
                  f.severity === "warning"
                    ? "bg-amber-50/60 ring-1 ring-amber-200/60"
                    : "bg-canvas-soft ring-1 ring-ink-200/50"
                }`}
              >
                <AlertCircle
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    f.severity === "warning" ? "text-amber-700" : "text-ink-500"
                  }`}
                />
                <div>
                  <div className="text-[13px] font-medium text-ink-900">
                    {f.title}
                  </div>
                  <p className="text-[12px] text-ink-600 mt-0.5 leading-relaxed">
                    {f.detail}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card accent="brand">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Layers className="h-4 w-4 text-brand-700" />
                <CardTitle>Contract template</CardTitle>
              </div>
              <CardDescription>
                {template.shortDescription} Post-show: enter actuals; the
                waterfall applies locked terms.
              </CardDescription>
            </div>
            <PlainBadge variant="brand">{dealTypeLabel(deal.dealType)}</PlainBadge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-[12px] text-ink-600 font-mono bg-canvas-soft rounded-lg px-4 py-3 ring-1 ring-ink-200/50">
            {template.formulaSummary}
          </div>
          <div className="flex items-start gap-3 rounded-lg bg-ink-50/80 px-4 py-3 ring-1 ring-ink-200/40">
            <FileCheck2 className="h-4 w-4 text-ink-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-[12px] font-medium text-ink-800">
                Agent attestation (DocuSign)
              </div>
              <p className="text-[11.5px] text-ink-500 mt-0.5 leading-relaxed">
                {termsLocked
                  ? `Template and policy locked by ${deal.agentAttestedBy} — post-show is math only.`
                  : `Send offer to ${agentName ?? "agent"} via agent portal before settlement is binding.`}
              </p>
            </div>
          </div>
          {deal.dealNotesFreetext && (
            <div className="rounded-lg bg-amber-50/40 px-4 py-3 ring-1 ring-amber-200/50">
              <div className="text-[11px] font-medium text-amber-900 uppercase tracking-wide mb-1">
                Deal notes (source of truth)
              </div>
              <p className="text-[12px] text-ink-700 leading-relaxed whitespace-pre-wrap">
                {deal.dealNotesFreetext}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {needsAttestation && !termsLocked && (
        <div className="rounded-lg border border-amber-300/80 bg-amber-50/50 px-4 py-3 text-[12.5px] text-amber-950 leading-relaxed">
          <strong>Preview only.</strong> Worksheet math below is illustrative until
          the agent signs in the portal. Coastal Spell disputed because this step
          was skipped.
        </div>
      )}

      <SettlementAttestation
        showId={showId}
        deal={deal}
        settlement={settlement}
        calculatedTotal={calc.totalToArtist}
        agentName={agentName}
      />

      {showRecoupPolicy && (
        <Card>
          <CardHeader>
            <CardTitle>Recoup & expense cap policy</CardTitle>
            <CardDescription>
              Marketing <strong>recoups</strong> are not the same as a marketing{" "}
              <strong>expense</strong> line — recoups are contractual deductions
              (often disputed); expenses are post-show actuals in the cap bucket.
              Only Vs / % net / door deals with both a cap and recoups need this
              choice. Flat deals pay the guarantee; expenses below are reference
              only.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {policyComparison?.differ && (
              <p className="text-[12px] text-ink-600 mb-2">
                Outside cap → {formatMoney(policyComparison.outside)} · Inside cap
                → {formatMoney(policyComparison.inside)}
              </p>
            )}
            {lockedPolicy && (
              <p className="text-[12px] text-brand-800 bg-brand-50/50 rounded-lg px-3 py-2 ring-1 ring-brand-200/50 mb-2">
                Policy locked at offer — change only via deal amendment.
              </p>
            )}
            {(Object.keys(RECOUP_POLICY_LABELS) as RecoupPolicy[]).map(
              (key) => (
                <label
                  key={key}
                  className={`flex gap-3 rounded-lg px-4 py-3 ring-1 transition-colors ${
                    lockedPolicy
                      ? "opacity-60 cursor-not-allowed"
                      : "cursor-pointer"
                  } ${
                    effectivePolicy === key
                      ? "ring-brand-500 bg-brand-50/40"
                      : "ring-ink-200/60 hover:bg-canvas-soft"
                  }`}
                >
                  <input
                    type="radio"
                    name="recoupPolicy"
                    checked={effectivePolicy === key}
                    disabled={!!lockedPolicy}
                    onChange={() => setRecoupPolicy(key)}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-[13px] font-medium text-ink-900">
                      {RECOUP_POLICY_LABELS[key].label}
                    </div>
                    <p className="text-[11.5px] text-ink-500 mt-0.5">
                      {RECOUP_POLICY_LABELS[key].description}
                    </p>
                  </div>
                </label>
              ),
            )}
          </CardContent>
        </Card>
      )}

      <div className="text-center py-10 mb-2">
        <div className="eyebrow text-[10px] text-ink-400 mb-3">
          Total to artist (calculated)
        </div>
        <div
          className="text-[72px] font-mono tabular font-bold text-ink-900 leading-none"
          style={{ letterSpacing: "-0.03em" }}
        >
          {formatMoney(calc.totalToArtist)}
        </div>
        {loggedTotal != null && delta != null && Math.abs(delta) > 0.5 && (
          <div className="text-[12px] text-ink-500 mt-3 max-w-md mx-auto leading-relaxed">
            Logged in system:{" "}
            <span className="font-mono text-ink-800">
              {formatMoney(loggedTotal)}
            </span>
            {" · "}
            <span
              className={
                delta > 0 ? "text-amber-800 font-medium" : "text-rose-700 font-medium"
              }
            >
              {delta > 0 ? "+" : ""}
              {formatMoney(delta)} vs worksheet
            </span>
          </div>
        )}
      </div>

      <Card accent="brand">
        <CardHeader>
          <div>
            <CardTitle>Settlement worksheet</CardTitle>
            <CardDescription className="font-mono">
              {calc.finalFormula}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-ink-100/80">
          {calc.steps.map((step, i) => (
            <WorksheetRow
              key={i}
              label={step.label}
              value={step.value}
              note={step.note}
              deduct={step.deduct}
            />
          ))}
          <div className="pt-3" />
          <div className="flex items-baseline justify-between py-3 font-semibold">
            <span className="text-[13px] text-ink-900">Total to artist</span>
            <span className="text-[18px] font-mono tabular text-ink-900">
              {formatMoney(calc.totalToArtist)}
            </span>
          </div>
        </CardContent>
      </Card>

      {expenses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Expense actuals (post-show)</CardTitle>
            <CardDescription>
              Sound, lights, hospitality, production, backline, etc. Mariana
              enters these after the show. They reduce the artist share only on
              % net, Vs (net), and door — not on flat or % of gross.
              {deal.dealType === "flat" && (
                <>
                  {" "}
                  <span className="text-amber-800">
                    This flat deal: worksheet uses guarantee only; lines here are
                    for venue P&amp;L, not the hero number.
                  </span>
                </>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-ink-100/80">
            {expenses.map((e) => (
              <div
                key={e.id}
                className="py-3 flex justify-between items-center gap-4"
              >
                <div>
                  <div className="text-[13px] text-ink-900">
                    {EXPENSE_LABELS[e.category] ?? e.category}
                    {e.absorbedByVenue && (
                      <span className="text-ink-400 ml-1">(venue absorbed)</span>
                    )}
                  </div>
                  {e.description && (
                    <div className="text-[11px] text-ink-400">{e.description}</div>
                  )}
                </div>
                <div className="font-mono tabular text-[13px]">
                  {formatMoney(e.amount)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {calc.bonusesNotTriggered.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Bonuses not triggered</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-ink-100/80">
            {calc.bonusesNotTriggered.map((b, i) => (
              <div key={i} className="py-3 flex justify-between gap-4">
                <div>
                  <div className="text-[13px] text-ink-600">{b.label}</div>
                  <div className="text-[11px] text-ink-400">{b.reason}</div>
                </div>
                <div className="text-[12px] text-ink-300 line-through font-mono">
                  {formatMoney(b.amount)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function WorksheetRow({
  label,
  value,
  note,
  deduct,
}: {
  label: string;
  value: number;
  note?: string;
  deduct?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between py-2.5">
      <div>
        <div className="text-[13px] text-ink-600">{label}</div>
        {note && (
          <div className="text-[11.5px] text-ink-400 mt-0.5 max-w-md">{note}</div>
        )}
      </div>
      <div
        className={`text-[13.5px] font-mono tabular ${
          deduct ? "text-ink-600" : "text-ink-900"
        }`}
      >
        {deduct ? "−" : ""}
        {formatMoney(Math.abs(value))}
      </div>
    </div>
  );
}

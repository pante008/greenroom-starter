import Link from "next/link";
import { notFound } from "next/navigation";
import { getShowById } from "@/lib/queries";
import { calculateSettlement } from "@/lib/dealMath";
import { isTermsLocked } from "@/lib/offerAttestation";
import { RECOUP_POLICY_LABELS } from "@/lib/settlementTemplates";
import type { RecoupPolicy } from "@/lib/settlementTemplates";
import { SignSettlementForm } from "@/components/portal/sign-settlement-form";
import { formatMoney, formatShowDateFull } from "@/lib/format";
import { ArrowLeft, Lock } from "lucide-react";

export default async function PortalSettlementPage({
  params,
}: {
  params: Promise<{ showId: string }>;
}) {
  const { showId } = await params;
  const data = await getShowById(showId);
  if (!data?.deal) notFound();

  const { artist, agent, deal, ticketSales, expenses, recoups, settlement, venue } =
    data;

  if (!isTermsLocked(deal)) {
    return (
      <div className="max-w-lg mx-auto px-6 py-12">
        <p className="text-[13px] text-ink-700 leading-relaxed">
          Offer not signed yet. The agent must complete the DocuSign envelope
          before post-show settlement review.
        </p>
        <Link
          href={`/portal/sign/${showId}`}
          className="inline-block mt-4 text-[13px] font-medium text-brand-700 hover:underline"
        >
          Sign offer first →
        </Link>
      </div>
    );
  }

  const policy =
    (deal.settlementRecoupPolicy as RecoupPolicy) ?? "outside_expense_cap";
  const calc = calculateSettlement({
    deal,
    ticketSales,
    expenses,
    recoups,
    recoupPolicy: policy,
    venueCapacity: venue?.capacity ?? undefined,
  });

  if (!calc.supported) notFound();

  const policyLabel = deal.settlementRecoupPolicy
    ? RECOUP_POLICY_LABELS[deal.settlementRecoupPolicy as RecoupPolicy].label
    : "locked terms";

  return (
    <div className="max-w-lg mx-auto px-6 py-10">
      <Link
        href="/portal"
        className="inline-flex items-center gap-1 text-[12px] text-ink-500 mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Portal home
      </Link>

      <div className="flex items-center gap-2 text-[12px] text-brand-800 mb-4">
        <Lock className="h-4 w-4" />
        Offer signed · {deal.attestationEnvelopeId}
      </div>

      <h1 className="font-display text-[28px] font-medium text-ink-900">
        {artist?.name}
      </h1>
      <p className="text-[12px] text-ink-500 mt-1">
        {formatShowDateFull(data.show.date)} · Settlement review
      </p>

      <div className="text-center py-8 my-6 rounded-xl bg-[#f0f4fa] ring-1 ring-ink-200/50">
        <div className="text-[10px] uppercase tracking-wide text-ink-500">
          Total to artist (venue worksheet)
        </div>
        <div className="text-[48px] font-mono font-bold text-ink-900 mt-1">
          {formatMoney(calc.totalToArtist)}
        </div>
        <p className="text-[11px] text-ink-500 mt-2 font-mono">{calc.finalFormula}</p>
      </div>

      <SignSettlementForm
        showId={showId}
        artistName={artist?.name ?? "Artist"}
        agentName={agent?.name ?? deal.agentAttestedBy ?? "Agent"}
        calculatedTotal={calc.totalToArtist}
        lockedPolicyLabel={policyLabel}
        existingSignoff={settlement?.agentSignoffText}
      />
    </div>
  );
}

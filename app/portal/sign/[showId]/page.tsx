import Link from "next/link";
import { notFound } from "next/navigation";
import { getShowById } from "@/lib/queries";
import { SignOfferForm } from "@/components/portal/sign-offer-form";
import {
  compareRecoupPolicies,
} from "@/lib/dealMath";
import {
  isTermsLocked,
  requiresOfferAttestation,
  requiresRecoupPolicyOnSign,
} from "@/lib/offerAttestation";
import { formatMoney, formatShowDateFull } from "@/lib/format";
import { ArrowLeft } from "lucide-react";

export default async function PortalSignOfferPage({
  params,
}: {
  params: Promise<{ showId: string }>;
}) {
  const { showId } = await params;
  const data = await getShowById(showId);
  if (!data?.deal) notFound();

  const { show, artist, agent, deal, ticketSales, expenses, recoups } = data;

  if (!requiresOfferAttestation(deal)) {
    return (
      <div className="max-w-lg mx-auto px-6 py-12 text-center">
        <p className="text-[13px] text-ink-600">
          This deal type does not require agent portal attestation.
        </p>
        <Link href="/portal" className="text-brand-700 text-[13px] mt-4 inline-block">
          ← Back to portal
        </Link>
      </div>
    );
  }

  const calcInput = { deal, ticketSales, expenses, recoups };
  const needsRecoupPolicy = requiresRecoupPolicyOnSign(
    deal,
    recoups,
    calcInput,
  );
  const policyComparison = compareRecoupPolicies(calcInput);
  const signed = isTermsLocked(deal);

  return (
    <div className="max-w-lg mx-auto px-6 py-10">
      <Link
        href="/portal"
        className="inline-flex items-center gap-1 text-[12px] text-ink-500 hover:text-ink-900 mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All offers
      </Link>

      <p className="text-[12px] text-ink-500 mb-1">
        {formatShowDateFull(show.date)} · The Crescent Nashville
      </p>

      <SignOfferForm
        showId={showId}
        deal={deal}
        artistName={artist?.name ?? "Artist"}
        agentName={agent?.name ?? "Agent"}
        needsRecoupPolicy={needsRecoupPolicy}
        policyComparison={
          policyComparison
            ? {
                outside: policyComparison.outside,
                inside: policyComparison.inside,
              }
            : null
        }
        alreadySigned={signed}
        envelopeId={deal.attestationEnvelopeId}
      />

      {deal.guaranteeAmount != null && (
        <p className="text-[11px] text-ink-400 mt-4 text-center">
          Guarantee {formatMoney(deal.guaranteeAmount)}
          {deal.expenseCap != null &&
            ` · Expense cap ${formatMoney(deal.expenseCap)}`}
        </p>
      )}
    </div>
  );
}

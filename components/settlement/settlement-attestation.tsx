import Link from "next/link";
import type { Deal, Settlement } from "@/db/schema";
import type { RecoupPolicy } from "@/lib/settlementTemplates";
import { RECOUP_POLICY_LABELS } from "@/lib/settlementTemplates";
import {
  isTermsLocked,
  requiresOfferAttestation,
  portalSignUrl,
  portalSettlementUrl,
} from "@/lib/offerAttestation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { PlainBadge } from "@/components/ui/badge";
import { FileSignature, Lock, AlertTriangle, ExternalLink } from "lucide-react";
import { formatMoney } from "@/lib/format";

type Props = {
  showId: string;
  deal: Deal;
  settlement: Settlement | null;
  calculatedTotal: number;
  agentName?: string | null;
};

/** Booker view only — signing happens in agent portal, not here. */
export function SettlementAttestation({
  showId,
  deal,
  settlement,
  calculatedTotal,
  agentName,
}: Props) {
  const needsAttestation = requiresOfferAttestation(deal);
  const locked = isTermsLocked(deal);

  if (!needsAttestation) return null;

  return (
    <div className="space-y-6">
      <Card accent={locked ? "brand" : "amber"}>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                {locked ? (
                  <Lock className="h-4 w-4 text-brand-700" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                )}
                <CardTitle>
                  {locked ? "Contract locked (DocuSign)" : "Agent signature required"}
                </CardTitle>
              </div>
              <CardDescription>
                {locked
                  ? "Terms were signed in the agent portal. Settlement below is calculation on actuals only — agents cannot deny the locked split later."
                  : `Send the offer to ${agentName ?? "the agent"} via DocuSign before trusting this worksheet.`}
              </CardDescription>
            </div>
            {locked ? (
              <PlainBadge variant="brand">Signed</PlainBadge>
            ) : (
              <PlainBadge variant="amber">Unsigned</PlainBadge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {locked ? (
            <div className="text-[12.5px] text-ink-700 leading-relaxed space-y-2">
              <p>
                <strong>{deal.agentAttestedBy}</strong> ·{" "}
                {deal.termsLockedAt?.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
                {deal.settlementRecoupPolicy && (
                  <>
                    {" "}
                    ·{" "}
                    {
                      RECOUP_POLICY_LABELS[
                        deal.settlementRecoupPolicy as RecoupPolicy
                      ].label
                    }
                  </>
                )}
              </p>
              <p className="font-mono text-[11px] text-ink-500">
                {deal.attestationEnvelopeId}
              </p>
              <p>
                Worksheet total at current actuals:{" "}
                <strong className="font-mono">{formatMoney(calculatedTotal)}</strong>
              </p>
            </div>
          ) : (
            <p className="text-[12.5px] text-amber-900 bg-amber-50/60 rounded-lg px-4 py-3 ring-1 ring-amber-200/60 leading-relaxed">
              Mariana cannot lock contract terms from the venue app. Open the agent
              portal so the agent signs the template
              {deal.dealType === "vs" ? " and recoup policy" : ""} — prevents
              disputes like Coastal Spell ($720).
            </p>
          )}
          <div className="flex flex-wrap gap-4">
            <Link
              href={portalSignUrl(showId)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-700 hover:underline"
            >
              <FileSignature className="h-3.5 w-3.5" />
              {locked ? "View signed offer" : "Open agent portal to sign"}
              <ExternalLink className="h-3 w-3 opacity-60" />
            </Link>
            {locked && (
              <Link
                href={portalSettlementUrl(showId)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-600 hover:text-ink-900"
              >
                Agent settlement review
                <ExternalLink className="h-3 w-3 opacity-60" />
              </Link>
            )}
          </div>
        </CardContent>
      </Card>

      {locked && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[14px]">Agent settlement sign-off</CardTitle>
            <CardDescription>
              Recorded in agent portal after the show (not entered by booker).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {settlement?.agentSignoffText ? (
              <p className="text-[13px] text-ink-800 italic leading-relaxed">
                &ldquo;{settlement.agentSignoffText}&rdquo;
                <span className="block text-[11px] text-ink-400 not-italic mt-2">
                  {settlement.agentSignedAt?.toLocaleDateString()}
                </span>
              </p>
            ) : (
              <p className="text-[12px] text-ink-500">
                Pending — agent can confirm the worksheet in{" "}
                <Link
                  href={portalSettlementUrl(showId)}
                  className="text-brand-700 hover:underline"
                >
                  settlement review
                </Link>
                .
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

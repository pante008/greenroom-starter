import Link from "next/link";
import { FileSignature, ExternalLink, Lock, AlertTriangle } from "lucide-react";
import type { Deal } from "@/db/schema";
import {
  isTermsLocked,
  requiresOfferAttestation,
  portalSignUrl,
} from "@/lib/offerAttestation";
import { RECOUP_POLICY_LABELS } from "@/lib/settlementTemplates";
import type { RecoupPolicy } from "@/lib/settlementTemplates";
import { PlainBadge } from "@/components/ui/badge";

type Props = {
  showId: string;
  deal: Deal;
  agentName?: string | null;
};

export function OfferAttestationBanner({ showId, deal, agentName }: Props) {
  if (!requiresOfferAttestation(deal)) return null;

  const locked = isTermsLocked(deal);
  const signUrl = portalSignUrl(showId);

  return (
    <div
      className={`mb-8 rounded-xl border p-5 flex gap-4 ${
        locked
          ? "border-brand-200/60 bg-brand-50/30"
          : "border-amber-200/60 bg-amber-50/40"
      }`}
    >
      {locked ? (
        <Lock className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" />
      ) : (
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <span className="text-[13px] font-semibold text-ink-900">
            {locked ? "Contract signed (DocuSign)" : "Awaiting agent signature"}
          </span>
          {locked && <PlainBadge variant="brand">Terms locked</PlainBadge>}
          {!locked && <PlainBadge variant="amber">Action required</PlainBadge>}
        </div>
        {locked ? (
          <p className="text-[12.5px] text-ink-600 leading-relaxed">
            <strong>{deal.agentAttestedBy}</strong> signed via agent portal on{" "}
            {deal.termsLockedAt?.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
            {deal.settlementRecoupPolicy && (
              <>
                {" "}
                — recoup policy:{" "}
                <strong>
                  {
                    RECOUP_POLICY_LABELS[
                      deal.settlementRecoupPolicy as RecoupPolicy
                    ].label
                  }
                </strong>
              </>
            )}
            . Envelope{" "}
            <code className="font-mono text-[11px] bg-white/80 px-1 rounded">
              {deal.attestationEnvelopeId}
            </code>
            . Post-show settlement is calculation only; terms cannot be
            renegotiated in email.
          </p>
        ) : (
          <p className="text-[12.5px] text-ink-600 leading-relaxed">
            Send this offer to{" "}
            <strong>{agentName ?? "the artist&apos;s agent"}</strong> to sign in
            the agent portal (DocuSign). Until they lock the template
            {deal.dealType === "vs" ? " and recoup policy" : ""}, settlement
            math is not binding — this is how Coastal Spell should have worked.
          </p>
        )}
        <div className="flex flex-wrap gap-3 mt-3">
          <Link
            href={signUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-700 hover:text-brand-800 hover:underline"
          >
            <FileSignature className="h-3.5 w-3.5" />
            {locked ? "View signed envelope" : "Open agent portal (sign offer)"}
            <ExternalLink className="h-3 w-3 opacity-60" />
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Deal } from "@/db/schema";
import type { RecoupPolicy } from "@/lib/settlementTemplates";
import { RECOUP_POLICY_LABELS, DEAL_TEMPLATES } from "@/lib/settlementTemplates";
import { signOfferViaAgentPortal } from "@/app/actions/agent-attestation";
import { formatMoney } from "@/lib/format";

type Props = {
  showId: string;
  deal: Deal;
  artistName: string;
  agentName: string;
  needsRecoupPolicy: boolean;
  policyComparison: { outside: number; inside: number } | null;
  alreadySigned: boolean;
  envelopeId?: string | null;
};

export function SignOfferForm({
  showId,
  deal,
  artistName,
  agentName,
  needsRecoupPolicy,
  policyComparison,
  alreadySigned,
  envelopeId,
}: Props) {
  const router = useRouter();
  const [policy, setPolicy] = useState<RecoupPolicy>("inside_expense_cap");
  const [agreed, setAgreed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const template = DEAL_TEMPLATES[deal.dealType];

  if (alreadySigned) {
    return (
      <div className="rounded-xl bg-brand-50/50 ring-1 ring-brand-200/60 p-6 text-[13px] text-ink-700 leading-relaxed">
        <p className="font-semibold text-ink-900 mb-2">Envelope completed</p>
        <p>
          Signed by <strong>{deal.agentAttestedBy}</strong> on{" "}
          {deal.termsLockedAt?.toLocaleDateString()}. Recoup policy locked. The
          venue cannot change interpretation at settlement.
        </p>
        {envelopeId && (
          <p className="font-mono text-[11px] mt-3 text-ink-500">{envelopeId}</p>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white ring-1 ring-ink-200/80 shadow-sm overflow-hidden">
      <div className="bg-[#1a2b4a] text-white px-6 py-4">
        <div className="text-[10px] uppercase tracking-widest opacity-70">
          DocuSign · Complete with Greenroom
        </div>
        <h2 className="text-[18px] font-semibold mt-1">Sign offer — {artistName}</h2>
      </div>

      <div className="p-6 space-y-6">
        <div>
          <div className="text-[11px] font-semibold uppercase text-ink-500 mb-1">
            Contract template
          </div>
          <p className="text-[14px] font-medium text-ink-900">{template.name}</p>
          <p className="text-[12px] text-ink-600 mt-1">{template.formulaSummary}</p>
        </div>

        {deal.dealNotesFreetext && (
          <div className="rounded-lg bg-amber-50/50 px-4 py-3 text-[12px] text-ink-700 ring-1 ring-amber-200/50">
            {deal.dealNotesFreetext}
          </div>
        )}

        {needsRecoupPolicy && policyComparison && (
          <div>
            <div className="text-[11px] font-semibold uppercase text-ink-500 mb-2">
              Select binding recoup policy (required)
            </div>
            <p className="text-[12px] text-ink-600 mb-3">
              This choice fixes the Coastal Spell–class fork. You cannot dispute
              a different read after the show.
            </p>
            {(Object.keys(RECOUP_POLICY_LABELS) as RecoupPolicy[]).map((key) => (
              <label
                key={key}
                className={`flex gap-3 rounded-lg px-4 py-3 mb-2 cursor-pointer ring-1 ${
                  policy === key
                    ? "ring-[#1a2b4a] bg-[#f0f4fa]"
                    : "ring-ink-200/60"
                }`}
              >
                <input
                  type="radio"
                  name="policy"
                  checked={policy === key}
                  onChange={() => setPolicy(key)}
                  className="mt-1"
                />
                <div>
                  <div className="text-[13px] font-medium text-ink-900">
                    {RECOUP_POLICY_LABELS[key].label}
                  </div>
                  <p className="text-[11px] text-ink-500 mt-0.5">
                    {RECOUP_POLICY_LABELS[key].description}
                  </p>
                  <p className="text-[11px] font-mono text-ink-600 mt-1">
                    Illustrative total at offer:{" "}
                    {formatMoney(
                      key === "outside_expense_cap"
                        ? policyComparison.outside
                        : policyComparison.inside,
                    )}
                  </p>
                </div>
              </label>
            ))}
          </div>
        )}

        <label className="flex gap-3 items-start cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1"
          />
          <span className="text-[12px] text-ink-700 leading-relaxed">
            I, <strong>{agentName}</strong>, agree that this template and
            {needsRecoupPolicy ? " recoup policy are" : " terms are"} binding for
            settlement at The Crescent. Post-show adjustments are limited to
            actual ticket and expense data, not reinterpretation of the deal.
          </span>
        </label>

        {error && <p className="text-[12px] text-rose-700">{error}</p>}

        <button
          type="button"
          disabled={pending || !agreed}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              try {
                await signOfferViaAgentPortal(showId, {
                  recoupPolicy: needsRecoupPolicy ? policy : undefined,
                  signerName: agentName,
                  agreed,
                });
                router.refresh();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Signing failed");
              }
            });
          }}
          className="w-full rounded-lg bg-[#ffcc00] text-[#1a2b4a] text-[14px] font-bold py-3 hover:bg-[#f5c400] disabled:opacity-50"
        >
          {pending ? "Signing…" : "Finish signing"}
        </button>
      </div>
    </div>
  );
}

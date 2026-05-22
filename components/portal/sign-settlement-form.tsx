"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signSettlementViaAgentPortal } from "@/app/actions/agent-attestation";
import { formatMoney } from "@/lib/format";

type Props = {
  showId: string;
  artistName: string;
  agentName: string;
  calculatedTotal: number;
  lockedPolicyLabel: string;
  existingSignoff?: string | null;
};

export function SignSettlementForm({
  showId,
  artistName,
  agentName,
  calculatedTotal,
  lockedPolicyLabel,
  existingSignoff,
}: Props) {
  const router = useRouter();
  const [text, setText] = useState(
    existingSignoff ??
      `Worksheet total ${formatMoney(calculatedTotal)} confirmed per ${lockedPolicyLabel} signed at offer.`,
  );
  const [agreed, setAgreed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (existingSignoff) {
    return (
      <div className="rounded-xl bg-brand-50/50 ring-1 ring-brand-200/60 p-5 text-[13px] italic text-ink-800">
        &ldquo;{existingSignoff}&rdquo;
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white ring-1 ring-ink-200/80 p-6 space-y-4">
      <h3 className="text-[15px] font-semibold text-ink-900">
        Post-show settlement acknowledgment
      </h3>
      <p className="text-[12px] text-ink-600">
        {artistName} — total to artist per locked terms:{" "}
        <strong className="font-mono">{formatMoney(calculatedTotal)}</strong>
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        className="w-full rounded-lg border border-ink-200 px-3 py-2 text-[13px]"
      />
      <label className="flex gap-2 items-start text-[12px] text-ink-700">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5"
        />
        I, {agentName}, confirm the venue worksheet matches the offer I signed.
        I will not reopen interpretation of recoup vs expense cap.
      </label>
      {error && <p className="text-[12px] text-rose-700">{error}</p>}
      <button
        type="button"
        disabled={pending || !agreed}
        onClick={() => {
          startTransition(async () => {
            try {
              await signSettlementViaAgentPortal(showId, {
                signoffText: text,
                agreed,
              });
              router.refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Failed");
            }
          });
        }}
        className="w-full rounded-lg bg-[#ffcc00] text-[#1a2b4a] font-bold py-2.5 text-[13px] disabled:opacity-50"
      >
        {pending ? "Saving…" : "Sign settlement worksheet"}
      </button>
    </div>
  );
}

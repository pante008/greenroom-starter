import Link from "next/link";
import { getPortalOfferQueue } from "@/lib/queries";
import { formatShowDateFull } from "@/lib/format";
import { DealTypeBadge } from "@/components/ui/badge";
import { portalSignUrl, portalSettlementUrl } from "@/lib/offerAttestation";
import { FileSignature, CheckCircle2, Clock } from "lucide-react";

export default async function PortalHomePage() {
  const { pending, signed } = await getPortalOfferQueue();

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="mb-10">
        <div className="eyebrow text-[10px] text-ink-500 mb-2">Signed in as</div>
        <h1 className="font-display text-[32px] font-medium text-ink-900">
          Agent workspace
        </h1>
        <p className="text-[13px] text-ink-600 mt-2 leading-relaxed max-w-xl">
          Review and sign offers before the show. Once you sign, recoup policy
          and template terms are locked — post-show settlement at the venue is
          only math on actuals, not a second negotiation.
        </p>
      </div>

      <section className="mb-12">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="h-4 w-4 text-amber-700" />
          <h2 className="text-[15px] font-semibold text-ink-900">
            Awaiting your signature ({pending.length})
          </h2>
        </div>
        {pending.length === 0 ? (
          <p className="text-[13px] text-ink-500 rounded-lg bg-white ring-1 ring-ink-200/60 p-4">
            No pending offers. Try{" "}
            <Link
              href="/portal/sign/show_coastal_spell_dispute"
              className="text-brand-700 font-medium hover:underline"
            >
              Coastal Spell
            </Link>{" "}
            from the dispute thread.
          </p>
        ) : (
          <ul className="space-y-2">
            {pending.map((row) => (
              <li key={row.show.id}>
                <Link
                  href={portalSignUrl(row.show.id)}
                  className="flex items-center justify-between gap-4 rounded-lg bg-white ring-1 ring-ink-200/60 px-4 py-3.5 hover:ring-brand-300 transition-colors"
                >
                  <div>
                    <div className="text-[14px] font-medium text-ink-900">
                      {row.artist?.name}
                    </div>
                    <div className="text-[12px] text-ink-500 mt-0.5">
                      {formatShowDateFull(row.show.date)} · The Crescent
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {row.deal && <DealTypeBadge type={row.deal.dealType} />}
                    <span className="text-[12px] font-medium text-brand-700">
                      Sign offer →
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex items-center gap-2 mb-4">
          <CheckCircle2 className="h-4 w-4 text-brand-700" />
          <h2 className="text-[15px] font-semibold text-ink-900">
            Signed offers (sample)
          </h2>
        </div>
        <ul className="space-y-2">
          {signed.length === 0 ? (
            <p className="text-[13px] text-ink-500">None yet — sign an offer above.</p>
          ) : (
            signed.map((row) => (
              <li key={row.show.id}>
                <div className="flex items-center justify-between gap-4 rounded-lg bg-white/80 ring-1 ring-ink-200/50 px-4 py-3">
                  <div>
                    <div className="text-[14px] font-medium text-ink-900">
                      {row.artist?.name}
                    </div>
                    <div className="text-[11px] text-ink-400 font-mono mt-0.5">
                      {row.deal?.attestationEnvelopeId ?? "—"}
                    </div>
                  </div>
                  <div className="flex gap-3 text-[12px]">
                    <Link
                      href={portalSignUrl(row.show.id)}
                      className="text-ink-500 hover:text-ink-900"
                    >
                      View offer
                    </Link>
                    <Link
                      href={portalSettlementUrl(row.show.id)}
                      className="text-brand-700 font-medium hover:underline"
                    >
                      Settlement review
                    </Link>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}

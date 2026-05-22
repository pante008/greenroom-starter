import Link from "next/link";
import { Logomark } from "@/components/brand/logo";
import { FileSignature, ArrowLeft } from "lucide-react";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f4f6f8] flex flex-col">
      <header className="border-b border-ink-200/80 bg-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/portal" className="flex items-center gap-2.5">
            <Logomark size={28} />
            <div>
              <div className="font-display text-[15px] font-medium text-ink-900">
                Greenroom Agent Portal
              </div>
              <div className="text-[10px] text-ink-400 uppercase tracking-wider">
                DocuSign · Offer & settlement
              </div>
            </div>
          </Link>
        </div>
        <Link
          href="/shows"
          className="inline-flex items-center gap-1.5 text-[12px] text-ink-500 hover:text-ink-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Venue app (booker)
        </Link>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t border-ink-200/60 bg-white px-6 py-3 text-center text-[11px] text-ink-400">
        <FileSignature className="h-3 w-3 inline mr-1 opacity-60" />
        Simulated DocuSign envelope — signatures are legally binding in-product
        for settlement math.
      </footer>
    </div>
  );
}

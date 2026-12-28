import type { Metadata } from "next";
import { LegalShell } from "@/components/LegalShell";
import { RefundContent } from "@/components/LegalSections";

export const metadata: Metadata = { title: "Refund Policy" };

export default function RefundPage() {
  return (
    <LegalShell
      title={{ bn: "রিফান্ড নীতি / Refund Policy", en: "Refund Policy" }}
      updated={{ bn: "সর্বশেষ হালনাগাদ: ২৭ ডিসেম্বর ২০২৬", en: "Last updated: 27 December 2026" }}
    >
      <RefundContent />
    </LegalShell>
  );
}

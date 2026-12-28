import type { Metadata } from "next";
import { LegalShell } from "@/components/LegalShell";
import { TermsContent } from "@/components/LegalSections";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <LegalShell
      title={{ bn: "শর্তাবলী / Terms of Use", en: "Terms of Use" }}
      updated={{ bn: "সর্বশেষ হালনাগাদ: ২৭ ডিসেম্বর ২০২৬", en: "Last updated: 27 December 2026" }}
    >
      <TermsContent />
    </LegalShell>
  );
}

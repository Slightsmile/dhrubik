import type { Metadata } from "next";
import { LegalShell } from "@/components/LegalShell";
import { PrivacyContent } from "@/components/LegalSections";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalShell
      title={{ bn: "প্রাইভেসি পলিসি / Privacy Policy", en: "Privacy Policy" }}
      updated={{ bn: "সর্বশেষ হালনাগাদ: ২৭ ডিসেম্বর ২০২৬", en: "Last updated: 27 December 2026" }}
    >
      <PrivacyContent />
    </LegalShell>
  );
}

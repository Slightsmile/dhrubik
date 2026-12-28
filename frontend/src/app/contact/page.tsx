import type { Metadata } from "next";
import { LegalShell } from "@/components/LegalShell";
import { ContactContent } from "@/components/LegalSections";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <LegalShell
      title={{ bn: "যোগাযোগ / Contact", en: "Contact" }}
      updated={{ bn: "সাপোর্ট টিম · সাধারণত ২ কর্মদিবসের মধ্যে উত্তর", en: "Support team · usually replies within 2 working days" }}
    >
      <ContactContent />
    </LegalShell>
  );
}

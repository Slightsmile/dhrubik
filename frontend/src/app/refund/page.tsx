import type { Metadata } from "next";
import { LegalShell } from "@/components/LegalShell";
import { PRO_DURATION_DAYS, PRO_PRICE_BDT, PRO_REFUND_DAYS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Refund Policy" };

export default function RefundPage() {
  return (
    <LegalShell title="রিফান্ড নীতি / Refund Policy" updated="সর্বশেষ হালনাগাদ: ২৭ ডিসেম্বর ২০২৬">
      <section>
        <h2>Pro মূল্য ও মেয়াদ</h2>
        <p>
          Pro প্ল্যানের মূল্য ৳{PRO_PRICE_BDT} প্রতি {PRO_DURATION_DAYS} দিন। স্বয়ংক্রিয় রিনিউয়াল নেই — মেয়াদ শেষ হলে আপনি নিজে থেকেই Free প্ল্যানে ফিরে যাবেন।
        </p>
      </section>
      <section>
        <h2>রিফান্ড</h2>
        <ul>
          <li>প্রথমবার Pro নেওয়ার {PRO_REFUND_DAYS} দিনের মধ্যে সাহায্য চাইলে, যাচাই শেষে রিফান্ডের ব্যবস্থা করা হবে।</li>
          <li>রিফান্ড আবেদনের জন্য আপনার পেমেন্ট রেফারেন্স ও অ্যাকাউন্টের ইমেইল পাঠান।</li>
          <li>অপব্যবহার বা শর্ত ভাঙার ক্ষেত্রে আবেদন বাতিল হতে পারে।</li>
        </ul>
      </section>
      <section>
        <h2>লঞ্চ অফার</h2>
        <p>পেমেন্ট গেটওয়ে চালু হওয়ার আগে Pro কার্ড ছাড়াই চালু করার লঞ্চ অফার চালু থাকলে সেখানে কোনো টাকা নেওয়া হয় না; তাই রিফান্ড প্রযোজ্য নয়।</p>
      </section>
      <section>
        <h2>কীভাবে যোগাযোগ করবেন</h2>
        <p>রিফান্ড বা বিলিং সংক্রান্ত যেকোনো প্রশ্নে আমাদের ইমেইল করুন। আমরা সাধারণত ২ কর্মদিবসের মধ্যে উত্তর দিই।</p>
      </section>
    </LegalShell>
  );
}

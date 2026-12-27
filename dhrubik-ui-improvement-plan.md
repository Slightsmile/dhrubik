# Dhrubik — Frontend/UI Analysis & Improvement Plan
Audited live 27 Dec 2026: landing, register, login, dashboard, exam, results, Mistake Vault, AI Coach, profile, upgrade, admin (via public demo accounts), 404.

## Rating: 6.5/10 overall
Visual design/brand 8 · Landing copy 7 · Conversion/trust 4 · Navigation 6 · Auth 5 · Dashboard 6 · Exam 7 (exit flow 2) · Results/analytics 5 · Mistake Vault 5 · AI Coach 3 (offline) · Pricing/upgrade 3 · Profile 4 · Admin 6 · Accessibility 6 · Loading/empty/error 4

Verdict: visually well above typical student-built standard — coherent cream/green system, strong type, consistent cards. Problems are not taste: (1) unfinished-product leakage (public demo credentials incl. Admin, simulated checkout, AI offline, default 404), (2) missing trust/conversion content (no price, no testimonials, no FAQ, no legal/contact), (3) functional defects (exam Leave submits instantly, empty states, charts, contradictory AI plan).

## P0 — fix before anyone else sees it
1. Remove/gate public demo accounts on /login (anyone gets Admin: users, revenue, question delete). Keep demo logins in README/submission email only. Clear prefilled email+password after logout.
2. AI Coach is offline in production (Gemini key missing) yet landing sells it and page renders a contradictory 7-day plan ("0 answered… every topic holding up well" + full D1–D7 plan referencing a non-existent "subject practice" mode). Configure key + empty-state gate ("complete one mock to unlock"), or remove AI claims.
3. Exam "Leave" exits with NO confirmation and auto-submits/scores. Add dialog: Submit now / Keep going / Discard attempt.

---

# PART 1 — LANDING PAGE, section by section (Bangla-first)

Language decision: BCS aspirants think in Bangla. Make landing Bangla primary with English toggle (বাংলা | EN in header, persist choice), Hind Siliguri for Bangla, Inter for English/numbers. Keep product names (Full Mock, Mistake Vault) in English as terms, explain in Bangla. Every section below gives ready Bangla copy.

## 1. Header (currently: logo, Modes/Features/How it works/Plans, Log in, Start free; NOT sticky)
- Make sticky with blur background; active-section underline; 44px tap targets; add বাংলা/EN toggle; mobile hamburger or bottom CTA bar.
- Bangla nav: মোডসমূহ · ফিচার · কীভাবে কাজ করে · প্ল্যান | লগ ইন | ফ্রি শুরু করুন

## 2. Hero (currently strongest screen; H1 "Practice the BCS Preliminary like it's the real thing." + exam mock)
Issues: real BCS Prelim is 200 Q/120 min, yours is 100/60 — claim undermines trust; palette mock cropped at 24/100; no social proof near CTA; "one mock a day" conflicts with Plans (1 Full + 1 Quick daily); narrow column floats on wide screens.
- Reframe honestly: "অর্ধেক পেপার, পুরো চাপ" / half-paper simulation, same marking rules.
- Bangla H1 options: "বিসিএস প্রিলিমিনারির প্রস্তুতি, আসল পরীক্ষার মতোই।" Sub: "সময় ধরে মক পরীক্ষা, যাতায়াতের পথে কুইক রান, ভুলগুলো মনে রাখা Mistake Vault, আর ফলাফল থেকে তৈরি AI স্টাডি প্ল্যান।"
- CTA: "ফ্রি অ্যাকাউন্ট খুলুন →" / "কীভাবে কাজ করে দেখুন"; reassurance: "প্রতিদিন একটি মক সম্পূর্ণ ফ্রি। কার্ড লাগবে না।" (match Plans exactly)
- Fix mock palette (show full grid faded or "১০০টি প্রশ্ন" chip), add social proof line under CTA (real numbers only — e.g. questions in bank, subjects covered; never invent users).
- Widen container on ≥1440px, reduce empty cream margins.

## 3. Stats strip (100 Q / 60 min / +1 −0.5 / 40% pass)
Format specs, not trust. Replace/augment with trust numbers: প্রশ্ন ব্যাংকে X+ প্রশ্ন · ১০টি বিষয় · প্রতিটি প্রশ্নে ব্যাখ্যা · সার্ভার-সাইড টাইমার. Keep marking rules as small chips.

## 4. Modes — "Three ways to practice"
Issues: cards not clickable (dead ends); Mistake Vault is Pro but card doesn't say so; no syllabus/subject coverage anywhere.
- Make each card a link to register with mode preselected; add "Pro" badge on Vault card; add per-card CTA "শুরু করুন →".
- Bangla: "পুরো পেপার দিন, অথবা অল্প অল্প করে এগিয়ে যান।" Full Mock: "১০০ প্রশ্ন · ৬০ মিনিট — আসল পরীক্ষার মতোই নেগেটিভ মার্কিং ও পাস মার্ক।" Quick Run: "৫০ প্রশ্ন · ৩০ মিনিট — যাতায়াত বা ফাঁকা সময়ের জন্য।" Mistake Vault: "আপনার ভুল উত্তরগুলো — ঠিক না করা পর্যন্ত ফিরে আসবে। আয়ত্ত হলে ভল্ট থেকে বেরিয়ে যাবে।"
- NEW section after Modes: Syllabus coverage — ১০টি বিষয় with question counts/weighting (বাংলা ভাষা ও সাহিত্য, English, বাংলাদেশ বিষয়াবলি, আন্তর্জাতিক, ভূগোল, বিজ্ঞান, কম্পিউটার, গণিত, মানসিক দক্ষতা, নৈতিকতা). Mirror real BCS weightings in mocks too (currently uniform 10/subject — credibility issue).

## 5. Features — "Why Dhrubik"
Issues: AI promoted while offline; no screenshots except hero; omits analytics differentiators.
- Add real screenshots (results donut, Vault, AI plan) in phone frames; only claim AI when it works.
- Bangla headings: "যে ঘড়ির সঙ্গে তর্ক চলে না" (server timer), "ফলাফলের ওপর AI কোচ", "আপনার ফোনের জন্যই তৈরি", + add "বিষয়ভিত্তিক দুর্বলতা বিশ্লেষণ".

## 6. How it works (3 steps)
Issues: missing green eyebrow (inconsistent), "thirty seconds" unverified, no visuals.
- Add eyebrow "কীভাবে কাজ করে", small screenshot/icon per step, honest timing copy: "এক মিনিটেই অ্যাকাউন্ট — কার্ড লাগবে না। নিজের টার্গেট বিসিএস ব্যাচ বেছে নিন।"

## 7. Plans — Free vs Pro (CRITICAL: no price anywhere)
- Publish price in BDT with duration + payment methods (bKash/Nagad/card): e.g. "Pro — ৳___/মাস" (your decision; suggest anchoring vs coaching-guide prices). Add comparison table, "সবচেয়ে জনপ্রিয়" badge, refund/renewal line.
- Bangla: "ফ্রি শুরু করুন। পরীক্ষা কাছে এলে Pro নিন।" Free: "প্রতিদিন ১টি Full Mock · ১টি Quick Run · বিষয়ভিত্তিক স্কোর". Pro: "আনলিমিটেড মক ও কুইক রান · Mistake Vault · AI ব্যাখ্যা ও স্টাডি প্ল্যান".

## 8. NEW: Testimonials + FAQ (both missing)
- Testimonials: only real quotes (beta users/friends with permission) — never fabricate.
- FAQ Bangla: নেগেটিভ মার্কিং কীভাবে হয়? প্রশ্ন কি আসল বিসিএস সিলেবাস অনুযায়ী? পেমেন্ট কীভাবে করব (বিকাশ/নগদ)? Pro বাতিল/রিফান্ড? ইন্টারনেট ছাড়া চলবে? আমার ডেটা নিরাপদ তো?

## 9. Final CTA ("Your next mock is waiting." + Bangla line — good)
- Make fully Bangla: "আপনার পরের মক পরীক্ষা অপেক্ষা করছে। আজই শুরু করুন — প্রথম দিনের মক সম্পূর্ণ ফ্রি।" Add countdown-free urgency only if real (exam date if known).

## 10. Footer (currently logo + one line — major trust/legal gap)
- Add: About, Contact (email/WhatsApp), Privacy, Terms, Refund policy, social links, copyright + owner identity, language toggle repeat.

## Landing cross-cutting
Sticky header · Bangla/EN toggle everywhere (not decorative Bangla) · OG/social cards + Bangla meta description for SEO ("বিসিএস প্রিলিমিনারি মক টেস্ট") · branded 404 with home link · contrast fix on muted grey small text · skeleton loaders instead of bare spinners/logo flash.

---

# PART 2 — DASHBOARDS & APP

## Auth (/register, /login) — 5/10
P0 demo accounts (above). Add: Forgot password (missing!), show/hide password, password rules hint, Terms/Privacy consent line, Google sign-in, batch as select (৪৫তম/৪৬তম/৪৭তম…) not free text, email-verification messaging, Bangla labels with EN toggle.

## Student dashboard — 6/10
- Free demo starts capped ("1 of 1 used") — seed/reset demo daily or exempt demo accounts; disabled Start needs explanation + reset countdown + path forward.
- Add: streak, today's plan summary, weakest subject widget, continue-where-left-off, score trend sparkline. Currently mostly two Start buttons + demoralizing 0.0 seed attempts.
- Fix nav double-highlight bug + blank grey pill flash; avatar menu; logout confirmation; mobile header crowding (5 nav + badge + name + logout at 360px → bottom nav bar on mobile: হোম · ভল্ট · AI কোচ · ফলাফল · প্রোফাইল).

## Exam interface — 7/10 (exit 2/10)
- P0 Leave confirmation (above). Pre-exam instructions screen (rules, −0.5 marking, autosave) and start clock AFTER load (timer showed 29:47 at first render — loading eats exam time).
- "Saved ✓ / সংরক্ষিত" autosave indicator (landing promises server saving — show it).
- Palette: answered+marked needs distinct state (currently marked color overrides answered); legend orphan wrap fix.
- Keyboard shortcuts 1–4/A–D + arrows with hint; radio-group semantics; Start button loading state (double-click risk); reduce desktop dead space; skeleton loading with label.

## Results & analytics — 5/10
- Fix "Marking your exam…" copy on old results; donut partial-arc bug at 0 answered + legend; blank chart at 0 scores → empty state with CTA; truncated axis labels; copy typos "pass mark40%", Practise/Practice, "Why:" run-on, duplicated question text in accordion.
- "Topics to work on" must hide no-data topics (currently 8 topics with "—" listed as weaknesses).
- Hide/disable "Take another exam" when daily cap exhausted (show reset time).
- Add: trend-over-time chart, percentile/rank (only with real user base), share result card (Bangla, for Facebook/WhatsApp — viral loop), download PDF report.

## Mistake Vault — 5/10
- Currently 50 skipped questions in one dump: add subject/topic filter, search, pagination, retry-quiz mode (the core promise!), mastery progress + "mastered ✓ leaves vault" state, chevron affordances, separate Wrong vs Skipped, dedupe logic.
- Free paywall: show price + blurred preview of user's own mistakes count ("আপনার ২৩টি ভুল জমে আছে") to convert.

## AI Coach — 3/10
- P0 above. Then: plan tasks must map to real modes, checkboxes + progress + dates, regenerate button, Bangla explanations option (AI explain in Bangla = killer feature for BCS), cache explanations per question to control cost.

## Upgrade/pricing — 3/10
- Price/duration/currency/payment methods (bKash/Nagad first for BD students), renewal/refund terms, remove "simulated checkout" wording before real users, invoice/receipt.

## Profile — 4/10
- Change password, delete account, language preference, notification preferences, billing/subscription management, target batch + exam date editing.

## Admin — 6/10
- Bulk question import (CSV/JSON) — unscalable without it; audit log; confirm dialogs on delete; fix truncated search placeholder; larger icon targets; mobile table overflow; question quality workflow (draft/review/publish), duplicate detection, explanation-required rule.

## Priority order
P0 (today): remove public demo/Admin, clear logout credentials, AI fix-or-unclaim, Leave confirmation.
P1 (this week): Pro price everywhere, footer legal/contact, FAQ, sticky header, forgot/show password + consent, branded 404, nav highlight bug, chart/empty states, copy typos, Bangla landing + toggle.
P2 (next): clickable mode cards + Pro badges, syllabus section, Vault filters/retry/mastery, dashboard widgets, exam shortcuts/autosave indicator, admin bulk import, testimonials, share cards, mobile QA at 360×740.

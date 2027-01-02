# Dhrubik v2 — Re-rating, Remaining Fixes, Premium Animation Plan
Re-audited live 27 Dec 2026 evening (landing, auth, legal, 404, Free/Pro/Admin).

## Rating: 7.6/10 (was 6.5)
Visual 8.5 (8) · Copy 7.5 (7) · Conversion 7 (4) · Nav 7.5 (6) · Auth 7 (5) · Dashboard 7 (6) · Exam 8 / Exit 8 (7/2) · Results 7 (5) · Vault 8 (5) · AI 4 (3) · Pricing 6.5 (3) · Profile 7.5 (4) · Admin 7.5 (6) · A11y 7 (6) · States 7.5 (4) · Animation quality 7.5

## Fixed — verified
Demo accounts removed from /login; signed-out dashboard redirects; logout confirmation. Exam Leave modal (Keep going/Discard/Submit now) + briefing + resume banner. ৳199/30 days everywhere, launch-offer honesty, simulated checkout gone. Sticky header + scrollspy, Bangla default + EN toggle, hero reframed half-paper, honest stats, clickable mode cards + Pro badge, syllabus with live counts, FAQ accordion, honest no-testimonials-yet, footer legal/support, branded 404. Forgot/show password, batch dropdown, terms links. Results skeletons/trend/empty states. Vault filter/tabs/search/retry/mastery. Profile password/danger zone. Admin pagination/badges.

## Remaining — priority
P0: AI Coach STILL offline (Gemini not configured) while Pro pitch sells it; weakest-subject logic broken ("weakest = Mathematical Reasoning, 100% accuracy", "1 questions"). Configure Gemini (Bangla explanations) + min-sample logic, or remove AI from pitch.
P0: Question bank = exactly 100 sample, 0 official, 10/subject — full mock = entire bank, repeats guaranteed, trivial questions. Landing "100+" is not true yet. Grow bank (bulk import), label honestly until then.
P1: Language toggle not persisted (reload resets to Bangla, mixed BN/EN states, title always Bangla). Persist localStorage/profile; translate exam/admin/404.
P1: Logout credential clearing inconsistent (prefilled once, empty once) — verify.
P1: Payment method selector meaningless while no payment taken — real bKash/Nagad or remove selector.
P2: Subject Drill advertised but absent on Pro dashboard; results trend chart label overlap/date grouping; syllabus loading seconds; Leave modal timer keeps running + "Submit now" default focus (Enter risk — focus Keep going); exam start ~10s spinner no progress text; admin "100records·page1of5" spacing.

## Sections to add/improve (landing)
1. Live demo question in hero — answer one MCQ inline, instant +1/−0.5 feedback, then CTA. Highest-converting addition for exam products.
2. "আজকের প্রশ্ন" daily question / streak teaser — return-visit hook, shareable to Facebook.
3. Exam countdown band (target batch date if known) + "পরীক্ষার আর X দিন" personalization after signup.
4. Comparison strip vs coaching guides/PDF apps (honest rows: server timer, mistake tracking, Bangla explanations, price).
5. Question quality proof: sample explanation card, source/syllabus mapping, "প্রতিটি প্রশ্ন যাচাই করা" process — only when true.
6. Mobile app/PWA install prompt section (Add to Home Screen) — BCS students live on phones.
7. Success/usage numbers only when real (mocks taken, questions answered) — animated counters, never invented.

---

# Premium animation plan
Principle: premium = physics + restraint. 200–350ms, ease-out/spring, transform+opacity only (GPU), respect prefers-reduced-motion, never animate during exam answering (distraction), animate transitions between states.

## Landing
- Hero entrance: staggered fade-up (eyebrow → H1 lines → sub → CTAs → mock card slide/scale), 60ms stagger, once.
- Hero mock alive: timer counting, option C auto-selects after 1.2s, palette cells fill sequentially, subtle float/parallax on mouse move (desktop only, ±6px).
- Pole-star motif: D logo star gentle pulse/glow; section eyebrows with line-grow; scroll-triggered reveal (IntersectionObserver, fade-up 24px, once) — already partly there, unify timing.
- Animated counters in stats (১০০ প্রশ্ন, ১০ বিষয়) count up on view; Bangla numerals.
- Mode/pricing cards: hover lift + border glow + icon micro-motion; Pro card gradient border shimmer (slow, tasteful).
- FAQ accordion height spring (exists — smooth it); sticky header shrink + shadow on scroll; scrollspy pill slide (exists — fix ghost double-highlight: animate single pill with layoutId, no grey leftover).
- Language toggle: crossfade content, preserve scroll + form fields (currently flash/remount clears fields).
- Final CTA: subtle starfield/pole-star constellation background, CTA button shine sweep on hover.
- Page transitions: fade/slide between routes (View Transitions API or framer-motion AnimatePresence).

## Dashboard/app
- Skeleton shimmer (exists — shorten syllabus/results skeleton time, stagger card entrance).
- Score donut: arc draws in, number counts up; subject bars grow staggered; trend line draws left→right with tooltip.
- Streak flame / daily goal ring fills; Vault mastery progress bar animates, "mastered" checkmark pop + confetti-lite (small, once) when question leaves vault.
- Exam: question slide/fade between questions (150ms), option select scale 0.98→1 + color fill, palette cell pop on answer, timer turns amber <5min, red pulse <1min (respect reduced motion), mark-for-review flag flip.
- Results reveal: score count-up, pass/fail badge stamp-in, wrong answers shake-subtle once in review.
- AI plan: tasks check-off strike-through + progress ring; typing/streaming effect for AI explanations.
- Toasts slide-in; modal scale/fade spring (Leave modal focus Keep going); button press states everywhere; loading button spinner morph.
- Admin: table row fade, stat counters, tab pill slide (same fix as nav).

## Implementation notes
Framer Motion (layoutId for nav pill, AnimatePresence for routes/questions) or CSS + IntersectionObserver if keeping bundle light. Durations: micro 120–180ms, standard 240–320ms, hero 500–700ms. Easing cubic-bezier(0.22,1,0.36,1) or spring stiffness 260 damping 24. Animate transform/opacity only. prefers-reduced-motion: disable parallax/float/confetti. Test on mid-range Android (target users) — 60fps or cut.

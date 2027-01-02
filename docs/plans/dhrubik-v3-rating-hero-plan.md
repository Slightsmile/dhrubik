# Dhrubik v3 — Re-rating, Design Inconsistencies, Premium Hero Plan
Audited live 29 Dec 2026 ~12:24 PM Dhaka (landing + /login fetched, HTML/CSS tokens inspected). Login-gated dashboard/exam/vault/AI Coach NOT re-verified (no credentials used) — prior findings stand until checked.

## Rating: 7.8/10 (was 7.6 on 27 Dec evening, 6.5 that morning)
Visual 8.0 (8.5 — see inconsistency tax) · Copy 8.0 (7.5) · Conversion 7.5 (7) · Nav 7.5 · Auth 7 (public) · Pricing 7 (6.5) · A11y 7 · States 7.5 · Animation 7.5 · Identity/uniqueness 6.0 (new — the weak axis) · AI Coach unverified (was 4) · Question bank unverified (was 100 sample/0 official)

## What improved since 27 Dec — verified live
- New sections: product glance (accuracy/vault/7-day plan mock cards), question-quality with sample explanation, honest comparison vs coaching guides/PDF apps, PWA install section. These were v2 recommendations #4/#5/#6 — shipped.
- Hero now has interactive MCQ buttons (answerable options in the mock card) — partial v2 rec #1.
- /login clean: no demo accounts, Bangla, forgot password, terms/privacy links.
- Pricing consistent ৳199/30 days, launch-offer honesty, comparison table FREE vs PRO, refund/no-auto-renew FAQ.
- Honest no-testimonials section retained. OG/meta bn_BD, manifest/PWA present.
- Palette is disciplined: paper #f6f6f2, ink #0d1210, blue #1855f5, amber, cherry. Almost no gradients (1 fade), no emoji. This is already less slop than most.

## Design inconsistencies (the hunt)
1. **Logo vs site palette disconnect (biggest):** logo.svg is navy gradient (#021861→#111e57, #1855f5→#3860ef) — deep navy appears NOWHERE else on site; site ink is green-black #0d1210 on warm paper. Logo looks pasted from another brand. Token named `--color-moss` is actually blue #1855f5 (moss = green) — naming drift signals palette changed mid-build without cleanup.
2. **Radius chaos:** rounded-full ×55, rounded-xl ×15, rounded-card (1rem) ×11, rounded-lg, rounded-md, rounded-2xl, rounded-[3px] palette cells. Pills everywhere + 16px cards + 12px options + 8px inner = no radius system. Premium = 2 radii max (e.g. 20px card / full pill CTA) applied ruthlessly.
3. **Type scale sprawl:** text-[7px] ×100 (palette), [10px] ×12, [11px] ×9, xs, sm ×61, [15px] ×25, base, [17px] ×6, lg, xl, 2xl, 3xl ×11, 4xl ×9, 5xl, [2rem], 6xl. Arbitrary 15/17px = off-scale tweaks. H1 tracking -0.035em (Latin tightening) applied to Bangla — Bangla conjuncts/matras need looser tracking, slight tightening looks cramped.
4. **Bangla/EN mixing without rule:** Mistake Vault ×14, Full Mock, Quick Run, "Accuracy by subject", "7-day plan", "Why:", "Literature", FREE/PRO caps in table vs Free/Pro in cards. Product names in EN is fine; labels inside Bangla UI ("Why:") read unfinished. Rule: proper nouns EN, everything else BN in BN mode.
5. **Section rhythm variance:** py-16 ×9, py-24 ×6, py-20 ×4, py-14, py-10 — no vertical rhythm system; 13 sections feels long/template-y (hero→modes→syllabus→features→glance→quality→how→pricing→comparison→testimonials→FAQ→PWA→CTA). Premium cuts: merge glance+quality, comparison into pricing.
6. **Card density variance:** hero mock dense (palette 100 cells) vs feature cards airy vs glance cards medium; shadow only 3 variants but used 6 times — most cards flat border, hero/glance floating. Decide: flat editorial (border, no shadow) OR soft elevation — currently both.
7. **Button heights:** min-h-9/10/12/14/16 all present. CTA 56px, nav 40px, options 48px, toggle 36px. Systematize 40/48/56 only.
8. **Counters SSR 0:** hero stats render ০ / 0% / +০ in HTML — crawlers/no-JS/slow Android see zeros; also "প্রশ্ন ব্যাংকে প্রশ্ন" (missing number in text) reads broken before JS. Render final value server-side, animate from it.
9. **AI-slop signals remaining:** generic eyebrow+headline+subhead every section (13× same pattern), Lucide icons default stroke, "সবচেয়ে জনপ্রিয়" badge, checkmark lists, mock dashboard cards with invented 82/64/48/36% — template SaaS grammar, competently executed. Nothing on page could only be Dhrubik except copy + palette cells.
10. **Preloader:** logo-preloader with sheen on every load — premium sites don't gate hero behind brand animation; delays LCP feel on mid Android.

## Hero redesign — 3D, premium, unique
Direction: **"The Pole Star paper"** — identity from ধ্রুবতারা (pole star) + real BCS exam paper. Not generic floating 3D shapes (that's the new slop).

**Recommended: Interactive 3D question-card stack + pole star (React Three Fiber)**
- Right side: 3 stacked exam-paper cards in 3D (slight rotation, paper texture, printed MCQ), top card is the live answerable question (keep current interactive MCQ — it's good), behind it palette-grid card + result card. Mouse/touch tilt ±8°, spring physics. Pole-star: small glowing star + faint constellation lines connecting 10 subject nodes around stack, one node pulses.
- Why unique: it's literally the product (paper + palette + star), not decoration. Screenshot-able, ownable.
- Perf budget: R3F + drei, `dynamic(ssr:false)`, load after LCP/idle; geometry = planes + points only, no textures >50KB, dpr cap 1.5, frameloop demand; total added JS ≤180KB gz lazy. Mid Android fallback: static layered cards with CSS 3D transform tilt (no WebGL) if `navigator.hardwareConcurrency<=4` or saveData or reduced-motion. Poster image = current hero card.
- Alternative A: Spline scene — faster to build, heavier runtime, watermark/brand feel, less control. Reject for perf.
- Alternative B: Pure CSS 3D stack + SVG constellation — 0KB, 90% of effect, ship this first before deadline; upgrade to R3F post-assessment. **Recommended for 2 Jan deadline.**
- Alternative C: 3D Bangladesh map/subject globe — pretty, irrelevant to exam pressure. Reject.

**Hero copy/layout fixes:** H1 keep (good Bangla), loosen tracking to -0.01em, eyebrow remove "অর্ধেক পেপার, পুরো চাপ" (confusing), one CTA primary + text link secondary (two pill buttons = template), stats row as editorial rule-lines with Bangla numerals rendered server-side, timer 42:17 keep (real pressure).

## Premium system (less slop)
- Identity: paper #f6f6f2 + ink + ONE blue; bring navy from logo in as deep section background (final CTA/pricing) OR recolor logo to ink+blue. Pick one — currently two brands.
- Typography: editorial Bangla — Noto Serif Bengali for H1/H2 display + Noto Sans Bengali body + Inter numerals. Serif Bangla instantly non-template. Big numerals, rule lines, folio numbers (০১/০২) like exam paper sections.
- Exam-paper motifs: dotted answer bubbles, OMR grid texture background (subtle), red-pen correction marks in vault section, margin notes. Ownable, zero stock.
- Radius: 20px cards, pill CTAs, 12px inputs/options only. Shadows: one soft elevation for hero stack only, rest borders.
- Motion: keep physics, cut preloader, scroll reveals once, palette cells fill = signature animation, star pulse slow.
- Sections cut 13→9: hero, modes, syllabus, glance+quality merged, how, pricing+comparison merged, honesty/testimonial, FAQ, final CTA (navy, constellation).

## Priority
P0 (before 2 Jan): AI Coach online or out of pitch (unverified — check); question bank honesty (unverified); hero CSS-3D stack + remove preloader; logo/palette unify; SSR counter values; BN/EN label rule.
P1: radius/type/button system pass; section merge 13→9; serif Bangla display; navy final CTA; language persistence (unverified).
P2: R3F upgrade post-deadline; daily question; countdown band.

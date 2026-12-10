# Easy & Smart Spoken English — Landing Page Design & Theme Guide

A Claude-ready brief for designing and building the **Easy & Smart Spoken English** course landing page.

**Product:** Easy & Smart Spoken English (by FlyBridge / Easy & Smart series)  
**Audience:** Bengali-speaking learners in Bangladesh (18-35) who understand English but freeze when speaking  
**Primary conversion:** Course enrollment / purchase  
**Secondary conversion:** Course inquiry / support  
**Language:** Bilingual (Bangla primary, English where impactful)

---

## 1. Goal

Create a premium, mobile-first landing page that makes a visitor feel:

1. "This understands exactly why I struggle to speak English."
2. "This method is different from grammar-heavy classes I've tried."
3. "I can fit this into my daily routine."
4. "I can picture myself speaking confidently."
5. "I want to start now."

The page should feel like a modern digital learning product — not a generic coaching-center site, not a cluttered sales funnel.

### Core positioning

**Not just an English course — a guided transition from understanding English to expressing yourself in English.**

The whole page should communicate this transformation.

**Primary message:** `১০০ দিনে হয়ে উঠুন English-এর Boss`  
**Problem hook:** `ইংরেজি বুঝেন, কিন্তু বলতে গেলে আটকে যান? সমস্যা আপনার না, সমস্যা মাথায় অনুবাদ করার অভ্যাসে।`  
**Method:** `Don't Translate, Just Express.`

Make the method visually understandable (show the shift from "translate in head" to "express naturally"), not just a slogan.

---

## 2. Brand & tone

### Personality

- Modern, confident, energetic
- Premium but friendly to beginners
- Calm and trustworthy (no hype, no fake guarantees)
- Practical and outcome-focused

### Voice

- Simple, direct Bangla-first copy
- Short sentences, scannable
- Empathetic about the speaking struggle, then clear about the path
- Benefit-led; avoid feature dumps
- Honest claims only (no guaranteed results, no fake urgency/countdowns)

### Avoid

- Generic "AI landing page" look
- Crowded coaching-center visuals (loud banners, too many badges)
- Stock-photo corporate feel
- Aggressive sales tactics
- Cluttered sections or competing CTAs
- Changing the Easy & Smart brand logo/identity

---

## 3. Visual theme

A clean, spacious system with strong hierarchy, a deep confident base, and a fresh green accent that signals progress and action.

### Color system

| Role | Token | Hex | Use |
|---|---|---:|---|
| Ink / primary text | `--ink` | `#122043` | Headings, nav, dark UI |
| Body text | `--body` | `#5B6478` | Paragraphs, supporting copy |
| Brand green (primary action) | `--brand` | `#0FA968` | Primary buttons, key highlights, icons, progress |
| Brand green hover | `--brand-2` | `#14B57E` | Hover, gradients, accents |
| Brand deep | `--brand-deep` | `#0E7A55` | Dark CTA section, emphasis |
| Brand soft tint | `--brand-soft` | `#E2F6EE` | Tinted cards, badges, soft highlights |
| Page background | `--bg` | `#FFFFFF` | Main background |
| Soft section bg | `--bg-soft` | `#F6F8FC` | Alternating sections |
| Border | `--line` | `#E7EAF2` | Card borders, dividers |
| Dark hero/CTA base (optional) | `--ink-deep` | `#101B35` | Hero or final CTA dark surface |

**Support tints (use sparingly for icons/cards):**
- Mint: bg `#E8F7F1` / ink `#188A5D`
- Lavender: bg `#F1EEFC` / ink `#6B4CE0`
- Peach: bg `#FFF2E4` / ink `#DB8A2E`
- Blue: bg `#EAF1FF` / ink `#2F5FE0`

### Color rules

- Mostly white / soft backgrounds; alternate `#FFFFFF` and `#F6F8FC` for rhythm.
- Use `--brand` for actions and meaningful highlights only.
- Use one strong dark section (hero accent or final CTA) with `--ink` / `--brand-deep` gradient.
- Do not use accent colors for long body text.
- Keep text contrast WCAG AA (4.5:1 for body, 3:1 for large text).

### Typography

Clean modern sans with strong Bangla + English support.

- **Bangla:** `Hind Siliguri` or `Noto Sans Bengali` (or existing `Anek Bangla`/`Bornomala` if matching site)
- **English/numbers:** `Inter` or `Manrope`
- **Fallback:** `Inter, "Hind Siliguri", system-ui, -apple-system, sans-serif`

| Element | Desktop | Mobile | Style |
|---|---:|---:|---|
| Hero H1 | 56-72px | 36-44px | Bold, line-height 1.1-1.2 |
| Section H2 | 40-48px | 30-36px | Bold/Semibold |
| Card title | 20-24px | 18-20px | Semibold |
| Body | 17-18px | 16px | Regular, line-height 1.7-1.8 |
| Small/meta | 13-14px | 12-13px | Medium |

Rules:
- Use `clamp()` for responsive type.
- Bengali headlines need generous line-height and natural wrapping (no tight letter-spacing).
- Max paragraph width: 60-72ch.
- Hierarchy by size/weight, not color.

### Spacing & layout

- Max content width: `1200px`
- Section padding: `80-96px` desktop, `52-64px` mobile
- Grid gap: `24-32px`
- Card radius: `16-24px`; button radius: `12-14px` (or pill for small CTAs)
- 8px spacing rhythm; generous whitespace

### UI style

- Soft 1px borders (`--line`)
- Light shadows only when needed (`0 8px 24px rgba(18,32,67,0.06)`)
- Simple line icons, consistent stroke
- Real course visuals/mockups/previews over abstract decoration
- Subtle motion only (150-250ms ease) for hover/fade-in; respect `prefers-reduced-motion`

---

## 4. Page structure

Build in this order (one clear idea per section):

1. **Navigation**
2. **Hero** (promise + CTA) — most important
3. **Trust / quick stats** (real proof points)
4. **Problem -> transformation** (stuck translating -> express naturally)
5. **Course features / what's included** (concrete)
6. **How the method works** (Don't Translate, Just Express — visualized)
7. **Learning outcomes** (what you'll be able to do)
8. **Curriculum / course journey** (structured, easy to scan)
9. **Social proof** (real testimonials/reviews only)
10. **FAQ** (remove friction)
11. **Final CTA** (repeat outcome + single action)
12. **Footer**
13. **Mobile sticky enroll bar** (small, unobtrusive)

---

## 5. Section blueprint

### 5.1 Navigation
- Left: Easy & Smart logo (use existing brand asset; do not redesign).
- Right (desktop): `কোর্স সম্পর্কে`, `কী শিখবেন`, `কারিকুলাম`, `FAQ` + primary CTA `আজই শুরু করুন`.
- Mobile: logo + small CTA. No heavy hamburger unless needed.
- Sticky only if compact. Smooth-scroll anchors.

### 5.2 Hero (critical)
**Desktop:** 2 columns (copy ~55%, visual ~45%). **Mobile:** single column, headline/CTA before large image.

Include:
- Eyebrow: course label (e.g., `EASY & SMART SPOKEN ENGLISH`)
- Headline: `১০০ দিনে হয়ে উঠুন English-এর Boss`
- Subhead (problem): `ইংরেজি বুঝেন, কিন্তু বলতে গেলে আটকে যান?`
- Method line: `সমস্যা আপনার না, সমস্যা মাথায় অনুবাদ করার অভ্যাসে।` + `Don't Translate, Just Express.`
- Primary CTA: `আজই শুরু করুন` (links to real enrollment destination)
- Trust microcopy under CTA (only if true): e.g., access/support info
- Visual: course experience/preview/mockup showing confidence/progress (no fake video thumbnail)

Hero must communicate the offer within 3 seconds on mobile.

### 5.3 Trust / quick stats
3-4 compact proof points (use only real numbers). Examples of format:
- lesson/count, daily time commitment, support, learners (only if verified).
If numbers aren't verified, use honest trust statements (e.g., "ধাপে ধাপে গাইডেড লেসন", "প্রতিদিন অল্প সময়ে অনুশীলন").

### 5.4 Problem -> transformation
- **Before:** hesitate, translate in head, fear of mistakes, know grammar but can't speak.
- **After:** express naturally, speak with confidence in real situations.
Show as two cards/columns or a clear before-after visual. Empathetic, specific.

### 5.5 What's included / features
Concrete, scannable cards (4-6). Examples of themes (use real course features only):
- guided video lessons
- daily practice routine
- real-life speaking situations
- support/community
- progress structure

Each card: icon + short title + 1-line benefit.

### 5.6 How the method works
Visually explain `Don't Translate, Just Express` in 3 steps:
1. Hear/see a real situation
2. Learn the expression (not word-by-word translation)
3. Practice speaking naturally
Keep it simple and visual.

### 5.7 Learning outcomes
3-5 outcome bullets/cards: what the learner can do after the course (real situations: introductions, daily conversation, work/study talk, confidence). No guaranteed fluency claims.

### 5.8 Curriculum / journey
Show the learning path across 100 days / modules in a scannable format (timeline, phases, or accordion). 
- Make the daily commitment clear.
- Don't invent lesson titles/counts not provided.

### 5.9 Social proof
Real testimonials/reviews only (name, role/location/photo if available). Short and specific. If no real testimonials are provided, omit this section rather than faking.

### 5.10 FAQ
4-6 real friction-removing questions:
- কার জন্য এই কোর্স?
- প্রতিদিন কত সময় দিতে হবে?
- আগে ইংরেজি শেখার চেষ্টা করে ব্যর্থ হয়েছি — এটা কি আলাদা?
- কীভাবে অ্যাক্সেস পাব?
- সাপোর্ট কীভাবে পাব?

Accordion, keyboard accessible.

### 5.11 Final CTA
Dark/brand-deep section. Restate outcome + one CTA + small trust note.
Example direction: "আজই শুরু করুন — English-এ নিজেকে প্রকাশ করুন।"
One primary button. No competing links.

### 5.12 Mobile sticky enroll bar
Small bottom bar on mobile with price/offer (if real) + `Enroll` CTA. Dismissible or unobtrusive; don't cover content.

---

## 6. Conversion rules

- One primary CTA style everywhere (`--brand` filled button).
- CTA text action-oriented: `আজই শুরু করুন` / `Enroll Now`.
- Repeat CTA at hero, after method/outcomes, and final section.
- Show what happens after click only if true.
- No fake countdowns, fake seats, fake stats, or fake testimonials.

---

## 7. Mobile-first & accessibility

- Design for 360px first, then scale up.
- Headline + CTA visible early on mobile.
- Tap targets >= 44px.
- No horizontal scroll.
- Semantic HTML (`header`, `main`, `section`, `nav`, `footer`), one `h1`.
- Visible focus states; keyboard-accessible accordion/nav.
- Alt text for meaningful images; decorative images `aria-hidden`.
- Contrast WCAG AA.
- Optimize images (modern format, sized, lazy-load below fold).
- Avoid heavy JS/animation; respect `prefers-reduced-motion`.

---

## 8. Content checklist (fill before building)

- **Enrollment link / CTA destination:**
- **Price / offer (if any):**
- **Real stats (students, lessons, rating) — only verified:**
- **Course length / daily time (confirm):** 100 days / 20 min (verify)
- **Lesson/module list or count (real):**
- **What's included (real):** videos, practice, support, community, etc.
- **Testimonials (real):** name, quote, role/location
- **Support channel:** WhatsApp/Messenger/etc.
- **Brand assets:** logo, font files, hero image/video, preview images
- **Language preference:** Bangla-only / Bangla + English mix

---

## 9. Claude prompt template

```text
Design and build a premium, mobile-first landing page for "Easy & Smart Spoken English" using the guidelines in `landing-page-design.md`.

Product: Easy & Smart Spoken English (Easy & Smart series by FlyBridge)
Audience: Bengali-speaking learners in Bangladesh who understand English but struggle to speak.
Core problem: They translate in their head and freeze when speaking.
Promise: A guided transition from understanding English to expressing yourself naturally.
Primary message: "১০০ দিনে হয়ে উঠুন English-এর Boss"
Method: "Don't Translate, Just Express."
Primary CTA: "আজই শুরু করুন"
CTA destination: [INSERT ENROLLMENT LINK]
Language: Bilingual (Bangla primary, English for key phrases)

Offer details (real): [INSERT lessons/count/duration/daily time/support/price]
Proof (real): [INSERT verified stats/testimonials OR "none - omit proof section"]
Brand assets: [INSERT logo/images/video paths]

Requirements:
- Follow the theme tokens, typography, spacing, and section structure in `landing-page-design.md`.
- Keep the Easy & Smart brand identity; do not redesign the logo.
- Make the hero understandable within 3 seconds on mobile.
- Visually explain the "Don't Translate, Just Express" method.
- Use one primary CTA style repeated at hero, mid-page, and final CTA.
- No fake stats, testimonials, countdowns, or guaranteed results.
- Responsive (360px+), accessible (semantic HTML, keyboard nav, focus states, WCAG AA contrast), fast.
- Subtle animations only; respect prefers-reduced-motion.
```
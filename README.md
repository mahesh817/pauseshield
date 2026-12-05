# PauseShield — Live Scam Hook-Breaker for India

**PauseShield — Live Scam Hook-Breaker for India (PromptWars x Quad Bengaluru — Fraud Shield: Fighting AI-Powered Scams)**

A calm, civic-safety, mobile-first rapid-triage web application built to stop active panic and coercion in India **before** money, OTPs, UPI PINs, or remote access are lost.

- **Live Demo:** `[DEPLOYED_URL]`
- **Rules Snapshot Verified:** `December 2026` (`RULES_LAST_VERIFIED`)

---

## 30-Second Judge Walkthrough

1. Open the app — notice the calm GOV.UK-inspired layout, persistent **XL Easy Read** toggle (21px+, stronger borders, saved in `localStorage`), and **Emergency: 1930** button in the sticky header.
2. Click any of the **6 one-click realistic Indian scenarios** directly under the main tabs to inspect full verdicts, evidence highlighting, playbook predictions, and safe exit scripts:
   - **FedEx → Fake CBI Digital Arrest** (`SCAM_HIGH_RISK`, 90–100) — Mumbai Customs drug-parcel handoff to WhatsApp video "Cyber Cell" demanding ₹4.5 lakh to an "RBI verification account".
   - **Bank KYC + AnyDesk Refund** (`SCAM_HIGH_RISK`, 88–100) — HDFC/SBI KYC expiry threat + AnyDesk/QuickSupport install + ₹1 UPI collect request with PIN.
   - **AI Voice-Cloned Son in Custody** (`SCAM_HIGH_RISK`, 86–100) — frantic relative voice from a new number demanding ₹85,000 in 5 minutes and refusing callbacks.
   - **Telegram Task Job + Deposit** (`SCAM_HIGH_RISK`, 85–100) — ₹3,000/day video-liking group requiring a ₹5,000 deposit to "unlock" commission.
   - **Parcel On Hold — ₹29 Redelivery Link** (`SUSPICIOUS_CAUTION`, 55–70) — unknown 10-digit SMS with a shortened `bit.ly` link and ₹29 fee, without arrest threats.
   - **Genuine Bank Alert — Safe Control** (`LIKELY_SAFE`, 0–25) — calm, link-free `HDFCBK-S` monthly statement notice reminding never to share OTP/PIN.
3. Scroll to the footer and click **Run Self-Test (6 Indian Scenarios)** to run `analyzeLocally()` across all 6 scenarios and verify exact pass/fail accuracy and low false positives live in the browser.
4. Explore the 5 tabs: **3-Step Panic Check** (zero typing), **AI Multimodal Analyzer** (text, `en-IN` dictation, EXIF-stripped screenshot), **Check a Number / SMS ID / Link** (TRAI 1600/1601/140 + Link & APK Guard), **Live Call Co-Pilot**, and **Practice & Protect Family (60-Sec Scam Drill)**.

---

## The Problem & Chosen Stage

PauseShield focuses on **Stage 02: "The Hook"** — the critical 10-to-180-second window when a scared caller is still on the line or staring at a threatening message, before any money moves or OTP/PIN/app access is surrendered.

We go deep on the three highest-impact scam families targeting elderly parents, first-time smartphone users, students, and job seekers in India:

1. **Digital Arrest & Fake Authority Calls** — Police, CBI, ED, Customs, Courts, TRAI, or courier-to-police handoffs forcing victims to stay on video calls and isolate from family.
2. **Fake Bank KYC / UPI Refund / Remote-Access Traps** — Urgent account-block threats pushing victims to install AnyDesk, TeamViewer, QuickSupport, RustDesk, AirDroid, or chat `.apk` files, or enter a UPI PIN / scan a QR code to "receive" a refund.
3. **AI Voice-Cloned Relative Emergency Calls** — Seconds of audio harvested from social media used to impersonate a panicked relative from an unknown number demanding instant UPI payment and refusing callbacks.

Design rules enforced throughout: **one decision per screen**, **a verdict within 3 steps**, **52px+ tap targets**, **no login walls**, and **never an error screen**.

---

## Features & Indian Ground Truth Mapping

| Feature | Component / Module | Indian Rule or Crisis-UX Principle |
| :--- | :--- | :--- |
| **3-Step Panic Check** | `src/components/PanicTriageWizard.tsx` | Zero-typing triage for panicked users (one question per screen; verdict in 3 taps; flags `alreadyLostSomething` immediately for 1930 escalation). |
| **Hybrid Gemini + Offline Safety Shield** | `src/app/api/analyze/route.ts`, `src/data/indianScamRules.ts`, `src/utils/mergeVerdicts.ts` | Uses `@google/genai` server-side with deterministic `analyzeLocally()` fallback and a **Safety Ratchet** (`mergeVerdicts`) so AI can never downgrade a local hard-rule hit (digital arrest, UPI PIN to receive, remote-access app, secrecy, safe-account transfer). |
| **Playbook Tracker ("Their Next Move")** | `src/components/PlaybookTracker.tsx`, `src/data/playbooks.ts` | Maps the call onto a 5-stage Indian scammer playbook and names the scammer's predicted next move before they make it. |
| **Evidence Highlighting** | `src/components/AnnotatedMessage.tsx` | Highlights exact substrings (`evidenceQuote`) copied from the user's message alongside the tactic label so users see *why* it triggered. |
| **10-Minute Pause Pledge** | `src/components/PausePledge.tsx` | Full-screen, cancellable 10-minute breathing countdown (`prefers-reduced-motion` compliant) to break manufactured urgency before calling family. |
| **TRAI 1600/1601/140 & SMS Suffix Decoder** | `src/components/TelecomChecker.tsx` | Decodes TRAI `1600` (banks/regulated finance/govt), `1601` (utilities/couriers/consumer sectors, onboarding in progress), `140` (promotional), 10-digit mobiles, foreign prefixes, and `-G/-S/-T/-P` SMS headers entirely client-side. |
| **Link & APK Guard** | `src/utils/linkGuard.ts`, `src/components/TelecomChecker.tsx` | Extracts registrable domains (handling `.co.in`/`.gov.in`), checks an official allow-list without ever visiting URLs, and flags shorteners, punycode (`xn--`), IP hosts, `@` tricks, look-alike/brand-stuffed domains, risky TLDs, `.apk` links, and task-scam chat invites. |
| **1-Tap Family SOS** | `src/components/FamilyShield.tsx` | Pre-writes a calm WhatsApp/SMS/clipboard alert using 1 locally stored trusted contact (`localStorage` only) to break forced isolation. |
| **Offline Safe Word & Fridge Card** | `src/components/FamilyShield.tsx` | Explains AI voice cloning, generates un-guessable phrase examples without storing/transmitting them, and prints a 1-page `@media print` 5-Golden-Rules fridge card. |
| **Guardian Setup Link** | `src/components/GuardianSetup.tsx` | Lets children pre-configure a parent's trusted contact and XL Easy Read preference inside a URL `#cfg=` hash fragment (applied to `localStorage` and cleared via `history.replaceState`; zero backend). |
| **Chakshu vs 1930 Router** | `src/components/ReportingRouter.tsx`, `src/data/reportingConfig.ts` | Routes pre-loss reports to DoT Chakshu (`sancharsaathi.gov.in/sfc/`) with an auto-sanitized 30–500 character draft, and post-loss cases to a 7-step 60-minute Golden Hour checklist (1930, `cybercrime.gov.in`, bank card-back call + RBI 3-working-day note, Airplane Mode + uninstall remote apps, AutoPay check, `.txt` evidence download). |
| **Live Call Co-Pilot** | `src/components/LiveCoPilot.tsx`, `src/utils/liveHookDetector.ts` | Speakerphone/second-device assistant using `en-IN` continuous `SpeechRecognition` and an instant sliding-window English + Hinglish detector that triggers a full-screen crimson `STOP — HANG UP NOW` interrupt, `navigator.vibrate()`, and SpeechSynthesis exit script (pausing mic to prevent feedback). |
| **60-Sec Scam Drill** | `src/components/ScamSimulator.tsx` | Safe practice simulator across 3 Indian scenarios with a pausable 20s pressure bar, optional caller voice + captions, randomized choices, tactic coaching, a `X / 3` family score, and WhatsApp sharing. |

---

## Technical Architecture & Resilience

- **Stack:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide React icons, zero third-party fonts or analytics scripts.
- **Server AI Route (`/api/analyze`):**
  - Uses only the official `@google/genai` SDK (`GEMINI_API_KEY` server-side only).
  - Model IDs are configured via environment variables: `GEMINI_MODEL_PRIMARY` (default `gemini-3.5-flash-lite`) and `GEMINI_MODEL_FALLBACK` (default `gemini-4-hydrogen`), with lowest supported `thinkingLevel` (`MINIMAL` / `LOW`) and automatic omission if an optional parameter is rejected.
  - Enforces an **8-second total budget** across primary and fallback models before returning `{ fallback: true }` so the client switches seamlessly to `analyzeLocally()`.
  - Uses `responseMimeType: "application/json"` with a strict `responseJsonSchema` (all fields required) plus server-side value clamping and substring verification for `evidenceQuote`.
- **Security, Hardening & Zero-Storage Privacy:**
  - User text, caller IDs, and images are wrapped in `<untrusted_message>` tags with explicit prompt-injection resistance instructions.
  - Client screenshots are resized to max `1600px` and re-encoded via HTML5 `<canvas>` to strip EXIF/GPS metadata before upload.
  - Server enforces a `4,000`-character text cap, `6 MB` body cap, image MIME allow-list (`image/png`, `image/jpeg`, `image/webp`), and an ephemeral in-memory rate limit (`20` requests/min/IP).
  - Zero database, zero authentication, zero server logging of user inputs.

---

## Local Setup

Verified against `package.json`:

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd pauseshield
npm install
```

Create `.env` (or `.env.local`) in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL_PRIMARY=gemini-3.5-flash-lite
GEMINI_MODEL_FALLBACK=gemini-4-hydrogen
```

Run the development server (or verify typecheck, lint, and production build):

```bash
npm run dev
```

Additional verified scripts in `package.json`:

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```

> Note: PauseShield runs fully even without `GEMINI_API_KEY` configured — `/api/analyze` returns `{ fallback: true }` and the client immediately runs the **Instant Offline Safety Shield** (`analyzeLocally()`).

---

## Official Sources

- **TRAI (Telecom Regulatory Authority of India):** `trai.gov.in`
- **DoT Sanchar Saathi (Chakshu & TAFCOP):** `sancharsaathi.gov.in`
- **I4C / National Cyber Crime Reporting Portal (Helpline 1930):** `cybercrime.gov.in`
- **RBI (Reserve Bank of India):** `rbi.org.in`
- **NPCI (National Payments Corporation of India):** `npci.org.in`

---

## Honest Limitations

- **Web Speech API & Call Audio:** Browser `SpeechRecognition` (`en-IN`) depends on browser support (best on Chrome/Edge) and sends speech audio to the browser vendor's speech service. Many mobile operating systems lock the microphone during an active cellular or VoIP call, so Live Call Co-Pilot works best on speakerphone using a second device or when a family member sits beside the caller; 3-Step Panic Check and paste-text analysis are always available as instant fallbacks.
- **Gemini Availability:** If `GEMINI_API_KEY` is absent, rate-limited, or times out past 8 seconds, PauseShield falls back to deterministic local rules (`Instant Offline Safety Shield`) rather than showing an error screen.
- **Rules Snapshot & 1601 Onboarding:** Indian scam rules and TRAI guidance reflect the `December 2026` snapshot (`RULES_LAST_VERIFIED`). TRAI onboarding for the `1601` series across non-financial consumer sectors is still in progress, so an ordinary 10-digit courier or utility number is flagged as caution rather than automatic proof of fraud.
- **Caller ID Spoofing:** Even a `1600`/`1601` caller ID or `-S`/`-G` SMS header can be spoofed or misused; PauseShield treats number/header checks as one signal alongside pressure behaviour.

---

## Safety Disclaimer

PauseShield is a civic-awareness and rapid-triage aid, **not legal advice**. Never rely on any automated tool alone when making financial or legal decisions. If money has left your account, or if you have shared an OTP, UPI PIN, or installed a remote-access app, **dial `1930` immediately** and file a report at `cybercrime.gov.in`.

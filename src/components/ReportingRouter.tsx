"use client";

import React, { useMemo, useState } from "react";
import { ReportingRoute, ScamVerdict } from "@/types/scam";
import {
  CHAKSHU_LIMITS,
  EMERGENCY_NUMBERS,
  RBI_REPORTING_WINDOW_WORKING_DAYS,
  REPORTING_URLS,
  sanitizeForChakshu,
} from "@/data/reportingConfig";
import { buildFamilyAlertMessage, normalizeIndianWhatsAppPhone, TRUSTED_CONTACT_STORAGE_KEY } from "@/components/FamilyShield";
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  PhoneCall,
  Printer,
  ShieldAlert,
  Square,
} from "lucide-react";

interface ReportingRouterProps {
  verdict?: ScamVerdict | null;
  alreadyLostSomething?: boolean;
  reportingRoute?: ReportingRoute;
}

const GOLDEN_HOUR_STEPS = [
  "Call 1930 immediately (National Cyber Crime Helpline) and note your acknowledgement number.",
  "File the official complaint at cybercrime.gov.in with UTR/transaction ID, bank SMS, scammer UPI/account/number, and screenshots.",
  "Call your bank using the number on the BACK of your card or official website to freeze your card/UPI and quote your 1930 acknowledgement number.",
  "Cut off device access: if AnyDesk, TeamViewer, QuickSupport, AirDroid, RustDesk or an APK was installed, switch on Airplane Mode, uninstall it, and change UPI PIN and banking passwords from a different trusted device.",
  "Cancel any unrecognised UPI AutoPay mandates (inside your UPI app under AutoPay / Mandates).",
  "Watch out for 'recovery scams': NEVER pay anyone who promises to recover your money for a fee.",
  "Tell a trusted family member right now (and call 112 if you feel unsafe or threatened in person).",
];

export default function ReportingRouter({
  verdict,
  alreadyLostSomething,
  reportingRoute,
}: ReportingRouterProps) {
  const defaultIsPostLoss = Boolean(
    alreadyLostSomething ??
      verdict?.alreadyLostSomething ??
      (reportingRoute === "HELPLINE_1930_URGENT" ||
        verdict?.reportingRoute === "HELPLINE_1930_URGENT")
  );

  const [selectedPath, setSelectedPath] = useState<"pre_loss" | "post_loss">(
    defaultIsPostLoss ? "post_loss" : "pre_loss"
  );

  // Path A state
  const autoChakshuDraft = useMemo(() => {
    const category = verdict?.scamCategory || "suspected fraud call or message";
    const caller = verdict?.callerId ? `from ${verdict.callerId}` : "from an unverified number";
    const flags =
      verdict?.detectedTactics && verdict.detectedTactics.length > 0
        ? verdict.detectedTactics
            .slice(0, 3)
            .map((t) => t.tactic)
            .join(", ")
        : "urgency, impersonation or suspicious request";
    const nowStr = new Date().toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    const raw = `Suspected ${category} ${caller} on ${nowStr}. Red flags observed: ${flags}. Caller attempted to coerce action without official verification. No money or credentials shared.`;
    return sanitizeForChakshu(raw);
  }, [verdict]);

  const [chakshuText, setChakshuText] = useState(autoChakshuDraft);
  const [copiedChakshu, setCopiedChakshu] = useState(false);

  // Path B state (in-memory only — NOT localStorage)
  const [completedSteps, setCompletedSteps] = useState<boolean[]>(
    () => Array(GOLDEN_HOUR_STEPS.length).fill(false)
  );
  const [copiedBankEmail, setCopiedBankEmail] = useState(false);

  const completedCount = completedSteps.filter(Boolean).length;

  const toggleStep = (idx: number) => {
    setCompletedSteps((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const sanitizedChakshu = sanitizeForChakshu(chakshuText);
  const charCount = sanitizedChakshu.length;
  const isChakshuReady =
    charCount >= CHAKSHU_LIMITS.MIN_CHARS &&
    charCount <= CHAKSHU_LIMITS.MAX_CHARS;

  const bankEmailDraft = [
    `Subject: Urgent Fraud / Unauthorised Transaction Report — 1930 Ack No: [1930 Acknowledgement No.]`,
    "",
    "Dear Nodal Officer / Fraud Desk,",
    "",
    `I am reporting a suspected ${verdict?.scamCategory || "cyber fraud"} incident involving my bank account.`,
    "- Transaction ID / UTR: [Transaction ID / UTR]",
    "- Amount: [Amount]",
    "- Date & Time: [Date & Time]",
    "- 1930 Acknowledgement No.: [1930 Acknowledgement No.]",
    verdict?.callerId ? `- Suspected Caller / Sender ID: ${verdict.callerId}` : "- Suspected Caller / UPI ID: [Caller / UPI ID]",
    "",
    "Please urgently freeze/block affected payment channels, flag the beneficiary receiving account, and preserve transaction logs as per RBI customer protection guidelines.",
    "",
    "Regards,",
    "[Your Name & Registered Mobile Number]",
  ].join("\n");

  const handleCopyChakshu = async () => {
    try {
      await navigator.clipboard.writeText(sanitizedChakshu);
      setCopiedChakshu(true);
      setTimeout(() => setCopiedChakshu(false), 2500);
    } catch {
      setCopiedChakshu(false);
    }
  };

  const handleCopyBankEmail = async () => {
    try {
      await navigator.clipboard.writeText(bankEmailDraft);
      setCopiedBankEmail(true);
      setTimeout(() => setCopiedBankEmail(false), 2500);
    } catch {
      setCopiedBankEmail(false);
    }
  };

  const handleDownloadEvidenceTxt = () => {
    const now = new Date().toISOString();
    const tacticsLines =
      verdict?.detectedTactics && verdict.detectedTactics.length > 0
        ? verdict.detectedTactics
            .map(
              (t, i) =>
                `  ${i + 1}. ${t.tactic}${t.evidenceQuote ? ` — Quote: "${t.evidenceQuote}"` : ""}`
            )
            .join("\n")
        : "  (None captured)";

    const checklistLines = GOLDEN_HOUR_STEPS.map(
      (step, i) => `  [${completedSteps[i] ? "x" : " "}] ${i + 1}. ${step}`
    ).join("\n");

    const content = [
      "PAUSESHIELD — EVIDENCE & GOLDEN HOUR SUMMARY",
      `Generated: ${now}`,
      `Scam Category: ${verdict?.scamCategory || "Suspected Fraud Incident"}`,
      `Caller ID / Sender ID: ${verdict?.callerId || "[Fill in caller number]"}`,
      "",
      "FILL IN YOUR CASE DETAILS:",
      "  - Transaction ID / UTR: ___________________________________",
      "  - Amount Lost (INR):    ___________________________________",
      "  - 1930 Ack Number:      ___________________________________",
      "  - Bank Reference No.:   ___________________________________",
      "",
      "DETECTED TACTICS & QUOTES:",
      tacticsLines,
      "",
      `GOLDEN HOUR CHECKLIST (${completedCount} of ${GOLDEN_HOUR_STEPS.length} completed):`,
      checklistLines,
      "",
      "Official Channels: Helpline 1930 | https://cybercrime.gov.in | Chakshu: https://sancharsaathi.gov.in/sfc/",
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pauseshield-evidence-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getFamilyWhatsAppUrl = () => {
    let contactName = "";
    let contactPhone = "";
    try {
      const raw = window.localStorage.getItem(TRUSTED_CONTACT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string; phone?: string };
        contactName = parsed.name ?? "";
        contactPhone = parsed.phone ?? "";
      }
    } catch {
      // Ignore storage error
    }
    const msg = buildFamilyAlertMessage({
      contactName,
      scamCategory: verdict?.scamCategory,
      alreadyLostSomething: true,
    });
    const digits = normalizeIndianWhatsAppPhone(contactPhone);
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  return (
    <section
      aria-label="Report It Right Official Channel Router"
      className="ps-card rounded-2xl border-2 border-[#CBD5E1] bg-white p-4 sm:p-6 space-y-5"
    >
      <div>
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
          Report It Right — Official Indian Channels
        </p>
        <h3 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#0F172A]">
          What happened so far? Choose the right official channel.
        </h3>
      </div>

      {/* Two huge 56px path selector buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSelectedPath("pre_loss")}
          aria-pressed={selectedPath === "pre_loss"}
          className={`min-h-[56px] rounded-xl border-2 p-4 text-left font-bold transition-colors ${
            selectedPath === "pre_loss"
              ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]"
              : "border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:border-[#1D4ED8]"
          }`}
        >
          <span className="block text-xs uppercase tracking-wide text-[#B45309] font-extrabold">
            Path A — Pre-Loss (Chakshu)
          </span>
          <span className="mt-1 block text-base sm:text-lg">
            No money lost — I caught it in time
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedPath("post_loss")}
          aria-pressed={selectedPath === "post_loss"}
          className={`min-h-[56px] rounded-xl border-2 p-4 text-left font-bold transition-colors ${
            selectedPath === "post_loss"
              ? "border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]"
              : "border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:border-[#B91C1C]"
          }`}
        >
          <span className="block text-xs uppercase tracking-wide text-[#B91C1C] font-extrabold">
            Path B — Urgent Golden Hour (1930)
          </span>
          <span className="mt-1 block text-base sm:text-lg">
            Money left my account, OR I shared an OTP / PIN, OR I installed an
            app
          </span>
        </button>
      </div>

      {/* PATH A: Pre-loss DoT Chakshu */}
      {selectedPath === "pre_loss" && (
        <div className="space-y-4 rounded-xl border border-[#BFDBFE] bg-[#F8FAFC] p-4 sm:p-5">
          <div className="rounded-lg border border-[#BFDBFE] bg-white p-3.5 text-base text-[#0F172A]">
            <strong>Chakshu (Sanchar Saathi)</strong> is for suspected fraud
            calls, SMS and WhatsApp messages. Reports made within{" "}
            <strong>{CHAKSHU_LIMITS.REPORT_WINDOW_DAYS} days</strong> are
            investigated, and older reports still help DoT find spammers. It
            does not recover money.
          </div>

          <div>
            <label
              htmlFor="chakshu-complaint-draft"
              className="block text-base font-bold text-[#0F172A]"
            >
              Auto-drafted Chakshu complaint text (sanitized for portal rules)
            </label>
            <textarea
              id="chakshu-complaint-draft"
              rows={4}
              value={chakshuText}
              onChange={(e) => setChakshuText(e.target.value)}
              className="mt-1.5 w-full rounded-xl border-2 border-[#CBD5E1] bg-white p-3 text-base text-[#0F172A]"
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span
                className={`font-bold ${
                  isChakshuReady ? "text-[#15803D]" : "text-[#B45309]"
                }`}
              >
                {charCount} / {CHAKSHU_LIMITS.MAX_CHARS} chars —{" "}
                {isChakshuReady
                  ? "Ready for Chakshu"
                  : `Aim for ${CHAKSHU_LIMITS.MIN_CHARS}–${CHAKSHU_LIMITS.MAX_CHARS} chars`}
              </span>
              <span className="text-[#475569]">
                Check the portal&apos;s current limits before submitting.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyChakshu}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-base sm:text-lg font-bold text-white hover:bg-[#1E40AF]"
          >
            {copiedChakshu ? (
              <>
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>Copied Complaint Text!</span>
              </>
            ) : (
              <>
                <Copy className="h-5 w-5" aria-hidden="true" />
                <span>Copy Complaint Text</span>
              </>
            )}
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={REPORTING_URLS.CHAKSHU_PORTAL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#1D4ED8] bg-white px-4 py-3 text-base font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
            >
              <span>Open Official Chakshu Portal</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>

            <a
              href={REPORTING_URLS.SANCHAR_SAATHI_HOME}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-4 py-3 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <span>Check Mobile Connections in My Name</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          </div>

          <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-sm sm:text-base text-[#0F172A]">
            <strong>Evidence reminder:</strong> Take a screenshot of the call
            log or message with the caller number visible, do not delete the
            chat, and never call the scammer back.
          </p>
        </div>
      )}

      {/* PATH B: Post-loss 60-minute Golden Hour Checklist */}
      {selectedPath === "post_loss" && (
        <div className="space-y-4 rounded-xl border-2 border-[#FECACA] bg-[#FEF2F2] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 text-lg sm:text-xl font-extrabold text-[#991B1B]">
              <ShieldAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>60-Minute Golden Hour Action Checklist</span>
            </h4>
            <span className="rounded-full bg-white border border-[#FCA5A5] px-3.5 py-1 text-sm font-extrabold text-[#991B1B]">
              {completedCount} of {GOLDEN_HOUR_STEPS.length} steps completed
            </span>
          </div>

          <a
            href={`tel:${EMERGENCY_NUMBERS.CYBER_HELPLINE}`}
            className="w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#B91C1C] px-5 py-3.5 text-lg sm:text-xl font-extrabold text-white hover:bg-[#991B1B]"
          >
            <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>Dial 1930 — National Cyber Crime Helpline</span>
          </a>

          <p className="text-sm sm:text-base text-[#0F172A] bg-white rounded-lg border border-[#FECACA] p-3">
            Faster reporting improves the chance of freezing stolen funds in the
            banking chain, though no helpline can guarantee full recovery.
            Always write down your <strong>1930 acknowledgement number</strong>.
          </p>

          {/* 7-step Checklist */}
          <ol className="space-y-2.5">
            {GOLDEN_HOUR_STEPS.map((label, idx) => {
              const checked = completedSteps[idx];
              return (
                <li
                  key={idx}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2.5"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleStep(idx)}
                    className="w-full min-h-[48px] flex items-start gap-3 text-left"
                  >
                    {checked ? (
                      <CheckSquare
                        className="mt-0.5 h-6 w-6 shrink-0 text-[#15803D]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className="mt-0.5 h-6 w-6 shrink-0 text-[#475569]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`text-base font-semibold ${
                        checked
                          ? "line-through text-[#475569]"
                          : "text-[#0F172A]"
                      }`}
                    >
                      {idx + 1}. {label}
                    </span>
                  </button>

                  {idx === 1 && (
                    <div className="pl-9">
                      <a
                        href={REPORTING_URLS.CYBERCRIME_PORTAL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-lg border border-[#1D4ED8] bg-[#EFF6FF] px-3.5 py-2 text-sm sm:text-base font-bold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                      >
                        <span>Open cybercrime.gov.in</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  )}

                  {idx === 2 && (
                    <div className="pl-9 space-y-2.5">
                      <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-sm sm:text-base text-[#0F172A]">
                        <p className="font-bold text-[#1D4ED8]">
                          Say This to Your Bank:
                        </p>
                        <p className="mt-1">
                          &ldquo;I am reporting an urgent cyber fraud transaction
                          on my account. Please block my UPI and cards
                          immediately, raise a fraud freeze request on the
                          beneficiary account, and record my 1930
                          acknowledgement number.&rdquo;
                        </p>
                      </div>

                      <p className="text-xs sm:text-sm text-[#475569]">
                        Honest note: Reporting an unauthorised transaction to
                        your bank within{" "}
                        <strong>
                          {RBI_REPORTING_WINDOW_WORKING_DAYS} working days
                        </strong>{" "}
                        matters under RBI&apos;s customer-protection framework,
                        though if an OTP or PIN was shared the bank may treat it
                        as customer negligence. Report immediately anyway and do
                        not assume an automatic refund.
                      </p>

                      <button
                        type="button"
                        onClick={handleCopyBankEmail}
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-lg border border-[#0F172A] bg-white px-4 py-2 text-sm sm:text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
                      >
                        {copiedBankEmail ? (
                          <>
                            <Check
                              className="h-4 w-4 text-[#15803D]"
                              aria-hidden="true"
                            />
                            <span>Copied Bank Email Draft!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            <span>Generate &amp; Copy Bank Email Draft</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {idx === 5 && (
                    <div className="pl-9 flex items-start gap-2 text-sm text-[#B45309] font-semibold">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        No private agency, lawyer, or &ldquo;ethical hacker&rdquo;
                        can recover scam money for an upfront fee.
                      </span>
                    </div>
                  )}

                  {idx === 6 && (
                    <div className="pl-9 flex flex-wrap gap-2">
                      <a
                        href={getFamilyWhatsAppUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm sm:text-base font-bold text-white hover:bg-[#166534]"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Send Family SOS on WhatsApp</span>
                      </a>
                      <a
                        href={`tel:${EMERGENCY_NUMBERS.POLICE_EMERGENCY}`}
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-lg border border-[#0F172A] bg-white px-4 py-2 text-sm sm:text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
                      >
                        <PhoneCall className="h-4 w-4" aria-hidden="true" />
                        <span>Dial 112 (In-Person Safety)</span>
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleDownloadEvidenceTxt}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-base font-bold text-white hover:bg-[#1E293B]"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              <span>Download Evidence Summary (.txt)</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-4 py-3 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Printer className="h-5 w-5" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

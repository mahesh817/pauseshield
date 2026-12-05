"use client";

import React, { useState } from "react";
import {
  analyzeUrl,
  extractUrlsFromText,
  LinkAnalysisResult,
} from "@/utils/linkGuard";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Phone,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

type ClaimedIdentity =
  | "bank"
  | "government"
  | "police"
  | "courier"
  | "promotional"
  | "unknown";

interface NumberHeaderVerdict {
  badge: string;
  severity: "safe" | "caution" | "danger";
  title: string;
  explanation: string;
  extraRule?: string;
}

const EXAMPLE_CHIPS: Array<{
  label: string;
  value: string;
  claimed: ClaimedIdentity;
}> = [
  { label: "+91 9876543210 as SBI", value: "+91 9876543210", claimed: "bank" },
  { label: "1600123456 as Bank", value: "1600123456", claimed: "bank" },
  { label: "HDFCBK-S", value: "HDFCBK-S", claimed: "bank" },
  { label: "1408889999", value: "1408889999", claimed: "promotional" },
];

function evaluateTelecomInput(
  rawInput: string,
  claimed: ClaimedIdentity
): NumberHeaderVerdict | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // If input looks purely like a URL without a phone number or SMS header, skip phone verdict
  const urls = extractUrlsFromText(trimmed);
  const nonUrlPart = urls.reduce((acc, u) => acc.replace(u, ""), trimmed).trim();
  if (urls.length > 0 && !nonUrlPart) {
    return null;
  }

  const candidate = nonUrlPart || trimmed;

  // 6. SMS header: 6 characters + -G/-S/-T/-P (optional 2-letter circle prefix like AD-)
  const smsHeader = candidate.match(
    /^(?:[A-Z]{2}-)?([A-Z0-9]{5,6})-([GSTP])$/i
  );
  if (smsHeader) {
    const code = smsHeader[1].toUpperCase();
    const suffix = smsHeader[2].toUpperCase();
    const suffixMap: Record<string, string> = {
      G: "Government (-G)",
      S: "Service (-S)",
      T: "Transactional (-T)",
      P: "Promotional (-P)",
    };
    return {
      badge: `SMS SENDER HEADER (${suffixMap[suffix]})`,
      severity: suffix === "P" ? "caution" : "safe",
      title: `Registered ${suffixMap[suffix]} SMS Header: ${code}-${suffix}`,
      explanation:
        suffix === "P"
          ? "The -P suffix is for promotional marketing SMS. Real account-freeze threats or police notices do not arrive as promotional alerts."
          : `The -${suffix} suffix indicates a ${suffixMap[suffix]} header registered under TRAI rules.`,
      extraRule:
        "A correct-looking header does not make a link safe. Never share OTPs or PINs.",
    };
  }

  const normalizedDigits = candidate.replace(/[\s\-().]/g, "");
  const stripIndiaPrefix = normalizedDigits.replace(/^(?:\+?91|0)/, "");

  // 1. Starts with 1600
  if (/^1600\d*$/.test(stripIndiaPrefix)) {
    const isCourierMismatch = claimed === "courier";
    return {
      badge: "OFFICIAL SERVICE SERIES (1600)",
      severity: isCourierMismatch ? "caution" : "safe",
      title: "TRAI 1600 Financial & Government Service Series",
      explanation: isCourierMismatch
        ? "1600 is reserved by TRAI for banks, RBI/SEBI/IRDAI/PFRDA-regulated entities, and government bodies. Couriers, utilities, and e-commerce use 1601, not 1600 — treat this mismatch with extra care."
        : "Reserved by TRAI for service and transactional calls from banks, RBI/SEBI/IRDAI/PFRDA-regulated financial entities, and government bodies.",
      extraRule:
        "Caller ID can be faked. Even on an official-looking call, NEVER share an OTP or UPI PIN, never install an app, and never move money to a 'safe account'.",
    };
  }

  // 2. Starts with 1601
  if (/^1601\d*$/.test(stripIndiaPrefix)) {
    const isBankMismatch = claimed === "bank";
    return {
      badge: isBankMismatch
        ? "HIGH RISK — WRONG SERIES FOR A BANK"
        : "OFFICIAL SERVICE SERIES (1601)",
      severity: isBankMismatch ? "danger" : "safe",
      title: isBankMismatch
        ? "1601 Should NOT Be a Bank or RBI Call"
        : "TRAI 1601 Consumer & Utility Service Series",
      explanation: isBankMismatch
        ? "HIGH RISK: Banks and RBI-regulated financial entities use the 1600 series, not 1601. Hang up and call the official number on the back of your bank card."
        : "Used for service and transactional calls from utilities, couriers and logistics (since Aug 2026) and other consumer sectors (Phase II, Nov 2026); onboarding across sectors is still in progress.",
      extraRule:
        "Caller ID can be faked. Even on an official-looking call, NEVER share an OTP or UPI PIN, never install an app, and never move money to a 'safe account'.",
    };
  }

  // 4. Starts with 140
  if (/^140\d*$/.test(stripIndiaPrefix)) {
    return {
      badge: "PROMOTIONAL / TELEMARKETING (140)",
      severity: "caution",
      title: "TRAI 140 Telemarketing Number",
      explanation:
        "140 numbers are for legitimate sales and promotional offers and can be blocked via DND (call or SMS 1909). Genuine banks do not use 140 for account freezes or legal threats.",
    };
  }

  // 7. Non-+91 international prefix
  if (/^\+(?!91)\d{6,15}$/.test(normalizedDigits)) {
    if (
      claimed === "police" ||
      claimed === "bank" ||
      claimed === "government"
    ) {
      return {
        badge: "CRITICAL SCAM FLAG — INTERNATIONAL / WHATSAPP IMPERSONATION",
        severity: "danger",
        title: "Foreign Number Claiming to Be Indian Authority or Bank",
        explanation:
          "Indian Police, CBI, Customs, government offices, and Indian banks NEVER call citizens from foreign country codes or WhatsApp-only numbers.",
      };
    }
    return {
      badge: "INTERNATIONAL NUMBER — VERIFY CAREFULLY",
      severity: "caution",
      title: "Call from Outside India (+code)",
      explanation:
        "This number has a non-+91 international country code. Never share OTPs, UPI PINs, or send money to unverified international numbers.",
    };
  }

  // 5. Ordinary 10-digit Indian mobile (+91 or 0 prefix, 10 digits starting 6-9)
  if (/^[6-9]\d{9}$/.test(stripIndiaPrefix)) {
    if (claimed === "police") {
      return {
        badge: "CRITICAL — NO REAL AGENCY ARRESTS BY PHONE OR VIDEO CALL",
        severity: "danger",
        title: "Personal Mobile Number Claiming Police / CBI / Court",
        explanation:
          "Indian Police, CBI, ED, Customs, and courts NEVER arrest, interrogate, or demand money from an ordinary 10-digit mobile number or video call.",
      };
    }
    if (claimed === "bank" || claimed === "government") {
      return {
        badge: "HIGH RISK — UNVERIFIED PERSONAL NUMBER",
        severity: "danger",
        title: "Personal Mobile Number Claiming Bank / RBI / Government",
        explanation:
          "TRAI required banks and regulated financial entities to move service calls to the 1600 series by Jan–Mar 2026. Hang up and call the number printed on the back of your bank card.",
      };
    }
    if (claimed === "courier") {
      return {
        badge: "CAUTION — UNVERIFIED NUMBER",
        severity: "caution",
        title: "Personal Mobile Number Claiming Courier / Utility",
        explanation:
          "The move to the 1601 series is still in progress (and local delivery riders may call from mobile numbers), so this alone is not proof of fraud — but never pay redelivery fees or share OTPs by link or call.",
      };
    }
    return {
      badge: "UNVERIFIED 10-DIGIT MOBILE NUMBER",
      severity: "caution",
      title: "Standard Personal Mobile Number",
      explanation:
        "If this caller asks for an OTP, UPI PIN, app install, secrecy, or urgent payment, hang up immediately.",
    };
  }

  // Fallback for WhatsApp-only or unrecognised text
  if (/whatsapp/i.test(candidate)) {
    return {
      badge: "CRITICAL SCAM FLAG — INTERNATIONAL / WHATSAPP IMPERSONATION",
      severity: "danger",
      title: "WhatsApp-Only Caller Warning",
      explanation:
        "Police, CBI, Customs, and banks never conduct arrests, interrogations, or KYC checks on WhatsApp calls.",
    };
  }

  return {
    badge: "UNRECOGNISED FORMAT",
    severity: "caution",
    title: "Could Not Match a Standard TRAI Number or SMS Header",
    explanation:
      "If you received a phone number, include all digits (e.g. +91 9876543210 or 1600123456). For SMS headers, use the format like HDFCBK-S. For links, paste the full link.",
  };
}

export default function TelecomChecker() {
  const [input, setInput] = useState("");
  const [claimed, setClaimed] = useState<ClaimedIdentity>("bank");
  const [submittedInput, setSubmittedInput] = useState("");
  const [submittedClaimed, setSubmittedClaimed] =
    useState<ClaimedIdentity>("bank");

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedInput(input.trim());
    setSubmittedClaimed(claimed);
  };

  const handleChip = (chip: (typeof EXAMPLE_CHIPS)[number]) => {
    setInput(chip.value);
    setClaimed(chip.claimed);
    setSubmittedInput(chip.value);
    setSubmittedClaimed(chip.claimed);
  };

  const telecomResult = submittedInput
    ? evaluateTelecomInput(submittedInput, submittedClaimed)
    : null;
  const detectedUrls = submittedInput ? extractUrlsFromText(submittedInput) : [];
  const linkResults: LinkAnalysisResult[] = detectedUrls.map((u) =>
    analyzeUrl(u, submittedInput)
  );

  return (
    <div className="ps-card rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-sm space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
          Check a Number, SMS ID or Link
        </h2>
        <p className="mt-1 text-base text-[#475569]">
          Instant offline check using TRAI 1600/1601/140 numbering rules and
          India&apos;s verified domain list. PauseShield NEVER visits or opens
          any link.
        </p>
      </div>

      {/* Example Chips */}
      <div>
        <p className="text-sm font-semibold text-[#475569] mb-2">
          Try a quick example:
        </p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => handleChip(chip)}
              className="min-h-[48px] rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleCheck} className="space-y-4">
        <div>
          <label
            htmlFor="telecom-input"
            className="block text-base sm:text-lg font-bold text-[#0F172A]"
          >
            Phone number, SMS Sender ID, or a link
          </label>
          <input
            id="telecom-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-base sm:text-lg text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="telecom-claimed-identity"
            className="block text-base sm:text-lg font-bold text-[#0F172A]"
          >
            Who did they claim to be?
          </label>
          <select
            id="telecom-claimed-identity"
            value={claimed}
            onChange={(e) => setClaimed(e.target.value as ClaimedIdentity)}
            className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-base sm:text-lg text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
          >
            <option value="bank">Bank / RBI / UPI</option>
            <option value="government">Government / Tax / Aadhaar</option>
            <option value="police">Police / CBI / Court</option>
            <option value="courier">Courier / Utility / E-commerce</option>
            <option value="promotional">Promotional / Offers</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={!input.trim()}
          className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-lg font-extrabold text-white hover:bg-[#1E40AF] disabled:opacity-50"
        >
          <Phone className="h-5 w-5" aria-hidden="true" />
          <span>Check Number, Sender ID or Link</span>
        </button>
      </form>

      {/* Telecom Result */}
      {telecomResult && (
        <div
          aria-live="polite"
          className={`rounded-2xl border-2 p-4 sm:p-5 space-y-2.5 ${
            telecomResult.severity === "danger"
              ? "border-[#B91C1C] bg-[#FEF2F2]"
              : telecomResult.severity === "caution"
                ? "border-[#B45309] bg-[#FFFBEB]"
                : "border-[#15803D] bg-[#F0FDF4]"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {telecomResult.severity === "danger" ? (
              <ShieldAlert
                className="mt-0.5 h-6 w-6 shrink-0 text-[#B91C1C]"
                aria-hidden="true"
              />
            ) : telecomResult.severity === "caution" ? (
              <AlertTriangle
                className="mt-0.5 h-6 w-6 shrink-0 text-[#B45309]"
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck
                className="mt-0.5 h-6 w-6 shrink-0 text-[#15803D]"
                aria-hidden="true"
              />
            )}
            <div>
              <span
                className={`inline-block rounded-full px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide text-white ${
                  telecomResult.severity === "danger"
                    ? "bg-[#B91C1C]"
                    : telecomResult.severity === "caution"
                      ? "bg-[#B45309]"
                      : "bg-[#15803D]"
                }`}
              >
                {telecomResult.badge}
              </span>
              <h3 className="mt-2 text-lg sm:text-xl font-extrabold text-[#0F172A]">
                {telecomResult.title}
              </h3>
            </div>
          </div>

          <p className="text-base text-[#0F172A]">
            {telecomResult.explanation}
          </p>

          {telecomResult.extraRule && (
            <p className="rounded-lg border border-[#CBD5E1] bg-white p-3 text-sm sm:text-base font-semibold text-[#0F172A]">
              {telecomResult.extraRule}
            </p>
          )}
        </div>
      )}

      {/* Link & APK Guard Results */}
      {linkResults.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          {linkResults.map((res, idx) => (
            <div
              key={idx}
              className={`rounded-2xl border-2 p-4 sm:p-5 space-y-2.5 ${
                res.verdict === "DANGEROUS"
                  ? "border-[#B91C1C] bg-[#FEF2F2]"
                  : res.verdict === "UNVERIFIED"
                    ? "border-[#B45309] bg-[#FFFBEB]"
                    : "border-[#15803D] bg-[#F0FDF4]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {res.verdict === "DANGEROUS" ? (
                  <ShieldAlert
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#B91C1C]"
                    aria-hidden="true"
                  />
                ) : res.verdict === "UNVERIFIED" ? (
                  <AlertTriangle
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#B45309]"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#15803D]"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#475569]">
                    Link &amp; APK Guard
                  </p>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
                    {res.verdictLabel}
                  </h3>
                </div>
              </div>

              <div className="rounded-xl border border-[#CBD5E1] bg-white p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[#475569]">
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span>Real destination:</span>
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-[#0F172A] break-all">
                  {res.registrableDomain}
                </p>
              </div>

              <ul className="list-disc pl-5 space-y-1 text-base text-[#0F172A]">
                {res.reasons.map((r, rIdx) => (
                  <li key={rIdx}>{r}</li>
                ))}
              </ul>

              <p className="rounded-lg bg-white border border-[#CBD5E1] p-3 text-sm sm:text-base font-bold text-[#1D4ED8]">
                {res.advice}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="text-sm text-[#475569] border-t border-[#E2E8F0] pt-3">
        Privacy: All phone number, SMS header, and link checks run 100% locally
        on your device. PauseShield never opens links or sends them anywhere.
      </p>
    </div>
  );
}

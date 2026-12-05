"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ScamVerdict } from "@/types/scam";
import { RULES_LAST_VERIFIED } from "@/data/indianScamRules";
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from "@/utils/speechHelper";
import PlaybookTracker from "@/components/PlaybookTracker";
import AnnotatedMessage from "@/components/AnnotatedMessage";
import PausePledge from "@/components/PausePledge";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  PhoneCall,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";

interface VerdictCardProps {
  verdict: ScamVerdict;
  onReset: () => void;
  onCallFamily?: () => void;
  /** Extension slot right below the Safe Exit Script (e.g., FamilyShield SOS) */
  familySlot?: React.ReactNode;
  /** Extension slot at the bottom of the verdict (e.g., ReportingRouter) */
  reportingSlot?: React.ReactNode;
}

export default function VerdictCard({
  verdict,
  onReset,
  onCallFamily,
  familySlot,
  reportingSlot,
}: VerdictCardProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [isReading, setIsReading] = useState(false);
  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => isSpeechSynthesisSupported(),
    () => false
  );
  const [showUnderHood, setShowUnderHood] = useState(false);

  useEffect(() => {
    // Move keyboard/screen-reader focus smoothly to the verdict heading when it appears
    headingRef.current?.focus();
    return () => {
      stopSpeaking();
    };
  }, [verdict]);

  const handleReadAloud = () => {
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }

    const spokenSummary = [
      verdict.headline + ".",
      `Risk score ${verdict.riskScore} out of 100.`,
      verdict.legalRealityCheck.whatRealIndianLawDoes,
      "Say this and hang up:",
      verdict.safeExitScript,
      "Your next safe steps:",
      ...verdict.immediateSteps,
    ].join(" ");

    speakText(spokenSummary, {
      onStart: () => setIsReading(true),
      onEnd: () => setIsReading(false),
      onError: () => setIsReading(false),
    });
  };

  const theme =
    verdict.verdictLevel === "SCAM_HIGH_RISK"
      ? {
          bg: "bg-[#FEF2F2]",
          border: "border-[#B91C1C]",
          badge: "bg-[#B91C1C] text-white",
          text: "text-[#991B1B]",
          bar: "bg-[#B91C1C]",
          Icon: ShieldAlert,
        }
      : verdict.verdictLevel === "SUSPICIOUS_CAUTION"
        ? {
            bg: "bg-[#FFFBEB]",
            border: "border-[#B45309]",
            badge: "bg-[#B45309] text-white",
            text: "text-[#92400E]",
            bar: "bg-[#B45309]",
            Icon: AlertTriangle,
          }
        : {
            bg: "bg-[#F0FDF4]",
            border: "border-[#15803D]",
            badge: "bg-[#15803D] text-white",
            text: "text-[#166534]",
            bar: "bg-[#15803D]",
            Icon: ShieldCheck,
          };

  const BannerIcon = theme.Icon;
  const engineLabel =
    verdict.engineUsed === "gemini"
      ? "Verified by Gemini AI"
      : "Instant Offline Safety Shield";

  return (
    <div
      aria-live="polite"
      className="space-y-4 sm:space-y-5"
    >
      {/* Top-most urgent 1930 banner if money/OTP/app was already shared */}
      {verdict.alreadyLostSomething && (
        <div className="rounded-2xl border-2 border-[#B91C1C] bg-[#B91C1C] p-4 sm:p-5 text-white shadow-md">
          <p className="text-sm font-bold uppercase tracking-wider text-[#FEE2E2]">
            Immediate Financial Action Needed
          </p>
          <p className="mt-1 text-base sm:text-lg font-bold">
            Because money left or an OTP / PIN / app was shared, report right
            now during the Golden Hour.
          </p>
          <a
            href="tel:1930"
            className="mt-3 w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-white px-5 py-3.5 text-xl font-extrabold text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            <PhoneCall className="h-6 w-6" aria-hidden="true" />
            <span>ACT NOW — Call 1930</span>
          </a>
        </div>
      )}

      {/* 1. Banner with 0-100 gauge, icon, headline, confidence, engine badge */}
      <section
        className={`ps-card rounded-2xl border-2 ${theme.border} ${theme.bg} p-4 sm:p-6`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs sm:text-sm font-bold ${theme.badge}`}
          >
            Confidence: {verdict.confidence}
          </span>
          <span className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-white px-3 py-1 text-xs sm:text-sm font-semibold text-[#0F172A]">
            {engineLabel}
          </span>
        </div>

        <div className="flex items-start gap-3.5">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${theme.badge}`}
          >
            <BannerIcon className="h-7 w-7" aria-hidden="true" />
          </span>
          <div className="flex-1 min-w-0">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${theme.text} focus:outline-none`}
            >
              {verdict.headline}
            </h2>
            <p className="mt-1 text-base font-semibold text-[#0F172A]">
              Category: {verdict.scamCategory}
            </p>
          </div>
        </div>

        {/* 0-100 Risk Gauge */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm font-bold text-[#0F172A] mb-1.5">
            <span>Scam Risk Score</span>
            <span>{verdict.riskScore} / 100</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={verdict.riskScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Scam risk score ${verdict.riskScore} out of 100`}
            className="h-3.5 w-full overflow-hidden rounded-full bg-white border border-[#CBD5E1]"
          >
            <div
              className={`h-full ${theme.bar}`}
              style={{ width: `${verdict.riskScore}%` }}
            />
          </div>
        </div>
      </section>

      {/* 2. Read This Out Loud to Me */}
      {speechSupported && (
        <button
          type="button"
          onClick={handleReadAloud}
          className="w-full min-h-[54px] inline-flex items-center justify-center gap-2.5 rounded-xl border-2 border-[#1D4ED8] bg-[#EFF6FF] px-5 py-3 text-lg font-bold text-[#1D4ED8] hover:bg-[#DBEAFE]"
        >
          {isReading ? (
            <>
              <VolumeX className="h-6 w-6" aria-hidden="true" />
              <span>Stop Reading Aloud</span>
            </>
          ) : (
            <>
              <Volume2 className="h-6 w-6" aria-hidden="true" />
              <span>Read This Out Loud to Me</span>
            </>
          )}
        </button>
      )}

      {/* 3. Say This & Hang Up */}
      <section
        aria-label="Safe exit script"
        className="ps-card rounded-xl border-2 border-[#0F172A] bg-white p-4 sm:p-5"
      >
        <h3 className="text-lg font-bold text-[#0F172A]">
          Say This &amp; Hang Up
        </h3>
        <blockquote className="mt-2 rounded-xl border-l-4 border-[#1D4ED8] bg-[#F8FAFC] p-4 text-lg sm:text-xl font-bold text-[#0F172A]">
          &ldquo;{verdict.safeExitScript}&rdquo;
        </blockquote>
        <p className="mt-2.5 text-sm sm:text-base font-semibold text-[#15803D]">
          Hanging up is NOT a crime. You do not have to be polite.
        </p>
      </section>

      {/* EXTENSION SLOT 1: Family tools (e.g., FamilyShield 1-Tap SOS) */}
      {familySlot && (
        <div data-slot="family-tools">{familySlot}</div>
      )}

      {/* 4. PlaybookTracker */}
      <PlaybookTracker
        playbook={verdict.playbook}
        scamCategory={verdict.scamCategory}
      />

      {/* 5. Counter-Questions to Ask Them */}
      <section
        aria-label="Counter-questions a scammer cannot answer"
        className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
      >
        <h3 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
          <HelpCircle className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
          <span>Counter-Questions to Ask Them</span>
        </h3>
        <p className="mt-1 text-sm text-[#475569]">
          Scammers panic or shout when asked questions they cannot verify:
        </p>
        <ul className="mt-3 space-y-2.5">
          {verdict.counterQuestions.map((q, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-base font-medium text-[#0F172A]"
            >
              &ldquo;{q}&rdquo;
            </li>
          ))}
        </ul>
      </section>

      {/* 6. AnnotatedMessage (when text exists) */}
      {verdict.sourceText && (
        <AnnotatedMessage
          text={verdict.sourceText}
          tactics={verdict.detectedTactics}
        />
      )}

      {/* 7. Scammer Playbook vs. Real Indian Law */}
      <section
        aria-label="Scammer claims compared with real Indian law"
        className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
      >
        <h3 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
          <Scale className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
          <span>Scammer Playbook vs. Real Indian Law</span>
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#B91C1C]">
              What the Caller Claims
            </p>
            <p className="mt-1 text-base text-[#0F172A]">
              {verdict.legalRealityCheck.whatScammerClaims}
            </p>
          </div>
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#15803D]">
              What Real Indian Law Does
            </p>
            <p className="mt-1 text-base text-[#0F172A]">
              {verdict.legalRealityCheck.whatRealIndianLawDoes}
            </p>
          </div>
        </div>
      </section>

      {/* 8. Psychological Hooks Detected */}
      {verdict.detectedTactics.length > 0 && (
        <section
          aria-label="Psychological hooks detected"
          className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
        >
          <h3 className="text-lg font-bold text-[#0F172A]">
            Psychological Hooks Detected
          </h3>
          <div className="mt-3 space-y-2.5">
            {verdict.detectedTactics.map((item, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <span className="inline-block rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-sm font-bold text-[#B91C1C]">
                  {item.tactic}
                </span>
                <p className="mt-1.5 text-base text-[#0F172A]">
                  {item.explanation}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. Your 3 Immediate Safe Steps */}
      <section
        aria-label="Your 3 immediate safe steps"
        className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
      >
        <h3 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
          <CheckCircle2
            className="h-5 w-5 text-[#15803D]"
            aria-hidden="true"
          />
          <span>Your 3 Immediate Safe Steps</span>
        </h3>
        <ol className="mt-3 space-y-2.5">
          {verdict.immediateSteps.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-sm font-bold text-white">
                {idx + 1}
              </span>
              <span className="text-base font-medium text-[#0F172A]">
                {step}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* 10. PausePledge */}
      <PausePledge onCallFamily={onCallFamily} />

      {/* EXTENSION SLOT 2: Reporting tools (e.g., ReportingRouter) */}
      {reportingSlot && (
        <div data-slot="reporting-tools">{reportingSlot}</div>
      )}

      {/* 11. Collapsible "Under the hood" */}
      <section className="ps-card rounded-xl border border-[#E2E8F0] bg-white">
        <button
          type="button"
          aria-expanded={showUnderHood}
          onClick={() => setShowUnderHood((v) => !v)}
          className="w-full min-h-[52px] flex items-center justify-between px-4 py-3 text-left text-base font-bold text-[#0F172A]"
        >
          <span>Under the hood (How PauseShield checked this)</span>
          {showUnderHood ? (
            <ChevronUp className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showUnderHood && (
          <div className="border-t border-[#E2E8F0] px-4 py-3.5 text-sm text-[#475569] space-y-1.5">
            <p>
              <strong>Engine used:</strong> {engineLabel}
              {verdict.modelUsed ? ` (${verdict.modelUsed})` : ""}
            </p>
            {typeof verdict.responseTimeMs === "number" && (
              <p>
                <strong>Response time:</strong> {verdict.responseTimeMs} ms
              </p>
            )}
            <p>
              <strong>Local rules fired:</strong>{" "}
              {verdict.firedRules && verdict.firedRules.length > 0
                ? verdict.firedRules.join(", ")
                : "None"}
            </p>
            <p>
              <strong>Safety ratchet active:</strong>{" "}
              {verdict.hardRuleTriggered
                ? "Yes — deterministic hard rule locked minimum High Risk"
                : "Standard scoring"}
            </p>
            <p>
              <strong>Indian rules last verified:</strong> {RULES_LAST_VERIFIED}
            </p>
          </div>
        )}
      </section>

      {/* 12. Check Another Call or Message */}
      <button
        type="button"
        onClick={() => {
          stopSpeaking();
          setIsReading(false);
          onReset();
        }}
        className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-5 py-3.5 text-lg font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
      >
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
        <span>Check Another Call or Message</span>
      </button>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import {
  AlreadyDoneAction,
  ClaimedCaller,
  PressureAction,
  TriageInput,
} from "@/types/scam";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  Package,
  ShieldAlert,
  Users,
} from "lucide-react";

interface PanicTriageWizardProps {
  onSubmitTriage: (triage: TriageInput) => void;
  isLoading?: boolean;
}

const CALLER_OPTIONS: Array<{
  id: ClaimedCaller;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "police_cbi_ed",
    title: "Police / CBI / ED / Customs / Judge",
    subtitle: "Claims you are in trouble, have a warrant, or under 'digital arrest'",
    icon: ShieldAlert,
  },
  {
    id: "courier_trai",
    title: "Courier (FedEx, DHL, BlueDart) or TRAI / SIM Office",
    subtitle: "Claims an illegal parcel, Aadhaar misuse, or SIM disconnection",
    icon: Package,
  },
  {
    id: "bank_upi_utility",
    title: "Bank, RBI, UPI App, or Electricity / Gas",
    subtitle: "Claims KYC expiry, blocked account, refund, or power cut",
    icon: Building2,
  },
  {
    id: "family_friend",
    title: "A Family Member or Friend in Sudden Trouble",
    subtitle: "Calling from a new number, crying, accident, or urgent arrest",
    icon: Users,
  },
  {
    id: "job_investment",
    title: "Job Recruiter, HR, or Investment / Stock Group",
    subtitle: "Easy daily tasks, Telegram groups, or guaranteed returns",
    icon: Briefcase,
  },
];

const PRESSURE_OPTIONS: Array<{
  id: PressureAction;
  label: string;
  detail: string;
}> = [
  {
    id: "stay_on_video",
    label: 'Stay on video call / don\'t hang up ("Digital Arrest")',
    detail: "Ordering you to keep WhatsApp/Skype video open or stay in one room",
  },
  {
    id: "keep_secret",
    label: "Keep it secret from family or bank",
    detail: "Warning you not to tell your spouse, children, parents, or branch",
  },
  {
    id: "transfer_to_verify",
    label: 'Transfer money to "verify" innocence or close a case',
    detail: 'Asking for a deposit into an "RBI", "safe", or "verification" account',
  },
  {
    id: "install_remote_app",
    label: "Install an app (AnyDesk, TeamViewer, QuickSupport or an APK)",
    detail: "Asking to share your screen or install an app sent via chat",
  },
  {
    id: "share_otp_pin",
    label: 'Share OTP, Aadhaar/card details, or enter UPI PIN to "receive" money',
    detail: "Saying your PIN or QR scan is needed for a refund or KYC",
  },
  {
    id: "urgent_cash_unknown_num",
    label: "Send urgent cash / UPI from an unknown number",
    detail: "Rushing you to pay within minutes without calling their saved number",
  },
  {
    id: "none_just_update",
    label: "None of these — it is just an official-looking update with no threat",
    detail: "No fear, no secrecy, no app install, no OTP/PIN or payment request",
  },
];

const ALREADY_DONE_OPTIONS: Array<{
  id: AlreadyDoneAction;
  label: string;
}> = [
  { id: "sent_money", label: "I sent money" },
  {
    id: "shared_otp_pin",
    label: "I shared an OTP / PIN / card or Aadhaar details",
  },
  { id: "installed_app", label: "I installed an app or APK" },
  { id: "still_on_video", label: "I'm still on the video call" },
  { id: "nothing_yet", label: "Nothing yet — I'm safe so far" },
];

export default function PanicTriageWizard({
  onSubmitTriage,
  isLoading = false,
}: PanicTriageWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [claimedCaller, setClaimedCaller] = useState<ClaimedCaller | null>(
    null
  );
  const [pressureActions, setPressureActions] = useState<PressureAction[]>([]);
  const [alreadyDone, setAlreadyDone] = useState<AlreadyDoneAction[]>([
    "nothing_yet",
  ]);

  const handleSelectCaller = (caller: ClaimedCaller) => {
    setClaimedCaller(caller);
    setStep(2);
  };

  const togglePressure = (action: PressureAction) => {
    setPressureActions((prev) => {
      if (action === "none_just_update") {
        return prev.includes("none_just_update") ? [] : ["none_just_update"];
      }
      const withoutNone = prev.filter((item) => item !== "none_just_update");
      return withoutNone.includes(action)
        ? withoutNone.filter((item) => item !== action)
        : [...withoutNone, action];
    });
  };

  const toggleAlreadyDone = (action: AlreadyDoneAction) => {
    setAlreadyDone((prev) => {
      if (action === "nothing_yet") {
        return ["nothing_yet"];
      }
      const withoutSafe = prev.filter((item) => item !== "nothing_yet");
      const next = withoutSafe.includes(action)
        ? withoutSafe.filter((item) => item !== action)
        : [...withoutSafe, action];
      return next.length === 0 ? ["nothing_yet"] : next;
    });
  };

  const handleFinish = () => {
    if (!claimedCaller) return;
    onSubmitTriage({
      claimedCaller,
      pressureActions,
      alreadyDone,
    });
  };

  return (
    <div
      className="ps-card rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-sm"
      aria-label="3-Step Panic Check"
    >
      {/* Progress & Back */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-3.5 py-1 text-sm font-bold text-[#1D4ED8] border border-[#BFDBFE]">
          Step {step} of 3
        </span>

        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="min-h-[52px] inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-base font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Back</span>
          </button>
        )}
      </div>

      {/* Step 1 */}
      {step === 1 && (
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Who does the caller claim to be?
          </h2>
          <p className="mt-1 text-base text-[#475569]">
            Tap one card below — no typing needed.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3">
            {CALLER_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = claimedCaller === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleSelectCaller(option.id)}
                  className={`min-h-[64px] w-full flex items-start gap-3.5 rounded-xl border-2 p-4 text-left transition-colors ${
                    selected
                      ? "border-[#1D4ED8] bg-[#EFF6FF]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#1D4ED8] hover:bg-white"
                  }`}
                >
                  <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-lg font-bold text-[#0F172A]">
                      {option.title}
                    </span>
                    <span className="mt-0.5 block text-sm sm:text-base text-[#475569]">
                      {option.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && (
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            What are they pressuring you to do?
          </h2>
          <p className="mt-1 text-base text-[#475569]">
            Tap everything that matches what they are saying right now.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5">
            {PRESSURE_OPTIONS.map((option) => {
              const checked = pressureActions.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => togglePressure(option.id)}
                  className={`min-h-[58px] w-full flex items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-colors ${
                    checked
                      ? "border-[#1D4ED8] bg-[#EFF6FF]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8] hover:bg-white"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 ${
                      checked
                        ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                        : "border-[#64748B] bg-white"
                    }`}
                  >
                    {checked && <Check className="h-4 w-4 stroke-[3]" />}
                  </span>
                  <span>
                    <span className="block text-base sm:text-lg font-bold text-[#0F172A]">
                      {option.label}
                    </span>
                    <span className="block text-sm text-[#475569]">
                      {option.detail}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3.5 text-lg font-bold text-white hover:bg-[#1E40AF]"
            >
              <span>Next: One Last Question</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3 */}
      {step === 3 && (
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Have you already done any of this?
          </h2>
          <p className="mt-1 text-base text-[#475569]">
            Be honest — PauseShield stores nothing. This decides if you need
            1930 help immediately.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5">
            {ALREADY_DONE_OPTIONS.map((option) => {
              const checked = alreadyDone.includes(option.id);
              const isDanger = option.id !== "nothing_yet" && checked;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleAlreadyDone(option.id)}
                  className={`min-h-[54px] w-full flex items-center gap-3 rounded-xl border-2 p-3.5 text-left transition-colors ${
                    isDanger
                      ? "border-[#B91C1C] bg-[#FEF2F2]"
                      : checked
                        ? "border-[#15803D] bg-[#F0FDF4]"
                        : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8] hover:bg-white"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 ${
                      isDanger
                        ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                        : checked
                          ? "border-[#15803D] bg-[#15803D] text-white"
                          : "border-[#64748B] bg-white"
                    }`}
                  >
                    {checked && <Check className="h-4 w-4 stroke-[3]" />}
                  </span>
                  <span className="text-base sm:text-lg font-bold text-[#0F172A]">
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <button
              type="button"
              disabled={isLoading || !claimedCaller}
              onClick={handleFinish}
              className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-6 py-3.5 text-lg font-extrabold text-white hover:bg-[#991B1B] disabled:opacity-60"
            >
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              <span>
                {isLoading ? "Checking Now..." : "CHECK IF THIS IS A SCAM"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

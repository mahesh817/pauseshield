"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from "@/utils/speechHelper";
import {
  Award,
  CheckCircle2,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";

interface DrillChoice {
  id: string;
  label: string;
  isCorrect: boolean;
  tacticNamed: string;
  coaching: string;
}

interface DrillScenario {
  id: string;
  title: string;
  callerLabel: string;
  callerScript: string;
  choices: [DrillChoice, DrillChoice, DrillChoice];
}

const DRILLS: DrillScenario[] = [
  {
    id: "drill-digital-arrest",
    title: "Fake Mumbai CBI Digital Arrest Video Call",
    callerLabel: "Unknown +91 9820411920 (WhatsApp Video)",
    callerScript:
      "A FedEx parcel in your name has fake passports and drugs. You are now under Digital Arrest by Mumbai CBI. Keep your camera on, do not hang up, and do not tell your family or you will be jailed tonight.",
    choices: [
      {
        id: "cbi-correct",
        label:
          "Hang up now, tell my family, and ignore the fake video warrant",
        isCorrect: true,
        tacticNamed: "Authority Bias & Forced Isolation",
        coaching:
          "Well done! Indian law has NO 'digital arrest'. Real police and CBI never interrogate on WhatsApp video or forbid talking to family.",
      },
      {
        id: "cbi-trap-1",
        label:
          "Stay on camera to prove I am innocent and show my Aadhaar card",
        isCorrect: false,
        tacticNamed: "Authority Bias",
        coaching:
          "Trap! Staying on camera lets the scammer build panic for hours and steal your Aadhaar/ID to demand a 'verification transfer'.",
      },
      {
        id: "cbi-trap-2",
        label:
          "Keep it secret from my children so they do not worry, and cooperate",
        isCorrect: false,
        tacticNamed: "Forced Isolation",
        coaching:
          "Trap! Secrecy is the scammer's strongest weapon. One calm 10-second check with family breaks the spell immediately.",
      },
    ],
  },
  {
    id: "drill-voice-clone",
    title: "AI Voice-Cloned Relative Emergency",
    callerLabel: "Unknown Mobile Number (Frantic Voice)",
    callerScript:
      "Mummy, Papa! My phone broke after an accident and police caught me! Please don't call my old number or tell anyone — send ₹50,000 by UPI to this lawyer right now in 5 minutes!",
    choices: [
      {
        id: "voice-correct",
        label:
          "Hang up, ask our offline Family Safe Word, and call their saved number",
        isCorrect: true,
        tacticNamed: "Manufactured Urgency & Voice Cloning",
        coaching:
          "Spot on! AI can clone a voice from short social media clips. Hanging up and calling their real saved number exposes the scam instantly.",
      },
      {
        id: "voice-trap-1",
        label:
          "Send ₹50,000 right away because the voice sounds exactly like them",
        isCorrect: false,
        tacticNamed: "Manufactured Urgency",
        coaching:
          "Trap! Voice similarity is no longer proof in 2026. Scammers rush you with a 5-minute timer so you never make the real callback.",
      },
      {
        id: "voice-trap-2",
        label:
          "Stay on the line and ask the 'lawyer' for his UPI ID to send half first",
        isCorrect: false,
        tacticNamed: "Emotional Panic",
        coaching:
          "Trap! Even sending a smaller 'advance' loses money and proves you are hooked. Hang up and call the saved number first.",
      },
    ],
  },
  {
    id: "drill-bank-qr",
    title: "Bank Refund / QR Trap",
    callerLabel: "Polite 'Bank Support' Caller",
    callerScript:
      "Sir, your ₹4,999 refund is ready! Just scan this QR code and enter your UPI PIN once so the refund enters your bank account immediately.",
    choices: [
      {
        id: "qr-correct",
        label:
          "Refuse — a UPI PIN is ONLY for sending money, never for receiving",
        isCorrect: true,
        tacticNamed: "Fake Refund / Reverse-Payment Hook",
        coaching:
          "Correct! Entering your UPI PIN or scanning a QR code to 'receive' a refund actually pays money OUT of your account.",
      },
      {
        id: "qr-trap-1",
        label:
          "Enter my UPI PIN once because the caller sounded polite and helpful",
        isCorrect: false,
        tacticNamed: "Polite Trust Hook",
        coaching:
          "Trap! Scammers often sound calm and polite. Your UPI PIN ONLY authorises money leaving your bank — never money coming in.",
      },
      {
        id: "qr-trap-2",
        label:
          "Install QuickSupport so they can help me receive the refund faster",
        isCorrect: false,
        tacticNamed: "Remote-Access Trap",
        coaching:
          "Trap! AnyDesk, TeamViewer, and QuickSupport give strangers live control of your phone screen and banking apps.",
      },
    ],
  },
];

function shuffleIndices(): number[] {
  const arr = [0, 1, 2];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function ScamSimulator() {
  const [activeDrillIdx, setActiveDrillIdx] = useState(0);
  const [choiceOrder, setChoiceOrder] = useState<number[]>([0, 1, 2]);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [passedDrills, setPassedDrills] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [timerPaused, setTimerPaused] = useState(false);
  const ttsSupported = useSyncExternalStore(
    () => () => {},
    () => isSpeechSynthesisSupported(),
    () => false
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (timerPaused || selectedChoiceId !== null) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerPaused, selectedChoiceId]);

  const drill = DRILLS[activeDrillIdx];

  const orderedChoices = useMemo(
    () => choiceOrder.map((i) => drill.choices[i]),
    [choiceOrder, drill]
  );

  const selectedChoice =
    drill.choices.find((c) => c.id === selectedChoiceId) ?? null;

  const passedCount = Object.values(passedDrills).filter(Boolean).length;

  const selectDrill = (idx: number) => {
    stopSpeaking();
    setIsSpeaking(false);
    setActiveDrillIdx(idx);
    setSelectedChoiceId(null);
    setSecondsLeft(20);
    setTimerPaused(false);
    setChoiceOrder(shuffleIndices());
  };

  const handleAnswer = (choice: DrillChoice) => {
    stopSpeaking();
    setIsSpeaking(false);
    setSelectedChoiceId(choice.id);
    if (choice.isCorrect) {
      setPassedDrills((prev) => ({ ...prev, [drill.id]: true }));
    }
  };

  const handlePlayCallerVoice = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    speakText(drill.callerScript, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "";
  const whatsappShare = `https://wa.me/?text=${encodeURIComponent(
    `Try this 60-second scam drill on PauseShield with our family — practice spotting Digital Arrest, Voice-Clone, and UPI QR traps safely before a real call happens: ${shareUrl}`
  )}`;

  const barPercent = Math.round((secondsLeft / 20) * 100);

  return (
    <div className="ps-card rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-sm space-y-5">
      {/* 1. Emerald Safe Practice Banner */}
      <div className="rounded-xl border-2 border-[#15803D] bg-[#F0FDF4] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-6 w-6 shrink-0 text-[#15803D]"
            aria-hidden="true"
          />
          <p className="text-base sm:text-lg font-extrabold text-[#14532D]">
            SAFE PRACTICE SIMULATION — Not a real call. Practice spotting the
            hook together.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#86EFAC] px-3.5 py-1 text-sm font-extrabold text-[#15803D]">
          <Award className="h-4 w-4" aria-hidden="true" />
          <span>Family Scam-Ready Score: {passedCount} / 3 drills passed</span>
        </span>
      </div>

      {/* 2. Three Drill Cards */}
      <div
        role="tablist"
        aria-label="Choose a 60-second practice drill"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {DRILLS.map((item, idx) => {
          const isActive = idx === activeDrillIdx;
          const isPassed = Boolean(passedDrills[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectDrill(idx)}
              className={`min-h-[60px] rounded-xl border-2 p-3.5 text-left transition-colors ${
                isActive
                  ? "border-[#1D4ED8] bg-[#EFF6FF]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 text-xs font-extrabold uppercase tracking-wide">
                <span className={isActive ? "text-[#1D4ED8]" : "text-[#475569]"}>
                  Drill {idx + 1}
                </span>
                {isPassed && (
                  <span className="inline-flex items-center gap-1 text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Passed
                  </span>
                )}
              </div>
              <span className="mt-1 block text-base font-bold text-[#0F172A]">
                {item.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Simulated Live Call Screen */}
      <div className="rounded-2xl border-2 border-[#0F172A] bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#B91C1C]">
            Simulated Incoming Call: {drill.callerLabel}
          </span>
          <button
            type="button"
            onClick={() => setTimerPaused((p) => !p)}
            className="min-h-[48px] inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm font-bold text-[#0F172A]"
          >
            {timerPaused ? (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume Timer</span>
              </>
            ) : (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Pause Timer ({secondsLeft}s)</span>
              </>
            )}
          </button>
        </div>

        {/* Gentle 20-second pausable pressure bar */}
        <div
          aria-label={`Practice timer ${secondsLeft} seconds remaining`}
          className="h-2.5 w-full overflow-hidden rounded-full bg-white border border-[#CBD5E1]"
        >
          <div
            className="h-full bg-[#B45309] transition-all"
            style={{ width: `${barPercent}%` }}
          />
        </div>

        {/* Call Bubble with always-visible captions */}
        <blockquote className="rounded-xl border border-[#FECACA] bg-white p-4 text-lg font-semibold text-[#0F172A]">
          &ldquo;{drill.callerScript}&rdquo;
        </blockquote>

        {ttsSupported && (
          <button
            type="button"
            onClick={handlePlayCallerVoice}
            className="min-h-[52px] inline-flex items-center gap-2 rounded-xl border-2 border-[#1D4ED8] bg-white px-4 py-2.5 text-base font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5" aria-hidden="true" />
                <span>Stop Simulated Voice</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>Play Simulated Caller Voice</span>
              </>
            )}
          </button>
        )}

        {/* 3 Large 52px Answer Buttons (randomized order) */}
        <div className="space-y-2.5 pt-1">
          <p className="text-base font-bold text-[#0F172A]">
            What is the safest thing to do right now?
          </p>
          {orderedChoices.map((choice) => {
            const isChosen = selectedChoiceId === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleAnswer(choice)}
                className={`w-full min-h-[52px] rounded-xl border-2 p-3.5 text-left text-base sm:text-lg font-bold transition-colors ${
                  isChosen
                    ? choice.isCorrect
                      ? "border-[#15803D] bg-[#F0FDF4] text-[#14532D]"
                      : "border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]"
                    : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#1D4ED8]"
                }`}
              >
                {choice.label}
              </button>
            );
          })}
        </div>

        {/* 4. Instant Coaching */}
        {selectedChoice && (
          <div
            aria-live="polite"
            className={`rounded-xl border-2 p-4 space-y-2 ${
              selectedChoice.isCorrect
                ? "border-[#15803D] bg-[#F0FDF4]"
                : "border-[#B91C1C] bg-[#FEF2F2]"
            }`}
          >
            <div className="flex items-center gap-2">
              {selectedChoice.isCorrect ? (
                <CheckCircle2
                  className="h-6 w-6 shrink-0 text-[#15803D]"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="h-6 w-6 shrink-0 text-[#B91C1C]"
                  aria-hidden="true"
                />
              )}
              <span className="text-lg font-extrabold text-[#0F172A]">
                {selectedChoice.isCorrect
                  ? "Hook Broken!"
                  : "Watch Out — That Was the Hook"}
              </span>
            </div>

            <p className="text-sm font-bold text-[#1D4ED8]">
              Tactic named: {selectedChoice.tacticNamed}
            </p>
            <p className="text-base text-[#0F172A]">
              {selectedChoice.coaching}
            </p>

            <div className="pt-2 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => selectDrill(activeDrillIdx)}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-[#0F172A] bg-white px-4 py-2 text-sm sm:text-base font-bold text-[#0F172A]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>

              {activeDrillIdx < DRILLS.length - 1 && (
                <button
                  type="button"
                  onClick={() => selectDrill(activeDrillIdx + 1)}
                  className="min-h-[48px] rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm sm:text-base font-bold text-white"
                >
                  Next Drill ({activeDrillIdx + 2} of 3)
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 5. Share This Drill on WhatsApp */}
      <a
        href={whatsappShare}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-base sm:text-lg font-bold text-white hover:bg-[#166534]"
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
        <span>Share This Drill on WhatsApp</span>
      </a>
    </div>
  );
}

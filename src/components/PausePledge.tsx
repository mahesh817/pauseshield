"use client";

import React, { useEffect, useState } from "react";
import { PauseCircle, Phone, X } from "lucide-react";

const GROUNDING_LINES = [
  "No real police officer, bank or relative needs money in the next 10 minutes.",
  "Hang up. Breathe. Call someone you trust.",
  "Fear and hurry are the scammer's main weapons. Time breaks their power.",
  "Hanging up is NOT a crime. You do not owe strangers politeness.",
  "Your money is safest when you do nothing for 10 minutes and check with family.",
];

interface PausePledgeProps {
  onCallFamily?: () => void;
}

export default function PausePledge({ onCallFamily }: PausePledgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) return;

    const tick = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const rotate = setInterval(() => {
      setLineIdx((prev) => (prev + 1) % GROUNDING_LINES.length);
    }, 7000);

    return () => {
      clearInterval(tick);
      clearInterval(rotate);
    };
  }, [isOpen]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSecondsLeft(600);
          setLineIdx(0);
          setIsOpen(true);
        }}
        className="w-full min-h-[54px] flex items-center justify-center gap-2.5 rounded-xl border-2 border-[#15803D] bg-[#F0FDF4] px-5 py-3.5 text-lg font-bold text-[#15803D] hover:bg-[#DCFCE7] transition-colors"
      >
        <PauseCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span>Pause 10 minutes before doing anything</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-pledge-heading"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F172A]/95 px-5 py-8 text-white"
        >
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close 10-minute pause screen"
            className="absolute right-4 top-4 min-h-[52px] min-w-[52px] flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-base font-semibold text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            <span>Close</span>
          </button>

          <div className="max-w-md w-full text-center space-y-6">
            <h2
              id="pause-pledge-heading"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight"
            >
              Take a 10-Minute Pause
            </h2>

            <div className="flex flex-col items-center justify-center">
              <div
                aria-hidden="true"
                className="ps-breathe-circle flex h-44 w-44 items-center justify-center rounded-full border-4 border-[#34D399] bg-[#064E3B]/70 shadow-lg"
              >
                <span className="text-4xl font-mono font-bold text-white">
                  {mins}:{secs}
                </span>
              </div>
              <p className="mt-3 text-sm text-[#A7F3D0]">
                Breathe slowly in for 4 seconds, out for 4 seconds.
              </p>
            </div>

            <p
              aria-live="polite"
              className="min-h-[4rem] rounded-xl border border-white/20 bg-white/10 p-4 text-lg font-medium leading-relaxed text-[#F8FAFC]"
            >
              {GROUNDING_LINES[lineIdx]}
            </p>

            <div className="space-y-3 pt-2">
              {onCallFamily ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onCallFamily();
                  }}
                  className="w-full min-h-[56px] flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-6 py-3.5 text-lg font-bold text-white hover:bg-[#166534]"
                >
                  <Phone className="h-5 w-5" aria-hidden="true" />
                  <span>Now call a family member</span>
                </button>
              ) : (
                <a
                  href="tel:"
                  onClick={() => setIsOpen(false)}
                  className="w-full min-h-[56px] flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-6 py-3.5 text-lg font-bold text-white hover:bg-[#166534]"
                >
                  <Phone className="h-5 w-5" aria-hidden="true" />
                  <span>Now call a family member</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-full min-h-[52px] rounded-xl border border-white/30 px-5 py-3 text-base font-semibold text-white hover:bg-white/10"
              >
                Return to Safety Verdict
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

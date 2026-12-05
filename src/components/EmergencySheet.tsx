"use client";

import React, { useEffect, useRef } from "react";
import { PhoneCall, ShieldAlert, X } from "lucide-react";

interface EmergencySheetProps {
  isOpen: boolean;
  onClose: () => void;
  reportingSlot?: React.ReactNode;
}

export default function EmergencySheet({
  isOpen,
  onClose,
  reportingSlot,
}: EmergencySheetProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/70 p-0 sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#F8FAFC] border-2 border-[#B91C1C] shadow-2xl">
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldAlert
              className="h-6 w-6 shrink-0 text-[#B91C1C]"
              aria-hidden="true"
            />
            <h2
              id="emergency-sheet-title"
              className="text-xl font-extrabold text-[#991B1B]"
            >
              Emergency Scam Help — India
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close emergency help sheet"
            className="min-h-[52px] min-w-[52px] inline-flex items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Quick 1930 + 112 */}
          <div className="rounded-xl border-2 border-[#B91C1C] bg-white p-4 space-y-3">
            <p className="text-base font-semibold text-[#0F172A]">
              If money has left your account, or you shared an OTP / UPI PIN /
              installed AnyDesk or an APK:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href="tel:1930"
                className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-3 text-lg font-extrabold text-white hover:bg-[#991B1B]"
              >
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
                <span>Call 1930 (Cyber Crime)</span>
              </a>
              <a
                href="tel:112"
                className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-4 py-3 text-lg font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
                <span>Call 112 (Police Safety)</span>
              </a>
            </div>
          </div>

          {/* Reporting Router slot */}
          {reportingSlot}
        </div>
      </div>
    </div>
  );
}

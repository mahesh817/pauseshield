"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HeartHandshake,
  KeyRound,
  MessageCircle,
  Printer,
  RefreshCw,
  Send,
  UserPlus,
} from "lucide-react";

export const TRUSTED_CONTACT_STORAGE_KEY = "pauseshield_trusted_contact";

export interface TrustedContact {
  name: string;
  phone: string;
}

const SAFE_WORD_A = [
  "Mango",
  "Banyan",
  "Peacock",
  "Saffron",
  "Monsoon",
  "Jasmine",
  "Coconut",
  "Cardamom",
  "Tamarind",
  "Marigold",
];

const SAFE_WORD_B = [
  "Umbrella",
  "Lantern",
  "Bicycle",
  "Teapot",
  "Notebook",
  "River",
  "Kite",
  "Compass",
  "Pebble",
  "Clock",
];

function pickRandomSafePhrase(): string {
  const a = SAFE_WORD_A[Math.floor(Math.random() * SAFE_WORD_A.length)];
  const b = SAFE_WORD_B[Math.floor(Math.random() * SAFE_WORD_B.length)];
  return `${a} ${b}`;
}

export function normalizeIndianWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function buildFamilyAlertMessage(options: {
  contactName?: string;
  scamCategory?: string;
  alreadyLostSomething?: boolean;
}): string {
  const recipient = options.contactName?.trim() || "Family";
  const category = options.scamCategory?.trim() || "a suspicious caller";

  if (options.alreadyLostSomething) {
    return `Hi ${recipient}, I think I fell for a scam call and may have lost money or shared a code. Please call me right now. I'm calling 1930.`;
  }

  return `Hi ${recipient}, I just got a suspicious call/message claiming to be ${category}. PauseShield flagged it as a likely scam. Please call me right now to help me double-check. I have NOT sent any money or OTP.`;
}

interface FamilyShieldProps {
  scamCategory?: string;
  alreadyLostSomething?: boolean;
  compactMode?: boolean;
}

export default function FamilyShield({
  scamCategory = "a suspicious caller",
  alreadyLostSomething = false,
  compactMode = false,
}: FamilyShieldProps) {
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [safeWordOpen, setSafeWordOpen] = useState(false);
  const [suggestedPhrase, setSuggestedPhrase] = useState("Mango Umbrella");
  const [showContactForm, setShowContactForm] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(TRUSTED_CONTACT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<TrustedContact>;
          if (typeof parsed.name === "string") setContactName(parsed.name);
          if (typeof parsed.phone === "string") setContactPhone(parsed.phone);
        }
      } catch {
        // Ignore storage read errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data: TrustedContact = {
        name: contactName.trim().slice(0, 60),
        phone: contactPhone.trim().slice(0, 20),
      };
      window.localStorage.setItem(
        TRUSTED_CONTACT_STORAGE_KEY,
        JSON.stringify(data)
      );
      setSavedNotice("Saved privately on your phone only.");
      setShowContactForm(false);
      setTimeout(() => setSavedNotice(""), 3000);
    } catch {
      setSavedNotice("Could not save in browser storage.");
    }
  };

  const alertMessage = buildFamilyAlertMessage({
    contactName,
    scamCategory,
    alreadyLostSomething,
  });

  const waDigits = normalizeIndianWhatsAppPhone(contactPhone);
  const whatsappUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(alertMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(alertMessage)}`;

  const smsDigits = contactPhone.replace(/[^\d+]/g, "");
  const smsUrl = smsDigits
    ? `sms:${smsDigits}?body=${encodeURIComponent(alertMessage)}`
    : `sms:?body=${encodeURIComponent(alertMessage)}`;

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(alertMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handlePrintFridgeCard = () => {
    document.body.classList.add("printing-fridge-card");
    window.print();
    setTimeout(() => {
      document.body.classList.remove("printing-fridge-card");
    }, 500);
  };

  return (
    <section
      aria-label="Break the Isolation Family SOS"
      className="ps-card fridge-print-root rounded-2xl border-2 border-[#15803D] bg-[#F0FDF4] p-4 sm:p-5 space-y-4"
    >
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
              <HeartHandshake className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#14532D]">
                Break Isolation — Alert My Family in 1 Tap
              </h3>
              <p className="text-sm sm:text-base text-[#166534]">
                Scammers win when you stay alone on the line. Loop in{" "}
                <strong>{contactName.trim() || "a family member"}</strong> right
                now.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowContactForm((v) => !v)}
            className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-[#15803D] bg-white px-3.5 py-2 text-sm font-bold text-[#15803D] hover:bg-[#DCFCE7]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>
              {contactName ? "Edit Family Contact" : "Save 1 Trusted Contact"}
            </span>
          </button>
        </div>

        {savedNotice && (
          <p className="text-sm font-bold text-[#15803D]">{savedNotice}</p>
        )}

        {showContactForm && (
          <form
            onSubmit={handleSaveContact}
            className="rounded-xl border border-[#86EFAC] bg-white p-4 space-y-3"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[#15803D]">
              Saved privately on your phone only — never uploaded
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={`family-name-${compactMode ? "slot" : "card"}`}
                  className="block text-sm font-bold text-[#0F172A]"
                >
                  Trusted family contact name
                </label>
                <input
                  id={`family-name-${compactMode ? "slot" : "card"}`}
                  type="text"
                  maxLength={60}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="mt-1 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-base text-[#0F172A]"
                />
              </div>
              <div>
                <label
                  htmlFor={`family-phone-${compactMode ? "slot" : "card"}`}
                  className="block text-sm font-bold text-[#0F172A]"
                >
                  Phone number (10 digits or +91)
                </label>
                <input
                  id={`family-phone-${compactMode ? "slot" : "card"}`}
                  type="tel"
                  maxLength={20}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="mt-1 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-base text-[#0F172A]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[52px] rounded-xl bg-[#15803D] px-5 py-2.5 text-base font-bold text-white hover:bg-[#166534]"
            >
              Save Contact on This Device
            </button>
          </form>
        )}

        {/* Preview Message */}
        <div className="rounded-xl border border-[#BBF7D0] bg-white p-3.5 text-sm sm:text-base text-[#0F172A]">
          <p className="text-xs font-bold uppercase tracking-wide text-[#475569] mb-1">
            Ready-to-send SOS message:
          </p>
          <p className="font-medium">&ldquo;{alertMessage}&rdquo;</p>
        </div>

        {/* 3 52px Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-3 text-base font-bold text-white hover:bg-[#166534]"
          >
            <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Send via WhatsApp</span>
          </a>

          <a
            href={smsUrl}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#15803D] bg-white px-4 py-3 text-base font-bold text-[#15803D] hover:bg-[#DCFCE7]"
          >
            <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Send via SMS</span>
          </a>

          <button
            type="button"
            onClick={handleCopyMessage}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-4 py-3 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            {copied ? (
              <>
                <Check className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-5 w-5" aria-hidden="true" />
                <span>Copy Alert Message</span>
              </>
            )}
          </button>
        </div>

        {/* Collapsible Family Safe Word & Fridge Safety Card */}
        <div className="rounded-xl border border-[#86EFAC] bg-white">
          <button
            type="button"
            aria-expanded={safeWordOpen}
            onClick={() => setSafeWordOpen((v) => !v)}
            className="w-full min-h-[52px] flex items-center justify-between gap-2 px-4 py-3 text-left text-base font-bold text-[#0F172A]"
          >
            <span className="flex items-center gap-2">
              <KeyRound
                className="h-5 w-5 text-[#15803D] shrink-0"
                aria-hidden="true"
              />
              <span>AI Voice-Clone Defense: Family Safe Word</span>
            </span>
            {safeWordOpen ? (
              <ChevronUp className="h-5 w-5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
          </button>

          {safeWordOpen && (
            <div className="border-t border-[#E2E8F0] p-4 space-y-3.5 text-base text-[#0F172A]">
              <p>
                AI needs only a few seconds of audio from Instagram or YouTube to
                clone a loved one&apos;s voice. Agree a secret phrase IN PERSON
                with your family — remember: <strong>no safe word, no money</strong>.
              </p>

              <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#475569]">
                    Example un-guessable phrase (not saved anywhere):
                  </span>
                  <button
                    type="button"
                    onClick={() => setSuggestedPhrase(pickRandomSafePhrase())}
                    className="min-h-[48px] inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8] bg-white px-3 py-1.5 text-sm font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Suggest an Un-Guessable Safe Phrase</span>
                  </button>
                </div>
                <p className="text-xl font-extrabold text-[#1D4ED8]">
                  &ldquo;{suggestedPhrase}&rdquo;
                </p>
                <p className="text-sm text-[#B45309] font-medium">
                  Avoid birthdays, pet names, street names, or anything posted
                  online. Do NOT type your real safe word into any app.
                </p>
              </div>

              <button
                type="button"
                onClick={handlePrintFridgeCard}
                className="w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-5 py-2.5 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <Printer className="h-5 w-5" aria-hidden="true" />
                <span>Print / Save Fridge Safety Card</span>
              </button>
            </div>
          )}
        </div>

        <p className="text-xs sm:text-sm text-[#166534]">
          Privacy: Trusted contact details stay only in this browser&apos;s
          localStorage. Your family safe word is never stored or transmitted.
        </p>
      </div>

      {/* Clean 1-Page Printable Fridge Safety Card */}
      <div className="print-only ps-print-card rounded-xl bg-white p-6 text-black">
        <h2 className="text-2xl font-extrabold border-b-2 border-black pb-2">
          PauseShield — 5 Golden Rules (Keep Near Your Phone)
        </h2>
        <ol className="mt-4 space-y-2.5 text-base font-semibold list-decimal pl-6">
          <li>
            No &ldquo;digital arrest&rdquo; exists in Indian law. Police, CBI, ED
            and courts NEVER arrest or interrogate on video calls.
          </li>
          <li>
            Your UPI PIN is for SENDING money only — never for receiving,
            refunds, or KYC.
          </li>
          <li>
            Never install AnyDesk, TeamViewer, QuickSupport, RustDesk, AirDroid,
            or any APK sent over chat.
          </li>
          <li>
            Verify a panicked relative&apos;s voice with your offline Family
            Safe Word and a callback to their saved number.
          </li>
          <li>
            Dial <strong>1930</strong> (cybercrime.gov.in) in the Golden Hour if
            money left or an OTP/PIN/app was shared.
          </li>
        </ol>
        <div className="mt-6 border-t border-black pt-4 space-y-2 text-sm">
          <p>
            <strong>Trusted Family Contact:</strong>{" "}
            {contactName || "______________________"} (
            {contactPhone || "______________________"})
          </p>
          <p>
            <strong>Offline Safe Word (write with pen after printing):</strong>{" "}
            ________________________________________
          </p>
        </div>
      </div>
    </section>
  );
}

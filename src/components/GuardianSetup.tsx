"use client";

import React, { useState } from "react";
import { Check, Copy, Link2, MessageCircle, Smartphone } from "lucide-react";

interface GuardianConfigPayload {
  p?: string; // parent's first name
  n?: string; // trusted contact name
  t?: string; // trusted contact phone
  xl?: boolean; // start with XL Easy Read on
}

function encodeBase64Url(jsonText: string): string {
  const bytes = new TextEncoder().encode(jsonText);
  let binary = "";
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeGuardianConfigFromHash(
  hash: string
): GuardianConfigPayload | null {
  try {
    if (!hash || !hash.includes("cfg=")) return null;
    const match = hash.match(/cfg=([A-Za-z0-9_-]{1,600})/);
    if (!match) return null;
    const b64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const jsonStr = new TextDecoder().decode(bytes);
    if (jsonStr.length > 400) return null;
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    const clean: GuardianConfigPayload = {};
    if (typeof parsed.p === "string") clean.p = parsed.p.trim().slice(0, 40);
    if (typeof parsed.n === "string") clean.n = parsed.n.trim().slice(0, 60);
    if (typeof parsed.t === "string") {
      clean.t = parsed.t.replace(/[^\d+\-\s]/g, "").trim().slice(0, 20);
    }
    if (typeof parsed.xl === "boolean") clean.xl = parsed.xl;

    return clean;
  } catch {
    return null;
  }
}

export default function GuardianSetup() {
  const [parentName, setParentName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [xlEasyRead, setXlEasyRead] = useState(true);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: GuardianConfigPayload = {
      p: parentName.trim().slice(0, 40),
      n: contactName.trim().slice(0, 60),
      t: contactPhone.trim().slice(0, 20),
      xl: xlEasyRead,
    };
    const encoded = encodeBase64Url(JSON.stringify(payload));
    const origin =
      typeof window !== "undefined"
        ? `${window.location.origin}${window.location.pathname}`
        : "";
    setGeneratedLink(`${origin}#cfg=${encoded}`);
    setCopied(false);
  };

  const whatsappInvite = generatedLink
    ? `https://wa.me/?text=${encodeURIComponent(
        `I set up PauseShield for you. Tap the link once, then Add to Home Screen. If a call ever scares you, open it before you do anything: ${generatedLink}`
      )}`
    : "";

  const handleCopyLink = async () => {
    if (!generatedLink) return;
    try {
      await navigator.clipboard.writeText(generatedLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="Set Up PauseShield for a Parent"
      className="ps-card rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-sm space-y-5"
    >
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
          Set Up PauseShield for a Parent or Elder
        </h2>
        <p className="mt-1 text-base text-[#475569]">
          Create a one-tap setup link for their phone. Everything stays inside
          the link&apos;s <code className="font-mono text-sm">#cfg</code> hash
          fragment — nothing is ever sent to a server.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label
              htmlFor="guardian-parent-name"
              className="block text-base font-bold text-[#0F172A]"
            >
              Parent&apos;s first name
            </label>
            <input
              id="guardian-parent-name"
              type="text"
              maxLength={40}
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-base text-[#0F172A]"
            />
          </div>

          <div>
            <label
              htmlFor="guardian-contact-name"
              className="block text-base font-bold text-[#0F172A]"
            >
              Trusted family contact name
            </label>
            <input
              id="guardian-contact-name"
              type="text"
              maxLength={60}
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-base text-[#0F172A]"
            />
          </div>

          <div>
            <label
              htmlFor="guardian-contact-phone"
              className="block text-base font-bold text-[#0F172A]"
            >
              Trusted contact phone
            </label>
            <input
              id="guardian-contact-phone"
              type="tel"
              maxLength={20}
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-base text-[#0F172A]"
            />
          </div>
        </div>

        <label className="flex items-center gap-3 min-h-[52px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
          <input
            type="checkbox"
            checked={xlEasyRead}
            onChange={(e) => setXlEasyRead(e.target.checked)}
            className="h-5 w-5 accent-[#1D4ED8]"
          />
          <span className="text-base font-bold text-[#0F172A]">
            Start with XL Easy Read on (larger 21px+ text and stronger borders)
          </span>
        </label>

        <button
          type="submit"
          className="w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-base sm:text-lg font-extrabold text-white hover:bg-[#1E40AF]"
        >
          <Link2 className="h-5 w-5" aria-hidden="true" />
          <span>Create Setup Link for Parent</span>
        </button>
      </form>

      {generatedLink && (
        <div
          aria-live="polite"
          className="rounded-xl border-2 border-[#1D4ED8] bg-[#EFF6FF] p-4 space-y-3"
        >
          <p className="text-sm font-bold text-[#1E40AF]">
            Setup link ready! The safe word is NOT included — agree it in
            person.
          </p>

          <p className="rounded-lg bg-white border border-[#BFDBFE] p-3 text-xs sm:text-sm font-mono break-all text-[#0F172A]">
            {generatedLink}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <a
              href={whatsappInvite}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-base font-bold text-white hover:bg-[#166534]"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>Send Setup Link on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-5 py-3 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              {copied ? (
                <>
                  <Check className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-5 w-5" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Plain Add to Home Screen instructions */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
        <p className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
          <Smartphone className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
          <span>How to Add PauseShield to Their Home Screen</span>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm sm:text-base text-[#0F172A]">
          <div className="rounded-lg bg-white border border-[#E2E8F0] p-3">
            <p className="font-bold">Android (Chrome)</p>
            <p className="mt-1 text-[#475569]">
              Open the link in Chrome, tap the <strong>3 dots (⋮)</strong> at
              the top right, then tap <strong>Add to Home screen</strong>.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-[#E2E8F0] p-3">
            <p className="font-bold">iPhone (Safari)</p>
            <p className="mt-1 text-[#475569]">
              Open the link in Safari, tap the{" "}
              <strong>Share icon (square with arrow)</strong> at the bottom,
              then tap <strong>Add to Home Screen</strong>.
            </p>
          </div>
        </div>
      </div>

      <p className="text-sm text-[#475569]">
        Privacy: Configuration lives only in the URL hash fragment (#cfg) and is
        saved to your parent&apos;s phone browser when opened — nothing hits a
        database or server log.
      </p>
    </section>
  );
}

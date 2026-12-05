"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnalyzerInput } from "@/types/scam";
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  SpeechRecognitionInstance,
} from "@/utils/speechHelper";
import {
  ImagePlus,
  Mic,
  MicOff,
  SearchCheck,
  ShieldAlert,
  Trash2,
} from "lucide-react";

interface MultimodalAnalyzerProps {
  onAnalyze: (input: AnalyzerInput) => void;
  isLoading?: boolean;
}

const ALLOWED_FILE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_DIM = 1600;

/**
 * Client-side resize + EXIF strip by re-encoding on an offscreen HTML5 canvas.
 */
async function sanitizeAndResizeImage(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
          const ratio = Math.min(MAX_IMAGE_DIM / width, MAX_IMAGE_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not available"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Re-encoding via canvas strips all EXIF/GPS metadata automatically
        const outMime =
          file.type === "image/png" ? "image/png" : "image/jpeg";
        const dataUrl = canvas.toDataURL(
          outMime,
          outMime === "image/jpeg" ? 0.85 : undefined
        );
        const base64 = dataUrl.split(",")[1] ?? "";
        resolve({ base64, mimeType: outMime, previewUrl: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function MultimodalAnalyzer({
  onAnalyze,
  isLoading = false,
}: MultimodalAnalyzerProps) {
  const [text, setText] = useState("");
  const [callerId, setCallerId] = useState("");
  const [imageBase64, setImageBase64] = useState<string>("");
  const [imageMimeType, setImageMimeType] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [imageNotice, setImageNotice] = useState<string>("");

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => isSpeechRecognitionSupported(),
    () => false
  );
  const [isListening, setIsListening] = useState(false);
  const [micNote, setMicNote] = useState("");
  const recognizerRef = useRef<SpeechRecognitionInstance | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      recognizerRef.current?.abort();
    };
  }, []);

  const handleToggleMic = () => {
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      return;
    }

    const rec = createSpeechRecognizer({
      lang: "en-IN",
      continuous: true,
      interimResults: false,
    });
    if (!rec) {
      setMicNote("Voice typing is not supported in this browser. Please type or paste instead.");
      return;
    }

    recognizerRef.current = rec;
    setMicNote("");

    rec.onresult = (event) => {
      let chunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          chunk += event.results[i][0].transcript + " ";
        }
      }
      if (chunk.trim()) {
        setText((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()));
      }
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      if (ev?.error === "not-allowed") {
        setMicNote("Microphone permission was blocked. You can still paste or type what they said.");
      } else {
        setMicNote("Could not hear clearly. Try again or type the message below.");
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    try {
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setMicNote("Voice dictation could not start. Please type or paste the text.");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageNotice("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setImageNotice("Please choose a PNG, JPG, or WEBP screenshot.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setImageNotice("Screenshot must be 5 MB or smaller.");
      return;
    }

    try {
      const processed = await sanitizeAndResizeImage(file);
      setImageBase64(processed.base64);
      setImageMimeType(processed.mimeType);
      setPreviewUrl(processed.previewUrl);
    } catch {
      setImageNotice("Could not process that image. Please try another screenshot.");
    }
  };

  const clearImage = () => {
    setImageBase64("");
    setImageMimeType("");
    setPreviewUrl("");
    setImageNotice("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !imageBase64) return;
    onAnalyze({
      text: text.trim(),
      callerId: callerId.trim(),
      imageBase64: imageBase64 || undefined,
      imageMimeType: imageMimeType || undefined,
    });
  };

  const canSubmit = Boolean(text.trim() || imageBase64) && !isLoading;

  return (
    <form
      onSubmit={handleSubmit}
      className="ps-card rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-sm space-y-5"
    >
      {/* Message Textarea */}
      <div>
        <label
          htmlFor="analyzer-message-input"
          className="block text-lg font-bold text-[#0F172A]"
        >
          Paste the SMS, WhatsApp text, or type what the caller is saying
        </label>
        <p className="mt-1 text-sm text-[#475569]">
          English, Hinglish, Hindi, Kannada and other Indian languages work — the
          safety answer will always be in calm English.
        </p>
        <textarea
          id="analyzer-message-input"
          rows={5}
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-2 w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-base sm:text-lg text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
        />

        {/* Voice Dictation */}
        <div className="mt-2.5">
          {speechSupported ? (
            <button
              type="button"
              onClick={handleToggleMic}
              className={`min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-2.5 text-base font-bold transition-colors ${
                isListening
                  ? "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]"
                  : "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-5 w-5" aria-hidden="true" />
                  <span>Listening... Tap to Stop</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>Tap &amp; Speak What They Said</span>
                </>
              )}
            </button>
          ) : (
            <p className="text-sm text-[#475569] rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2">
              Voice typing is not supported on this browser — paste or type the
              message above instead.
            </p>
          )}
          {micNote && (
            <p className="mt-1.5 text-sm text-[#B45309] font-medium">
              {micNote}
            </p>
          )}
        </div>
      </div>

      {/* Screenshot Upload */}
      <div>
        <label
          htmlFor="analyzer-screenshot-input"
          className="block text-base sm:text-lg font-bold text-[#0F172A]"
        >
          Upload a screenshot of a fake warrant, CBI notice, WhatsApp threat or
          bank SMS
        </label>
        <p className="mt-0.5 text-sm text-[#475569]">
          Optional (PNG, JPG or WEBP, max 5 MB). Photo location/EXIF details are
          stripped on your device before sending.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label
            htmlFor="analyzer-screenshot-input"
            className="min-h-[52px] cursor-pointer inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-[#94A3B8] bg-[#F8FAFC] px-4 py-2.5 text-base font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]"
          >
            <ImagePlus className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
            <span>{previewUrl ? "Change Screenshot" : "Choose Screenshot"}</span>
          </label>
          <input
            ref={fileInputRef}
            id="analyzer-screenshot-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />

          {previewUrl && (
            <button
              type="button"
              onClick={clearImage}
              className="min-h-[52px] inline-flex items-center gap-1.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2 text-base font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>

        {imageNotice && (
          <p className="mt-2 text-sm font-medium text-[#B91C1C]">
            {imageNotice}
          </p>
        )}

        {previewUrl && (
          <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Uploaded screenshot preview"
              className="max-h-48 rounded-lg object-contain"
            />
          </div>
        )}
      </div>

      {/* Optional Caller ID */}
      <div>
        <label
          htmlFor="analyzer-caller-id"
          className="block text-base sm:text-lg font-bold text-[#0F172A]"
        >
          Caller&apos;s phone number or SMS Sender ID (optional, e.g. +91
          9876543210 or HDFCBK-S)
        </label>
        <input
          id="analyzer-caller-id"
          type="text"
          maxLength={80}
          value={callerId}
          onChange={(e) => setCallerId(e.target.value)}
          className="mt-2 min-h-[52px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-base sm:text-lg text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
        />
      </div>

      {/* Primary CTA */}
      <div className="space-y-2.5 pt-1">
        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3.5 text-lg font-extrabold text-white hover:bg-[#1E40AF] disabled:opacity-50"
        >
          <SearchCheck className="h-6 w-6" aria-hidden="true" />
          <span>
            {isLoading ? "Checking for Scam Hooks..." : "Analyze Now — Spot the Hook"}
          </span>
        </button>

        <p className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#475569]">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <span>
            Never type your real OTP, UPI PIN, bank password or full Aadhaar
            number here. PauseShield stores nothing.
          </span>
        </p>
      </div>
    </form>
  );
}

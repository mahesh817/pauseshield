"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ScamVerdict } from "@/types/scam";
import { analyzeLocally } from "@/data/indianScamRules";
import { mergeVerdicts } from "@/utils/mergeVerdicts";
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  SpeechRecognitionInstance,
  stopSpeaking,
} from "@/utils/speechHelper";
import { detectLiveHooks, LiveHookDefinition } from "@/utils/liveHookDetector";
import VerdictCard from "@/components/VerdictCard";
import FamilyShield from "@/components/FamilyShield";
import ReportingRouter from "@/components/ReportingRouter";
import {
  AlertTriangle,
  HeartHandshake,
  Mic,
  MicOff,
  PhoneOff,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";

interface LiveCoPilotProps {
  onSwitchToTriage: () => void;
  onSwitchToAnalyzer: () => void;
}

function renderHighlightedTranscript(
  text: string,
  hooks: LiveHookDefinition[]
): React.ReactNode {
  if (!text.trim() || hooks.length === 0) return text;

  const spans: Array<{ start: number; end: number }> = [];
  for (const h of hooks) {
    const regex = new RegExp(h.pattern.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (m[0].length === 0) break;
      const start = m.index;
      const end = start + m[0].length;
      if (!spans.some((s) => !(end <= s.start || start >= s.end))) {
        spans.push({ start, end });
      }
    }
  }

  if (spans.length === 0) return text;
  spans.sort((a, b) => a.start - b.start);

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  spans.forEach((span, idx) => {
    if (span.start > cursor) {
      nodes.push(
        <React.Fragment key={`t-${idx}`}>
          {text.slice(cursor, span.start)}
        </React.Fragment>
      );
    }
    nodes.push(
      <mark
        key={`h-${idx}`}
        className="rounded bg-[#FEE2E2] px-1 font-bold text-[#991B1B] underline decoration-[#B91C1C]"
      >
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  });
  if (cursor < text.length) {
    nodes.push(
      <React.Fragment key="t-end">{text.slice(cursor)}</React.Fragment>
    );
  }
  return nodes;
}

export default function LiveCoPilot({
  onSwitchToTriage,
  onSwitchToAnalyzer,
}: LiveCoPilotProps) {
  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => isSpeechRecognitionSupported(),
    () => false
  );
  const ttsSupported = useSyncExternalStore(
    () => () => {},
    () => isSpeechSynthesisSupported(),
    () => false
  );
  const [isListening, setIsListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [interruptDismissed, setInterruptDismissed] = useState(false);
  const [isSpeakingExit, setIsSpeakingExit] = useState(false);

  const [deepVerdict, setDeepVerdict] = useState<ScamVerdict | null>(null);
  const [isAnalyzingDeep, setIsAnalyzingDeep] = useState(false);
  const [showFamilyQuickAlert, setShowFamilyQuickAlert] = useState(false);

  const wantListeningRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const recognizerRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      recognizerRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const combinedTranscript = `${finalTranscript} ${interimTranscript}`.trim();

  const snapshot = useMemo(
    () => detectLiveHooks(combinedTranscript, 0),
    [combinedTranscript]
  );

  const interruptOpen = snapshot.shouldInterrupt && !interruptDismissed && !deepVerdict;

  useEffect(() => {
    if (interruptOpen && typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([250, 120, 250]);
      } catch {
        // Ignore vibration restriction
      }
    }
  }, [interruptOpen]);

  const startRecognitionSession = () => {
    const rec = createSpeechRecognizer({
      lang: "en-IN",
      continuous: true,
      interimResults: true,
    });
    if (!rec) {
      setStatusMessage(
        "Live listening is not supported on this browser. Use the 3-Step Panic Check or paste what they said."
      );
      wantListeningRef.current = false;
      setIsListening(false);
      return;
    }

    recognizerRef.current = rec;

    rec.onresult = (event) => {
      let addedFinal = "";
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          addedFinal += piece + " ";
        } else {
          interim += piece;
        }
      }
      if (addedFinal.trim()) {
        setFinalTranscript((prev) =>
          prev ? `${prev.trim()} ${addedFinal.trim()}` : addedFinal.trim()
        );
      }
      setInterimTranscript(interim);
    };

    rec.onerror = (ev) => {
      const errCode = ev?.error ?? "";
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        wantListeningRef.current = false;
        setIsListening(false);
        setStatusMessage(
          "Microphone access was blocked or locked by an active phone call. Use the 3-Step Panic Check or paste what they said instead."
        );
      } else if (errCode === "audio-capture") {
        wantListeningRef.current = false;
        setIsListening(false);
        setStatusMessage(
          "Your phone's microphone may be locked by the active call. Put the call on speaker on a second device, or use the 3-Step Panic Check."
        );
      }
    };

    rec.onend = () => {
      if (wantListeningRef.current && !isSpeakingRef.current) {
        try {
          startRecognitionSession();
        } catch {
          setIsListening(false);
          wantListeningRef.current = false;
        }
      } else if (!isSpeakingRef.current) {
        setIsListening(false);
      }
    };

    try {
      rec.start();
      setIsListening(true);
      setStatusMessage("Listening live on speaker (en-IN)...");
    } catch {
      wantListeningRef.current = false;
      setIsListening(false);
      setStatusMessage(
        "Listening could not start (your phone may lock the mic during a call). Try the 3-Step Panic Check or paste the text."
      );
    }
  };

  const handleStartListening = () => {
    setDeepVerdict(null);
    setInterruptDismissed(false);
    wantListeningRef.current = true;
    startRecognitionSession();
  };

  const handleStopListening = () => {
    wantListeningRef.current = false;
    setIsListening(false);
    recognizerRef.current?.stop();
    setStatusMessage("Listening paused.");
  };

  const handleReadExitScript = () => {
    if (isSpeakingExit) {
      stopSpeaking();
      isSpeakingRef.current = false;
      setIsSpeakingExit(false);
      if (wantListeningRef.current) {
        startRecognitionSession();
      }
      return;
    }

    // Pause recognition while speaking to avoid microphone audio feedback
    isSpeakingRef.current = true;
    recognizerRef.current?.stop();

    speakText(snapshot.safeExitScript, {
      onStart: () => setIsSpeakingExit(true),
      onEnd: () => {
        isSpeakingRef.current = false;
        setIsSpeakingExit(false);
        if (wantListeningRef.current) {
          startRecognitionSession();
        }
      },
      onError: () => {
        isSpeakingRef.current = false;
        setIsSpeakingExit(false);
      },
    });
  };

  const runDeepAnalysis = async () => {
    const textToCheck = combinedTranscript || "Caller pressured me on the phone.";
    handleStopListening();
    setInterruptDismissed(true);
    setIsAnalyzingDeep(true);

    const started = Date.now();
    const localVerdict = analyzeLocally({ text: textToCheck });
    localVerdict.responseTimeMs = Date.now() - started;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToCheck }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          fallback?: boolean;
          verdict?: ScamVerdict;
        };
        if (!data.fallback && data.verdict) {
          const merged = mergeVerdicts(data.verdict, localVerdict);
          merged.responseTimeMs = Date.now() - started;
          setDeepVerdict(merged);
          setIsAnalyzingDeep(false);
          return;
        }
      }
    } catch {
      // Offline fallback below
    }

    setDeepVerdict(localVerdict);
    setIsAnalyzingDeep(false);
  };

  const handleStopAndSummarize = () => {
    handleStopListening();
    setInterruptDismissed(true);
    const local = analyzeLocally({
      text: combinedTranscript || "Suspicious live call check.",
    });
    setDeepVerdict(local);
  };

  const meterTheme =
    snapshot.pressureLevel === "DANGER"
      ? {
          badge: "bg-[#B91C1C] text-white",
          bar: "bg-[#B91C1C]",
          border: "border-[#B91C1C]",
          bg: "bg-[#FEF2F2]",
        }
      : snapshot.pressureLevel === "WATCH"
        ? {
            badge: "bg-[#B45309] text-white",
            bar: "bg-[#B45309]",
            border: "border-[#B45309]",
            bg: "bg-[#FFFBEB]",
          }
        : {
            badge: "bg-[#15803D] text-white",
            bar: "bg-[#15803D]",
            border: "border-[#CBD5E1]",
            bg: "bg-[#F8FAFC]",
          };

  return (
    <div className="space-y-5">
      {/* Honest Intro Card */}
      <section className="ps-card rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Live Call Co-Pilot (Speakerphone Hook Detector)
          </h2>
          <p className="mt-1.5 text-base text-[#0F172A]">
            Best used on a second phone or laptop next to the call on speaker,
            or by a family member sitting with the person. Many phones lock the
            microphone during a call; if listening can&apos;t start, use the
            3-Step Panic Check or paste what they said.
          </p>
        </div>

        {/* Start / Stop Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          {speechSupported ? (
            !isListening ? (
              <button
                type="button"
                onClick={handleStartListening}
                className="flex-1 min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#1D4ED8] px-6 py-3.5 text-lg font-extrabold text-white hover:bg-[#1E40AF]"
              >
                <Mic className="h-6 w-6" aria-hidden="true" />
                <span>Start Listening</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopAndSummarize}
                className="flex-1 min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#B91C1C] px-6 py-3.5 text-lg font-extrabold text-white hover:bg-[#991B1B]"
              >
                <Square className="h-5 w-5" aria-hidden="true" />
                <span>Stop &amp; Summarize</span>
              </button>
            )
          ) : (
            <div className="w-full rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-4 space-y-3">
              <p className="text-base font-bold text-[#92400E]">
                Live speech recognition is not supported in this browser.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onSwitchToTriage}
                  className="min-h-[52px] rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-base font-bold text-white"
                >
                  Use 3-Step Panic Check
                </button>
                <button
                  type="button"
                  onClick={onSwitchToAnalyzer}
                  className="min-h-[52px] rounded-xl border-2 border-[#0F172A] bg-white px-4 py-2.5 text-base font-bold text-[#0F172A]"
                >
                  Paste What They Said
                </button>
              </div>
            </div>
          )}

          {isListening && (
            <button
              type="button"
              onClick={handleStopListening}
              className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-5 py-3 text-base font-bold text-[#0F172A]"
            >
              <MicOff className="h-5 w-5" aria-hidden="true" />
              <span>Pause Mic</span>
            </button>
          )}
        </div>

        {statusMessage && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]">
            <span className="flex items-center gap-2">
              {isListening && (
                <span className="h-3 w-3 rounded-full bg-[#B91C1C]" aria-hidden="true" />
              )}
              {statusMessage}
            </span>
            {!isListening && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onSwitchToTriage}
                  className="text-[#1D4ED8] underline font-bold"
                >
                  3-Step Check
                </button>
                <button
                  type="button"
                  onClick={onSwitchToAnalyzer}
                  className="text-[#1D4ED8] underline font-bold"
                >
                  Paste Text
                </button>
              </div>
            )}
          </div>
        )}

        {/* Fallback manual input for demo / testing without microphone */}
        <div>
          <label
            htmlFor="copilot-manual-transcript"
            className="block text-sm font-bold text-[#475569]"
          >
            Live transcript (also editable if you want to type or test phrases
            on the spot):
          </label>
          <textarea
            id="copilot-manual-transcript"
            rows={3}
            value={finalTranscript}
            onChange={(e) => setFinalTranscript(e.target.value)}
            className="mt-1.5 w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] p-3 text-base text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
          />
        </div>

        {/* Pressure Meter */}
        <div className={`rounded-xl border-2 ${meterTheme.border} ${meterTheme.bg} p-4`}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-base font-bold text-[#0F172A]">
              Live Pressure Meter
            </span>
            <span
              className={`rounded-full px-3 py-0.5 text-sm font-extrabold ${meterTheme.badge}`}
            >
              {snapshot.pressureLevel} ({snapshot.pressureScore}/100)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={snapshot.pressureScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Live pressure meter ${snapshot.pressureScore} out of 100`}
            className="h-4 w-full overflow-hidden rounded-full bg-white border border-[#CBD5E1]"
          >
            <div
              className={`h-full ${meterTheme.bar} transition-all`}
              style={{ width: `${snapshot.pressureScore}%` }}
            />
          </div>
        </div>

        {/* Highlighted Live Transcript Box */}
        {combinedTranscript && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#475569] mb-1.5">
              Heard So Far (Hook Words Highlighted)
            </p>
            <p className="text-base text-[#0F172A] leading-relaxed break-words">
              {renderHighlightedTranscript(
                combinedTranscript,
                snapshot.detectedHooks
              )}
            </p>
          </div>
        )}

        {/* Hooks Heard Chips */}
        <div>
          <p className="text-base font-bold text-[#0F172A]">
            Hooks Heard ({snapshot.detectedHooks.length} distinct{" "}
            {snapshot.detectedHooks.length === 1 ? "hook" : "hooks"})
          </p>
          {snapshot.detectedHooks.length === 0 ? (
            <p className="mt-1 text-sm text-[#475569]">
              No scam pressure hooks detected yet. Watching for secrecy, video
              custody, safe-account transfers, remote apps, or OTP/PIN demands.
            </p>
          ) : (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {snapshot.detectedHooks.map((hook) => (
                <div
                  key={hook.id}
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3"
                >
                  <span className="inline-block rounded-full bg-[#B91C1C] px-2.5 py-0.5 text-xs font-bold text-white">
                    {hook.label}
                  </span>
                  <p className="mt-1 text-sm text-[#0F172A]">
                    {hook.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Suggested Comebacks & Counter-Questions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5">
            <p className="text-sm font-extrabold uppercase tracking-wide text-[#1D4ED8]">
              Suggested Comebacks
            </p>
            <ul className="mt-2 space-y-1.5 text-sm sm:text-base text-[#0F172A]">
              {snapshot.comebacks.slice(0, 3).map((cb, idx) => (
                <li key={idx} className="font-medium">
                  &ldquo;{cb}&rdquo;
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <p className="text-sm font-extrabold uppercase tracking-wide text-[#0F172A]">
              Counter-Questions
            </p>
            <ul className="mt-2 space-y-1.5 text-sm sm:text-base text-[#0F172A]">
              {snapshot.counterQuestions.map((cq, idx) => (
                <li key={idx} className="font-medium">
                  &ldquo;{cq}&rdquo;
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Deep Check & Stop Summarize */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            disabled={!combinedTranscript || isAnalyzingDeep}
            onClick={runDeepAnalysis}
            className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-base font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span>
              {isAnalyzingDeep ? "Running Deep Check..." : "Deep Check with AI"}
            </span>
          </button>

          <button
            type="button"
            disabled={!combinedTranscript}
            onClick={handleStopAndSummarize}
            className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F172A] bg-white px-5 py-3 text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50"
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <span>Stop &amp; Summarize</span>
          </button>
        </div>

        <p className="text-sm text-[#475569] border-t border-[#E2E8F0] pt-3">
          Privacy: PauseShield does not record or store audio. Your
          browser&apos;s speech service converts speech to text. Text is only
          sent for AI analysis if you tap &lsquo;Deep Check&rsquo;.
        </p>
      </section>

      {showFamilyQuickAlert && (
        <FamilyShield
          scamCategory={
            snapshot.detectedHooks[0]?.label || "a high-pressure scam call"
          }
          compactMode
        />
      )}

      {/* Verdict Summary if Deep Check or Stop & Summarize triggered */}
      {deepVerdict && (
        <VerdictCard
          verdict={deepVerdict}
          onReset={() => setDeepVerdict(null)}
          familySlot={
            <FamilyShield
              scamCategory={deepVerdict.scamCategory}
              alreadyLostSomething={deepVerdict.alreadyLostSomething}
              compactMode
            />
          }
          reportingSlot={<ReportingRouter verdict={deepVerdict} />}
        />
      )}

      {/* Full-Screen Crimson DANGER Interrupt Overlay */}
      {interruptOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="copilot-danger-heading"
          className="fixed inset-0 z-50 flex flex-col justify-center overflow-y-auto bg-[#B91C1C] px-5 py-8 text-white"
        >
          <div className="mx-auto w-full max-w-lg space-y-5">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-10 w-10 shrink-0" aria-hidden="true" />
              <h2
                id="copilot-danger-heading"
                className="text-3xl sm:text-4xl font-extrabold tracking-tight"
              >
                STOP — HANG UP NOW
              </h2>
            </div>

            <p className="text-lg font-semibold text-[#FEE2E2]">
              PauseShield heard{" "}
              <strong>{snapshot.detectedHooks.length} scam pressure hooks</strong>{" "}
              ({snapshot.detectedHooks.map((h) => h.label).join(", ")}).
            </p>

            <div className="rounded-2xl bg-white p-5 text-[#0F172A] shadow-lg">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#B91C1C]">
                Say This Out Loud &amp; Hang Up
              </p>
              <p className="mt-2 text-xl sm:text-2xl font-extrabold leading-snug">
                &ldquo;{snapshot.safeExitScript}&rdquo;
              </p>
            </div>

            <div className="space-y-3">
              {ttsSupported && (
                <button
                  type="button"
                  onClick={handleReadExitScript}
                  className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white bg-[#991B1B] px-5 py-3 text-lg font-extrabold text-white hover:bg-[#7F1D1D]"
                >
                  {isSpeakingExit ? (
                    <>
                      <VolumeX className="h-6 w-6" aria-hidden="true" />
                      <span>Stop Reading Aloud</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-6 w-6" aria-hidden="true" />
                      <span>Read It Aloud</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  isSpeakingRef.current = false;
                  setIsSpeakingExit(false);
                  handleStopAndSummarize();
                }}
                className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-lg font-extrabold text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <PhoneOff className="h-6 w-6" aria-hidden="true" />
                <span>I&apos;ve hung up — what next?</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  isSpeakingRef.current = false;
                  setIsSpeakingExit(false);
                  setInterruptDismissed(true);
                  setShowFamilyQuickAlert(true);
                }}
                className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-lg font-extrabold text-white hover:bg-[#166534]"
              >
                <HeartHandshake className="h-6 w-6" aria-hidden="true" />
                <span>Alert My Family</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  isSpeakingRef.current = false;
                  setIsSpeakingExit(false);
                  setInterruptDismissed(true);
                }}
                className="w-full min-h-[52px] rounded-xl border border-white/50 px-5 py-3 text-base font-bold text-white hover:bg-white/10"
              >
                Dismiss &amp; Return to Co-Pilot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

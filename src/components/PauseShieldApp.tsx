"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AnalyzerInput,
  DemoScenario,
  ScamVerdict,
  TriageInput,
} from "@/types/scam";
import {
  analyzeLocally,
  RULES_LAST_VERIFIED,
} from "@/data/indianScamRules";
import { mergeVerdicts } from "@/utils/mergeVerdicts";
import DemoScenarioBar from "@/components/DemoScenarioBar";
import PanicTriageWizard from "@/components/PanicTriageWizard";
import MultimodalAnalyzer from "@/components/MultimodalAnalyzer";
import VerdictCard from "@/components/VerdictCard";
import TelecomChecker from "@/components/TelecomChecker";
import FamilyShield, {
  TRUSTED_CONTACT_STORAGE_KEY,
} from "@/components/FamilyShield";
import GuardianSetup, {
  decodeGuardianConfigFromHash,
} from "@/components/GuardianSetup";
import ReportingRouter from "@/components/ReportingRouter";
import LiveCoPilot from "@/components/LiveCoPilot";
import ScamSimulator from "@/components/ScamSimulator";
import EmergencySheet from "@/components/EmergencySheet";
import SelfTest from "@/components/SelfTest";
import {
  Eye,
  GraduationCap,
  Mic,
  PhoneCall,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

const XL_STORAGE_KEY = "pauseshield_xl_easy_read";

type TabId = "triage" | "analyzer" | "telecom" | "copilot" | "drill";

interface TabDefinition {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabDefinition[] = [
  {
    id: "triage",
    label: "I'm On a Call Now (3 quick taps, no typing)",
    icon: PhoneCall,
  },
  {
    id: "analyzer",
    label: "Check a Message, Voice Note or Screenshot (AI Analyzer)",
    icon: Search,
  },
  {
    id: "telecom",
    label: "Check a Number, SMS ID or Link",
    icon: Smartphone,
  },
  {
    id: "copilot",
    label: "Live Call Co-Pilot",
    icon: Mic,
  },
  {
    id: "drill",
    label: "Practice & Protect Family (60-Sec Scam Drill)",
    icon: GraduationCap,
  },
];

export default function PauseShieldApp() {
  const [activeTab, setActiveTab] = useState<TabId>("triage");
  const [xlEasyRead, setXlEasyRead] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [verdict, setVerdict] = useState<ScamVerdict | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | undefined>(
    undefined
  );
  const [parentGreetingName, setParentGreetingName] = useState<string>("");

  const familySectionRef = useRef<HTMLDivElement | null>(null);

  // Restore XL Easy Read preference & apply optional Guardian #cfg hash
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const savedXl = window.localStorage.getItem(XL_STORAGE_KEY);
        if (savedXl === "true") {
          setXlEasyRead(true);
          document.body.classList.add("xl-easy-read");
        }

        if (window.location.hash && window.location.hash.includes("cfg=")) {
          const cfg = decodeGuardianConfigFromHash(window.location.hash);
          if (cfg) {
            if (cfg.n || cfg.t) {
              window.localStorage.setItem(
                TRUSTED_CONTACT_STORAGE_KEY,
                JSON.stringify({ name: cfg.n ?? "", phone: cfg.t ?? "" })
              );
            }
            if (typeof cfg.xl === "boolean") {
              setXlEasyRead(cfg.xl);
              window.localStorage.setItem(XL_STORAGE_KEY, String(cfg.xl));
              document.body.classList.toggle("xl-easy-read", cfg.xl);
            }
            if (cfg.p) {
              setParentGreetingName(cfg.p);
            }
          }
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
        }
      } catch {
        // Ignore storage/history issues
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const toggleXlEasyRead = () => {
    setXlEasyRead((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(XL_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      document.body.classList.toggle("xl-easy-read", next);
      return next;
    });
  };

  const runHybridAnalysis = async (input: AnalyzerInput) => {
    setIsAnalyzing(true);
    const started = Date.now();
    const localVerdict = analyzeLocally(input);
    localVerdict.responseTimeMs = Date.now() - started;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: input.text,
          callerId: input.callerId,
          imageBase64: input.imageBase64,
          imageMimeType: input.imageMimeType,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          fallback?: boolean;
          verdict?: ScamVerdict;
        };
        if (!data.fallback && data.verdict) {
          const merged = mergeVerdicts(data.verdict, localVerdict);
          merged.responseTimeMs = Date.now() - started;
          setVerdict(merged);
          setIsAnalyzing(false);
          return;
        }
      }
    } catch {
      // Fall back instantaneously to local safety shield
    }

    setVerdict(localVerdict);
    setIsAnalyzing(false);
  };

  const handleTriageSubmit = (triage: TriageInput) => {
    setActiveScenarioId(undefined);
    const started = Date.now();
    const local = analyzeLocally({ triage });
    local.responseTimeMs = Date.now() - started;
    setVerdict(local);
  };

  const handleScenarioClick = (scenario: DemoScenario) => {
    setActiveTab("analyzer");
    setActiveScenarioId(scenario.id);
    void runHybridAnalysis({
      text: scenario.text,
      callerId: scenario.callerId,
    });
  };

  const scrollToFamily = () => {
    familySectionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Minimal Header */}
      <header className="no-print sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setVerdict(null);
              setActiveScenarioId(undefined);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center gap-2.5 rounded-xl px-1 py-1 text-[#0F172A] hover:text-[#1D4ED8]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-lg sm:text-xl font-extrabold leading-none">
                PauseShield
              </span>
              <span className="block text-xs font-semibold text-[#475569]">
                India Scam Hook-Breaker
              </span>
            </span>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={xlEasyRead}
              onClick={toggleXlEasyRead}
              className={`min-h-[52px] inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-sm sm:text-base font-bold transition-colors ${
                xlEasyRead
                  ? "border-[#0F172A] bg-[#0F172A] text-white"
                  : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
              }`}
            >
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>XL Easy Read</span>
            </button>

            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="min-h-[52px] inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-3.5 py-2 text-sm sm:text-base font-extrabold text-white hover:bg-[#991B1B]"
            >
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Emergency: 1930</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="top"
        className="mx-auto w-full max-w-4xl flex-1 px-3 py-5 sm:px-6 sm:py-8 space-y-6"
      >
        {/* Optional Guardian Greeting */}
        {parentGreetingName && (
          <div className="no-print rounded-xl border-2 border-[#15803D] bg-[#F0FDF4] p-3.5 text-base font-semibold text-[#14532D]">
            Welcome, {parentGreetingName}. PauseShield is ready with your
            trusted family contact saved on this phone.
          </div>
        )}

        {/* Hero (Above the Fold, Single-Task Focus) */}
        <section className="no-print space-y-4">
          <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-base font-bold text-[#14532D] flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]"
              aria-hidden="true"
            />
            <span>
              Take a deep breath. You are NOT in trouble. No real Indian police
              officer arrests anyone on a video call.
            </span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
              On a scary call or message right now?
            </h1>
            <p className="mt-2 text-lg text-[#475569]">
              Check it in 10 seconds before you pay, share an OTP, or stay on
              camera.
            </p>
          </div>

          {/* Extensible Pill Tabs (52px+ targets) */}
          <div
            role="tablist"
            aria-label="Choose how to check for scams"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1"
          >
            {TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setVerdict(null);
                    setActiveScenarioId(undefined);
                  }}
                  className={`min-h-[56px] flex items-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-left text-base font-bold transition-colors ${
                    idx === TABS.length - 1 && TABS.length % 2 === 1
                      ? "sm:col-span-2"
                      : ""
                  } ${
                    isSelected
                      ? "border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-sm"
                      : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#1D4ED8]"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* 6 One-Click Indian Scenarios */}
          <DemoScenarioBar
            onSelectScenario={handleScenarioClick}
            activeScenarioId={activeScenarioId}
          />
        </section>

        {/* Active Tab Flow OR VerdictCard */}
        <section className="no-print" aria-label="Active scam check workspace">
          {verdict ? (
            <VerdictCard
              verdict={verdict}
              onReset={() => {
                setVerdict(null);
                setActiveScenarioId(undefined);
              }}
              onCallFamily={scrollToFamily}
              familySlot={
                <FamilyShield
                  scamCategory={verdict.scamCategory}
                  alreadyLostSomething={verdict.alreadyLostSomething}
                  compactMode
                />
              }
              reportingSlot={<ReportingRouter verdict={verdict} />}
            />
          ) : activeTab === "triage" ? (
            <PanicTriageWizard
              onSubmitTriage={handleTriageSubmit}
              isLoading={isAnalyzing}
            />
          ) : activeTab === "analyzer" ? (
            <MultimodalAnalyzer
              onAnalyze={(input) => {
                setActiveScenarioId(undefined);
                void runHybridAnalysis(input);
              }}
              isLoading={isAnalyzing}
            />
          ) : activeTab === "telecom" ? (
            <TelecomChecker />
          ) : activeTab === "copilot" ? (
            <LiveCoPilot
              onSwitchToTriage={() => setActiveTab("triage")}
              onSwitchToAnalyzer={() => setActiveTab("analyzer")}
            />
          ) : (
            <ScamSimulator />
          )}
        </section>

        {/* Family SOS + Fridge Safety Card */}
        <div ref={familySectionRef}>
          <FamilyShield />
        </div>

        {/* Guardian Setup Link for Parents */}
        <div className="no-print">
          <GuardianSetup />
        </div>
      </main>

      {/* Footer with Self-Test & Privacy/Honesty Statements */}
      <footer className="no-print border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-4xl px-3 py-6 sm:px-6 space-y-3 text-sm sm:text-base text-[#475569]">
          <p className="font-semibold text-[#0F172A]">
            PauseShield is a civic-awareness and rapid-triage aid, not legal
            advice. Rules last verified: {RULES_LAST_VERIFIED}.
          </p>
          <p>
            No accounts, no database, no tracking. Your text is sent only to
            analyze it and is never stored. Voice dictation uses your
            browser&apos;s speech service.
          </p>
          <SelfTest />
        </div>
      </footer>

      {/* Emergency 1930 Sheet with Report It Right Router */}
      <EmergencySheet
        isOpen={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        reportingSlot={
          <ReportingRouter
            verdict={verdict}
            alreadyLostSomething={true}
            reportingRoute="HELPLINE_1930_URGENT"
          />
        }
      />
    </div>
  );
}

"use client";

import React from "react";
import { DEMO_SCENARIOS } from "@/data/demoScenarios";
import { DemoScenario } from "@/types/scam";
import { Sparkles } from "lucide-react";

interface DemoScenarioBarProps {
  onSelectScenario: (scenario: DemoScenario) => void;
  activeScenarioId?: string;
}

export default function DemoScenarioBar({
  onSelectScenario,
  activeScenarioId,
}: DemoScenarioBarProps) {
  return (
    <section
      aria-label="Realistic Indian scam demo examples"
      className="mt-4"
    >
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#475569]">
        <Sparkles className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
        <span>Try a realistic Indian example (1 click):</span>
      </p>
      <div className="flex gap-2.5 overflow-x-auto pb-2 -mx-1 px-1">
        {DEMO_SCENARIOS.map((scenario) => {
          const isSelected = activeScenarioId === scenario.id;
          const badgeDot =
            scenario.expectedLevel === "SCAM_HIGH_RISK"
              ? "bg-[#B91C1C]"
              : scenario.expectedLevel === "SUSPICIOUS_CAUTION"
                ? "bg-[#B45309]"
                : "bg-[#15803D]";

          return (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onSelectScenario(scenario)}
              className={`shrink-0 min-h-[52px] inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm sm:text-base font-semibold transition-colors ${
                isSelected
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#1D4ED8] hover:bg-[#F8FAFC]"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full shrink-0 ${badgeDot}`}
                aria-hidden="true"
              />
              <span>{scenario.pillLabel}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

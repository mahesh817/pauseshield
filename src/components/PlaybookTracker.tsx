"use client";

import React from "react";
import { PlaybookInfo } from "@/types/scam";
import { getPlaybookByCategory } from "@/data/playbooks";
import { ArrowRight, CheckCircle2, CircleDot } from "lucide-react";

interface PlaybookTrackerProps {
  playbook: PlaybookInfo;
  scamCategory: string;
}

export default function PlaybookTracker({
  playbook,
  scamCategory,
}: PlaybookTrackerProps) {
  const def = getPlaybookByCategory(playbook.name || scamCategory);
  const currentStage = Math.min(5, Math.max(1, playbook.currentStage));

  return (
    <section
      aria-label="Scammer playbook stage tracker"
      className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-[#0F172A]">
          Scammer Playbook Tracker
        </h3>
        <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-sm font-bold text-[#1D4ED8] border border-[#BFDBFE]">
          Stage {currentStage} of {playbook.totalStages || 5}
        </span>
      </div>

      <p className="mt-2 text-[#0F172A]">
        This looks like the{" "}
        <strong className="font-bold">{playbook.name || def.name}</strong> — you
        are at stage <strong>{currentStage} of 5</strong>.
      </p>

      <div className="mt-3 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-[#0F172A]">
        <p className="flex items-start gap-2 font-semibold">
          <ArrowRight
            className="mt-1 h-5 w-5 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <span>
            <span className="text-[#B45309] uppercase tracking-wide text-sm block">
              Their NEXT move will be:
            </span>
            {playbook.nextMove}
          </span>
        </p>
      </div>

      <ol
        className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5"
        aria-label="5 stages of this scam playbook"
      >
        {def.stages.map((stageLabel, index) => {
          const stepNum = index + 1;
          const isPast = stepNum < currentStage;
          const isCurrent = stepNum === currentStage;

          return (
            <li
              key={stepNum}
              className={`rounded-lg border p-3 text-sm ${
                isCurrent
                  ? "border-[#B91C1C] bg-[#FEF2F2] text-[#0F172A] font-bold"
                  : isPast
                    ? "border-[#CBD5E1] bg-[#F1F5F9] text-[#334155]"
                    : "border-[#E2E8F0] bg-white text-[#475569]"
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                {isPast ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#475569]"
                    aria-hidden="true"
                  />
                ) : isCurrent ? (
                  <CircleDot
                    className="h-4 w-4 shrink-0 text-[#B91C1C]"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#94A3B8] text-[11px] font-bold">
                    {stepNum}
                  </span>
                )}
                <span className="text-xs uppercase tracking-wide">
                  {isCurrent
                    ? `Now (Stage ${stepNum})`
                    : `Stage ${stepNum}`}
                </span>
              </div>
              <p className="leading-snug">{stageLabel}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

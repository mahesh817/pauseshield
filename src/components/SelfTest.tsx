"use client";

import React, { useState } from "react";
import { DEMO_SCENARIOS } from "@/data/demoScenarios";
import { analyzeLocally } from "@/data/indianScamRules";
import { VerdictLevel } from "@/types/scam";
import { CheckCircle2, FlaskConical, XCircle } from "lucide-react";

interface SelfTestResult {
  id: string;
  title: string;
  expectedLevel: VerdictLevel;
  expectedRange: [number, number];
  actualLevel: VerdictLevel;
  actualScore: number;
  passed: boolean;
}

export default function SelfTest() {
  const [results, setResults] = useState<SelfTestResult[] | null>(null);

  const runSelfTest = () => {
    const rows: SelfTestResult[] = DEMO_SCENARIOS.map((sc) => {
      const verdict = analyzeLocally({
        text: sc.text,
        callerId: sc.callerId,
      });
      const levelMatch = verdict.verdictLevel === sc.expectedLevel;
      const inRange =
        verdict.riskScore >= sc.expectedScoreRange[0] &&
        verdict.riskScore <= sc.expectedScoreRange[1];
      return {
        id: sc.id,
        title: sc.title,
        expectedLevel: sc.expectedLevel,
        expectedRange: sc.expectedScoreRange,
        actualLevel: verdict.verdictLevel,
        actualScore: verdict.riskScore,
        passed: levelMatch && inRange,
      };
    });
    setResults(rows);
  };

  const passCount = results ? results.filter((r) => r.passed).length : 0;

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={runSelfTest}
        className="min-h-[52px] inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm sm:text-base font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
      >
        <FlaskConical className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
        <span>Run Self-Test (6 Indian Scenarios)</span>
      </button>

      {results && (
        <div
          aria-live="polite"
          className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-4 overflow-x-auto"
        >
          <p className="mb-2 text-base font-bold text-[#0F172A]">
            Offline Safety Shield Self-Test: {passCount} / {results.length}{" "}
            Passed
          </p>
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-[#475569]">
                <th className="py-2 pr-3 font-bold">Scenario</th>
                <th className="py-2 pr-3 font-bold">Expected</th>
                <th className="py-2 pr-3 font-bold">Actual</th>
                <th className="py-2 font-bold">Result</th>
              </tr>
            </thead>
            <tbody>
              {results.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[#E2E8F0] last:border-b-0"
                >
                  <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">
                    {row.title}
                  </td>
                  <td className="py-2.5 pr-3 text-[#475569]">
                    {row.expectedLevel} ({row.expectedRange[0]}–
                    {row.expectedRange[1]})
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#0F172A]">
                    {row.actualLevel} ({row.actualScore})
                  </td>
                  <td className="py-2.5">
                    {row.passed ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-[#B91C1C]">
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        FAIL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { DetectedTactic } from "@/types/scam";

interface AnnotatedMessageProps {
  text: string;
  tactics: DetectedTactic[];
}

interface Segment {
  text: string;
  tactic?: string;
}

export default function AnnotatedMessage({
  text,
  tactics,
}: AnnotatedMessageProps) {
  if (!text.trim()) return null;

  const quotes = tactics
    .filter((t) => t.evidenceQuote && t.evidenceQuote.trim().length > 0)
    .map((t) => ({
      quote: t.evidenceQuote.trim(),
      tactic: t.tactic,
    }));

  if (quotes.length === 0) {
    return (
      <section
        aria-label="Submitted text"
        className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
      >
        <h3 className="text-lg font-bold text-[#0F172A]">
          What You Shared
        </h3>
        <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-[#F8FAFC] p-3.5 text-[#0F172A]">
          {text}
        </p>
      </section>
    );
  }

  // Locate non-overlapping ranges inside text
  const lower = text.toLowerCase();
  const spans: Array<{ start: number; end: number; tactic: string }> = [];

  for (const item of quotes) {
    const idx = lower.indexOf(item.quote.toLowerCase());
    if (idx === -1) continue;
    const end = idx + item.quote.length;
    const overlaps = spans.some(
      (s) => !(end <= s.start || idx >= s.end)
    );
    if (!overlaps) {
      spans.push({ start: idx, end, tactic: item.tactic });
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start) });
    }
    segments.push({
      text: text.slice(span.start, span.end),
      tactic: span.tactic,
    });
    cursor = span.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return (
    <section
      aria-label="Highlighted scam hooks in your message"
      className="ps-card rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
    >
      <h3 className="text-lg font-bold text-[#0F172A]">
        Exact Words That Triggered This Alert
      </h3>
      <p className="mt-1 text-sm text-[#475569]">
        Highlighted phrases show the pressure hooks found inside the message:
      </p>
      <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 leading-relaxed text-[#0F172A] break-words">
        {segments.map((seg, idx) =>
          seg.tactic ? (
            <mark
              key={idx}
              className="mx-0.5 inline rounded bg-[#FEE2E2] px-1.5 py-0.5 font-semibold text-[#991B1B] underline decoration-[#B91C1C] decoration-2 underline-offset-4"
            >
              {seg.text}
              <span className="ml-1 inline-block rounded bg-[#B91C1C] px-1.5 py-0.5 text-xs font-bold text-white align-middle">
                {seg.tactic}
              </span>
            </mark>
          ) : (
            <React.Fragment key={idx}>{seg.text}</React.Fragment>
          )
        )}
      </div>
    </section>
  );
}

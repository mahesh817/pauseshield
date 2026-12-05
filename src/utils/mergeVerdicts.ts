import { ScamVerdict, VerdictLevel } from "@/types/scam";

const LEVEL_RANK: Record<VerdictLevel, number> = {
  LIKELY_SAFE: 0,
  SUSPICIOUS_CAUTION: 1,
  SCAM_HIGH_RISK: 2,
};

function stricterLevel(a: VerdictLevel, b: VerdictLevel): VerdictLevel {
  return LEVEL_RANK[a] >= LEVEL_RANK[b] ? a : b;
}

/**
 * Safety Ratchet:
 * Combines Gemini's contextual verdict with PauseShield's deterministic Indian rules.
 * The AI may raise risk, but can NEVER downgrade a local hard-rule hit or weaken an
 * alreadyLostSomething state.
 */
export function mergeVerdicts(ai: ScamVerdict, local: ScamVerdict): ScamVerdict {
  const localHardHit = Boolean(local.hardRuleTriggered);
  const alreadyLost = Boolean(ai.alreadyLostSomething || local.alreadyLostSomething);

  const mergedLevel = localHardHit
    ? stricterLevel(ai.verdictLevel, local.verdictLevel)
    : stricterLevel(ai.verdictLevel, local.verdictLevel === "SCAM_HIGH_RISK" ? "SCAM_HIGH_RISK" : ai.verdictLevel);

  const mergedScore = localHardHit
    ? Math.max(ai.riskScore, local.riskScore)
    : local.verdictLevel === "SCAM_HIGH_RISK"
      ? Math.max(ai.riskScore, local.riskScore)
      : Math.max(ai.riskScore, Math.min(local.riskScore, ai.riskScore + 15));

  const aiDowngradedHardRule =
    localHardHit && LEVEL_RANK[ai.verdictLevel] < LEVEL_RANK[local.verdictLevel];

  // Combine unique tactics, preferring local hard-rule explanations when AI missed them
  const seenTactics = new Set<string>();
  const combinedTactics = [...ai.detectedTactics, ...local.detectedTactics].filter((item) => {
    const key = item.tactic.toLowerCase();
    if (seenTactics.has(key)) return false;
    seenTactics.add(key);
    return true;
  });

  const headline = aiDowngradedHardRule
    ? local.headline
    : mergedLevel === "SCAM_HIGH_RISK" && ai.verdictLevel !== "SCAM_HIGH_RISK"
      ? "STOP — THIS IS A SCAM"
      : ai.headline;

  const reportingRoute = alreadyLost
    ? "HELPLINE_1930_URGENT"
    : mergedLevel === "LIKELY_SAFE"
      ? "VERIFY_INDEPENDENTLY"
      : ai.reportingRoute === "HELPLINE_1930_URGENT"
        ? "HELPLINE_1930_URGENT"
        : "CHAKSHU_PRE_LOSS";

  return {
    ...ai,
    riskScore: Math.min(100, Math.max(0, Math.round(mergedScore))),
    verdictLevel: mergedLevel,
    confidence: localHardHit ? "HIGH" : ai.confidence,
    headline,
    scamCategory: aiDowngradedHardRule ? local.scamCategory : ai.scamCategory,
    alreadyLostSomething: alreadyLost,
    detectedTactics: combinedTactics.slice(0, 6),
    playbook: aiDowngradedHardRule ? local.playbook : ai.playbook,
    legalRealityCheck: aiDowngradedHardRule
      ? local.legalRealityCheck
      : ai.legalRealityCheck,
    safeExitScript: aiDowngradedHardRule ? local.safeExitScript : ai.safeExitScript,
    counterQuestions:
      ai.counterQuestions.length >= 2 ? ai.counterQuestions : local.counterQuestions,
    immediateSteps:
      alreadyLost && !ai.alreadyLostSomething
        ? local.immediateSteps
        : ai.immediateSteps.length === 3
          ? ai.immediateSteps
          : local.immediateSteps,
    reportingRoute,
    engineUsed: "gemini",
    firedRules: local.firedRules ?? [],
    hardRuleTriggered: localHardHit,
    sourceText: local.sourceText ?? ai.sourceText,
    callerId: local.callerId ?? ai.callerId,
  };
}

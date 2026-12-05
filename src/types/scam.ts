export type VerdictLevel =
  | "SCAM_HIGH_RISK"
  | "SUSPICIOUS_CAUTION"
  | "LIKELY_SAFE";

export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";

export type ReportingRoute =
  | "CHAKSHU_PRE_LOSS"
  | "HELPLINE_1930_URGENT"
  | "VERIFY_INDEPENDENTLY";

export interface DetectedTactic {
  tactic: string;
  explanation: string;
  evidenceQuote: string;
}

export interface PlaybookInfo {
  name: string;
  currentStage: number;
  totalStages: number;
  nextMove: string;
}

export interface LegalRealityCheck {
  whatScammerClaims: string;
  whatRealIndianLawDoes: string;
}

export interface ScamVerdict {
  riskScore: number;
  verdictLevel: VerdictLevel;
  confidence: ConfidenceLevel;
  headline: string;
  scamCategory: string;
  alreadyLostSomething: boolean;
  detectedTactics: DetectedTactic[];
  playbook: PlaybookInfo;
  legalRealityCheck: LegalRealityCheck;
  safeExitScript: string;
  counterQuestions: string[];
  immediateSteps: string[];
  reportingRoute: ReportingRoute;
  // Client-enriched metadata for transparency ("Under the hood")
  engineUsed?: "gemini" | "local";
  modelUsed?: string;
  responseTimeMs?: number;
  firedRules?: string[];
  hardRuleTriggered?: boolean;
  sourceText?: string;
  callerId?: string;
}

export type ClaimedCaller =
  | "police_cbi_ed"
  | "courier_trai"
  | "bank_upi_utility"
  | "family_friend"
  | "job_investment";

export type PressureAction =
  | "stay_on_video"
  | "keep_secret"
  | "transfer_to_verify"
  | "install_remote_app"
  | "share_otp_pin"
  | "urgent_cash_unknown_num"
  | "none_just_update";

export type AlreadyDoneAction =
  | "sent_money"
  | "shared_otp_pin"
  | "installed_app"
  | "still_on_video"
  | "nothing_yet";

export interface TriageInput {
  claimedCaller: ClaimedCaller;
  pressureActions: PressureAction[];
  alreadyDone: AlreadyDoneAction[];
}

export interface AnalyzerInput {
  text?: string;
  callerId?: string;
  imageBase64?: string;
  imageMimeType?: string;
  triage?: TriageInput;
}

export interface DemoScenario {
  id: string;
  pillLabel: string;
  title: string;
  text: string;
  callerId: string;
  expectedLevel: VerdictLevel;
  expectedScoreRange: [number, number];
}

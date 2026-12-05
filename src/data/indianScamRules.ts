import {
  AnalyzerInput,
  DetectedTactic,
  ScamVerdict,
  TriageInput,
  VerdictLevel,
} from "@/types/scam";
import { getPlaybookByCategory } from "@/data/playbooks";
import { analyzeUrl, extractUrlsFromText } from "@/utils/linkGuard";

export const RULES_LAST_VERIFIED = "December 2026";

export const VERIFIED_INDIAN_FACTS = [
  "There is NO 'digital arrest' in Indian law. Police, CBI, ED, Customs, TRAI, RBI and judges never arrest or interrogate anyone on WhatsApp, Skype or video calls, never send arrest warrants as chat PDFs, and never ask you to move money to a 'safe' or 'RBI verification' account.",
  "TRAI reserves the 1600 number series for service/transactional calls by banks and RBI/SEBI/IRDAI/PFRDA-regulated entities and government bodies, and 1601 for utilities, couriers and consumer services (onboarding in progress). 140 is promotional. An ordinary 10-digit mobile number claiming to be a bank is a major red flag, and caller ID can be spoofed so never share OTPs or PINs.",
  "Your UPI PIN is ONLY for sending money — never for receiving money, refunds, or cashback. Scanning a QR code or approving a collect request to 'receive' money actually pays money out.",
  "No bank, employer, courier, or government office asks you to install AnyDesk, TeamViewer, QuickSupport, AirDroid, RustDesk, or any APK file sent over chat.",
  "AI can clone a relative's voice from a few seconds of social media audio. Always hang up and call back on their saved number or ask your offline family safe word.",
  "Suspected scam attempts with no financial loss should be reported to DoT Chakshu on Sanchar Saathi within 30 days. Any financial loss or shared OTP/PIN/remote access should be reported immediately to 1930 and cybercrime.gov.in.",
] as const;

export const HARD_RULE_IDS = [
  "HARD_DIGITAL_ARREST",
  "HARD_UPI_PIN_TO_RECEIVE",
  "HARD_REMOTE_ACCESS_APP",
  "HARD_FORCED_SECRECY",
  "HARD_SAFE_ACCOUNT_TRANSFER",
] as const;

interface RuleMatch {
  id: string;
  weight: number;
  hardRule: boolean;
  tactic: string;
  explanation: string;
  evidenceQuote: string;
  categoryHint?:
    | "digital_arrest"
    | "bank_kyc_remote"
    | "cloned_voice"
    | "task_investment"
    | "suspicious_general";
}

function findExactMatch(originalText: string, regex: RegExp): string {
  const m = originalText.match(regex);
  return m ? m[0].trim() : "";
}

function inspectCallerId(callerIdRaw: string): {
  weight: number;
  ruleId: string;
  tactic?: DetectedTactic;
  isOfficialHeader: boolean;
} {
  const cleaned = callerIdRaw.trim();
  if (!cleaned) {
    return { weight: 0, ruleId: "", isOfficialHeader: false };
  }

  // Check SMS header like HDFCBK-S, SBIINB-T, GOVIND-G
  const smsHeaderMatch = cleaned.match(/^(?:[A-Z]{2}-)?([A-Z0-9]{5,6})-([GSTP])$/i);
  if (smsHeaderMatch) {
    const suffix = smsHeaderMatch[2].toUpperCase();
    const labelMap: Record<string, string> = {
      G: "Government (-G)",
      S: "Service (-S)",
      T: "Transactional (-T)",
      P: "Promotional (-P)",
    };
    return {
      weight: suffix === "P" ? 10 : 0,
      ruleId: `CALLER_SMS_HEADER_${suffix}`,
      tactic:
        suffix === "P"
          ? {
              tactic: "Promotional SMS Header",
              explanation: `Sender ID ${cleaned.toUpperCase()} has a ${labelMap[suffix]} suffix used for marketing.`,
              evidenceQuote: "",
            }
          : undefined,
      isOfficialHeader: suffix === "S" || suffix === "T" || suffix === "G",
    };
  }

  const digits = cleaned.replace(/[\s\-()]/g, "");
  if (/^(\+?91)?1600\d*$/.test(digits)) {
    return { weight: 0, ruleId: "CALLER_TRAI_1600", isOfficialHeader: true };
  }
  if (/^(\+?91)?1601\d*$/.test(digits)) {
    return { weight: 0, ruleId: "CALLER_TRAI_1601", isOfficialHeader: true };
  }
  if (/^(\+?91)?140\d*$/.test(digits)) {
    return {
      weight: 18,
      ruleId: "CALLER_TRAI_140_PROMO",
      tactic: {
        tactic: "Telemarketing 140 Number",
        explanation:
          "140 numbers are only for promotional calls — real banks and police never threaten or block accounts from 140.",
        evidenceQuote: "",
      },
      isOfficialHeader: false,
    };
  }

  // Ordinary 10-digit Indian mobile number
  if (/^(?:\+?91|0)?[6-9]\d{9}$/.test(digits)) {
    return {
      weight: 22,
      ruleId: "CALLER_ORDINARY_MOBILE",
      tactic: {
        tactic: "Personal 10-Digit Mobile Number",
        explanation:
          "Indian banks moved official service calls to the 1600 series, and police never interrogate from personal mobile numbers.",
        evidenceQuote: "",
      },
      isOfficialHeader: false,
    };
  }

  // Foreign / non-+91 number
  if (/^\+(?!91)\d{7,15}$/.test(digits)) {
    return {
      weight: 40,
      ruleId: "CALLER_FOREIGN_PREFIX",
      tactic: {
        tactic: "Foreign Country Code",
        explanation:
          "A non-+91 international number claiming to be Indian police, CBI, Customs, or a local bank is a strong scam indicator.",
        evidenceQuote: "",
      },
      isOfficialHeader: false,
    };
  }

  return { weight: 0, ruleId: "", isOfficialHeader: false };
}

function analyzeTriage(triage: TriageInput): ScamVerdict {
  const firedRules: string[] = [];
  const detectedTactics: DetectedTactic[] = [];
  let riskScore = 10;
  let hardRuleTriggered = false;

  const alreadyLostSomething =
    triage.alreadyDone.includes("sent_money") ||
    triage.alreadyDone.includes("shared_otp_pin") ||
    triage.alreadyDone.includes("installed_app");

  const stillOnVideo = triage.alreadyDone.includes("still_on_video");

  const callerCategoryMap: Record<
    TriageInput["claimedCaller"],
    {
      category: string;
      baseScore: number;
      claimText: string;
      lawText: string;
      safeExit: string;
      counterQuestions: string[];
    }
  > = {
    police_cbi_ed: {
      category: "Digital Arrest / Fake Police, CBI or Customs",
      baseScore: 45,
      claimText:
        "Caller claims you are under investigation or 'digital arrest' by Police, CBI, ED, Customs, or a judge and must comply immediately.",
      lawText:
        "Indian law has NO 'digital arrest'. Police, CBI, ED, Customs and courts never arrest, interrogate, or demand money on video or phone calls.",
      safeExit:
        "I am hanging up now. If there is any official notice, send it by post or through my local police station.",
      counterQuestions: [
        "Which exact police station and landline number can I call back from the official directory?",
        "What is the written FIR number and court magistrate name on an official physical summons?",
        "Why are you asking me not to speak to my family or a lawyer?",
      ],
    },
    courier_trai: {
      category: "Courier / TRAI / Customs Handoff Scam",
      baseScore: 35,
      claimText:
        "Caller claims an illegal parcel, SIM card, or Aadhaar misuse was traced to you and connects you to 'cyber officials'.",
      lawText:
        "TRAI never disconnects numbers via personal calls or transfers calls to police. Couriers never hand callers directly to CBI or Customs on WhatsApp.",
      safeExit:
        "I am disconnecting this call and will check directly with the courier company or Sanchar Saathi myself.",
      counterQuestions: [
        "What is the exact tracking number I can verify independently on the courier's official website?",
        "Why is a courier or TRAI call asking me to speak to police on a video call?",
      ],
    },
    bank_upi_utility: {
      category: "Bank KYC / UPI Refund / Remote-Access Scam",
      baseScore: 28,
      claimText:
        "Caller claims your bank KYC, card, UPI, or electricity connection will be blocked unless you act immediately.",
      lawText:
        "RBI and banks never ask you to install remote-access apps, share OTP/PIN, or enter a UPI PIN to receive money or complete KYC on a call.",
      safeExit:
        "I do not complete KYC or banking steps over incoming calls. I will visit my branch or call the number on my bank card.",
      counterQuestions: [
        "Why are you calling from this number instead of an official 1600 banking number?",
        "Why do you need an app installed or a UPI PIN entered just to verify or refund?",
      ],
    },
    family_friend: {
      category: "AI Voice-Cloned Relative Emergency Scam",
      baseScore: 30,
      claimText:
        "Caller sounds like a panicked family member or friend from a new number asking for urgent money or secrecy.",
      lawText:
        "AI can clone a voice from seconds of social media audio. Real emergencies allow you to call back on their saved number and verify with family.",
      safeExit:
        "I am hanging up and calling my family member directly on their saved phone number right now.",
      counterQuestions: [
        "What is our offline family safe word?",
        "Can you tell me a private memory only the two of us know, before I call your saved number?",
      ],
    },
    job_investment: {
      category: "Fake Job / Task / Investment Group Scam",
      baseScore: 32,
      claimText:
        "Caller or recruiter promises easy daily earnings, part-time tasks, or high stock returns after paying a fee or deposit.",
      lawText:
        "Genuine employers never ask candidates to pay deposits to 'unlock' salary or commission, and SEBI-registered advisors do not guarantee fixed daily profits on chat groups.",
      safeExit:
        "I will not pay any deposit or join any chat group for a job or investment. Goodbye.",
      counterQuestions: [
        "What is your registered company CIN or SEBI registration number I can verify on official portals?",
        "Why must I pay money first before receiving salary or earnings?",
      ],
    },
  };

  const info = callerCategoryMap[triage.claimedCaller];
  riskScore = info.baseScore;
  firedRules.push(`TRIAGE_CALLER_${triage.claimedCaller.toUpperCase()}`);

  const pressures = triage.pressureActions;
  const onlyNoThreat =
    pressures.length === 0 ||
    (pressures.length === 1 && pressures[0] === "none_just_update");

  if (pressures.includes("stay_on_video")) {
    riskScore += 35;
    hardRuleTriggered = true;
    firedRules.push("HARD_DIGITAL_ARREST");
    detectedTactics.push({
      tactic: "Digital Arrest / Forced Video Custody",
      explanation:
        "Ordering you to stay on camera and not hang up is the core signature of a fake 'digital arrest' scam.",
      evidenceQuote: "",
    });
  }
  if (pressures.includes("keep_secret")) {
    riskScore += 30;
    hardRuleTriggered = true;
    firedRules.push("HARD_FORCED_SECRECY");
    detectedTactics.push({
      tactic: "Forced Secrecy & Isolation",
      explanation:
        "Real police, banks, and relatives never forbid you from talking to your family.",
      evidenceQuote: "",
    });
  }
  if (pressures.includes("transfer_to_verify")) {
    riskScore += 40;
    hardRuleTriggered = true;
    firedRules.push("HARD_SAFE_ACCOUNT_TRANSFER");
    detectedTactics.push({
      tactic: "Fake 'Safe / Verification Account' Transfer",
      explanation:
        "There is no RBI or police 'verification account'. Any money transferred goes straight to scammers.",
      evidenceQuote: "",
    });
  }
  if (pressures.includes("install_remote_app")) {
    riskScore += 40;
    hardRuleTriggered = true;
    firedRules.push("HARD_REMOTE_ACCESS_APP");
    detectedTactics.push({
      tactic: "Remote-Access App / APK Trap",
      explanation:
        "Apps like AnyDesk, TeamViewer, QuickSupport, or APK files let scammers see your screen and drain accounts.",
      evidenceQuote: "",
    });
  }
  if (pressures.includes("share_otp_pin")) {
    riskScore += 38;
    hardRuleTriggered = true;
    firedRules.push("HARD_UPI_PIN_TO_RECEIVE");
    detectedTactics.push({
      tactic: "OTP / UPI PIN / Credential Harvest",
      explanation:
        "Your UPI PIN is only for paying money out — never for receiving refunds, KYC, or verification.",
      evidenceQuote: "",
    });
  }
  if (pressures.includes("urgent_cash_unknown_num")) {
    riskScore += 32;
    firedRules.push("TRIAGE_URGENT_CASH_UNKNOWN_NUMBER");
    detectedTactics.push({
      tactic: "Manufactured Urgency from Unknown Number",
      explanation:
        "Demanding instant UPI/cash from a new or unknown number without letting you verify is a classic panic trap.",
      evidenceQuote: "",
    });
  }

  if (stillOnVideo) {
    riskScore += 15;
    firedRules.push("TRIAGE_STILL_ON_VIDEO");
  }
  if (alreadyLostSomething) {
    riskScore = Math.max(riskScore, 88);
    firedRules.push("TRIAGE_ALREADY_ACTED");
  }

  if (onlyNoThreat && !alreadyLostSomething && !stillOnVideo) {
    const safeScore = triage.claimedCaller === "police_cbi_ed" ? 45 : 18;
    const isSuspicious = safeScore >= 40;
    const pb = getPlaybookByCategory(info.category);
    return {
      riskScore: safeScore,
      verdictLevel: isSuspicious ? "SUSPICIOUS_CAUTION" : "LIKELY_SAFE",
      confidence: "MEDIUM",
      headline: isSuspicious
        ? "Verify Directly — Do Not Trust Caller"
        : "No Scam Signs Found",
      scamCategory: isSuspicious
        ? info.category
        : "Unverified Official-Looking Update",
      alreadyLostSomething: false,
      detectedTactics: isSuspicious
        ? [
            {
              tactic: "Unverified Authority Claim",
              explanation:
                "Even without threats, police or courts do not resolve cases over unscheduled personal calls.",
              evidenceQuote: "",
            },
          ]
        : [],
      playbook: {
        name: pb.name,
        currentStage: 1,
        totalStages: 5,
        nextMove:
          "If this is a scam, they will soon escalate with urgency, a link, or a request for an OTP, fee, or app install.",
      },
      legalRealityCheck: {
        whatScammerClaims: info.claimText,
        whatRealIndianLawDoes: info.lawText,
      },
      safeExitScript: info.safeExit,
      counterQuestions: info.counterQuestions,
      immediateSteps: [
        "Open the official bank, courier, or government app or website yourself — do not use links or numbers given on the call.",
        "Never share any OTP, UPI PIN, or Aadhaar/card details even if the update looks genuine.",
        "If anything later feels rushed or threatening, hang up and check with a trusted family member.",
      ],
      reportingRoute: "VERIFY_INDEPENDENTLY",
      engineUsed: "local",
      firedRules,
      hardRuleTriggered: false,
    };
  }

  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));
  const verdictLevel: VerdictLevel =
    hardRuleTriggered || riskScore >= 72
      ? "SCAM_HIGH_RISK"
      : riskScore >= 40
        ? "SUSPICIOUS_CAUTION"
        : "LIKELY_SAFE";

  const pb = getPlaybookByCategory(info.category);
  const currentStage = pressures.includes("transfer_to_verify")
    ? 5
    : pressures.includes("install_remote_app") || pressures.includes("share_otp_pin")
      ? 4
      : pressures.includes("keep_secret") || pressures.includes("stay_on_video")
        ? 3
        : 2;

  const nextMoveMap: Record<number, string> = {
    2: "They will try to isolate you from family and stop you from hanging up or verifying.",
    3: "They will show fake documents or push you to install an app or share banking details.",
    4: "They will pressure you to transfer money or approve a UPI PIN / QR request immediately.",
    5: "They will demand even more transfers for 'clearance fees' and vanish once money moves.",
  };

  return {
    riskScore,
    verdictLevel,
    confidence: hardRuleTriggered || detectedTactics.length >= 2 ? "HIGH" : "MEDIUM",
    headline:
      verdictLevel === "SCAM_HIGH_RISK"
        ? "STOP — THIS IS A SCAM"
        : "BE CAREFUL — LIKELY SCAM TRAP",
    scamCategory: info.category,
    alreadyLostSomething,
    detectedTactics,
    playbook: {
      name: pb.name,
      currentStage,
      totalStages: 5,
      nextMove: nextMoveMap[currentStage] ?? pb.stages[4],
    },
    legalRealityCheck: {
      whatScammerClaims: info.claimText,
      whatRealIndianLawDoes: info.lawText,
    },
    safeExitScript: info.safeExit,
    counterQuestions: info.counterQuestions,
    immediateSteps: alreadyLostSomething
      ? [
          "Hang up or disconnect the call/video immediately and turn on Airplane Mode if an app was installed.",
          "Dial 1930 right now (National Cyber Crime Helpline) and file at cybercrime.gov.in.",
          "Call your bank using the number on the back of your card to block your UPI/cards and alert a family member.",
        ]
      : [
          "Hang up immediately — hanging up is NOT a crime, and you do not owe callers politeness.",
          "Do NOT send money, scan a QR code, enter your UPI PIN, or install any app.",
          "Call a trusted family member right now, and report the attempt on Chakshu (sancharsaathi.gov.in/sfc/).",
        ],
    reportingRoute: alreadyLostSomething
      ? "HELPLINE_1930_URGENT"
      : "CHAKSHU_PRE_LOSS",
    engineUsed: "local",
    firedRules,
    hardRuleTriggered,
  };
}

export function analyzeLocally(input: AnalyzerInput): ScamVerdict {
  if (input.triage) {
    return analyzeTriage(input.triage);
  }

  const rawText = (input.text ?? "").trim();
  const callerId = (input.callerId ?? "").trim();
  const matches: RuleMatch[] = [];

  // 1. Digital Arrest & Video Custody (Hard rule)
  const digitalArrestMatch = findExactMatch(
    rawText,
    /(?:digital\s*arrest|under\s*arrest|keep\s*(?:your\s*)?camera\s*on|stay\s*on\s*(?:the\s*)?(?:video|call|skype|whatsapp)|don['’]?t\s*(?:hang\s*up|cut\s*the\s*call|disconnect)|video\s*call\s*mat\s*kaatna|call\s*mat\s*kaatna|camera\s*(?:on|chalu)\s*rakho|whatsapp\s*video\s*call)/i
  );
  if (digitalArrestMatch) {
    matches.push({
      id: "HARD_DIGITAL_ARREST",
      weight: 48,
      hardRule: true,
      tactic: "Digital Arrest / Forced Video Custody",
      explanation:
        "Indian law has NO 'digital arrest'. Real police and courts never detain or interrogate anyone on WhatsApp or video calls.",
      evidenceQuote: digitalArrestMatch,
      categoryHint: "digital_arrest",
    });
  }

  // 2. Forced Secrecy / Isolation (Hard rule)
  const secrecyMatch = findExactMatch(
    rawText,
    /(?:forbid(?:ding)?\s*family|not\s*tell\s*(?:your\s*)?(?:family|anyone|mummy|papa|wife|husband|bank)|don['’]?t\s*tell\s*(?:anyone|family|mummy|papa)|keep\s*it\s*secret|must\s*not\s*(?:leave\s*the\s*room|tell)|kisi\s*ko\s*mat\s*batana|ghar\s*walon\s*ko\s*mat\s*batana|secret\s*investigation|national\s*security\s*gag)/i
  );
  if (secrecyMatch) {
    matches.push({
      id: "HARD_FORCED_SECRECY",
      weight: 35,
      hardRule: true,
      tactic: "Forced Isolation & Secrecy",
      explanation:
        "Forbidding you from telling your family or leaving the room is a classic psychological trap to stop anyone from warning you.",
      evidenceQuote: secrecyMatch,
      categoryHint: "digital_arrest",
    });
  }

  // 3. Safe / RBI / Verification Account Transfer (Hard rule)
  const safeAccountMatch = findExactMatch(
    rawText,
    /(?:rbi\s*verification\s*account|safe\s*account|verification\s*account|escrow\s*account|secret\s*account|prove\s*(?:your\s*)?innocence|clear\s*your\s*name|transfer\s*₹?\s*[\d,.]+\s*(?:lakh|crore|thousand)?\s*(?:immediately|to\s*an?)|bail\s*money|court\s*deposit)/i
  );
  if (safeAccountMatch) {
    matches.push({
      id: "HARD_SAFE_ACCOUNT_TRANSFER",
      weight: 48,
      hardRule: true,
      tactic: "Fake 'Verification / Safe Account' Transfer",
      explanation:
        "No RBI, CBI, or police 'verification account' exists. Real authorities never ask you to transfer money to prove innocence.",
      evidenceQuote: safeAccountMatch,
      categoryHint: "digital_arrest",
    });
  }

  // 4. Remote-Access Apps / APKs (Hard rule)
  const remoteAppMatch = findExactMatch(
    rawText,
    /(?:anydesk|teamviewer|quicksupport|quick\s*support|rustdesk|airdroid|screen\s*shar(?:e|ing)|\.apk\b|apk\s*file|install\s*(?:this|an)?\s*app)/i
  );
  if (remoteAppMatch) {
    matches.push({
      id: "HARD_REMOTE_ACCESS_APP",
      weight: 48,
      hardRule: true,
      tactic: "Remote-Access App / APK Trap",
      explanation:
        "Installing AnyDesk, TeamViewer, QuickSupport, RustDesk, AirDroid, or chat APKs gives scammers live control over your phone.",
      evidenceQuote: remoteAppMatch,
      categoryHint: "bank_kyc_remote",
    });
  }

  // 5. UPI PIN / QR to Receive Money (Hard rule)
  const upiReceiveMatch = findExactMatch(
    rawText,
    /(?:(?:upi\s*pin|pin|qr\s*code|collect\s*request|upi\s*request)\s*(?:to|for)?\s*(?:reactivate|receive|get\s*refund|refund|cashback|verify|claim|accept)|(?:approve|accept)\s*(?:a\s*)?₹?\s*\d+\s*upi\s*request|scan\s*(?:this\s*)?qr\s*(?:to\s*)?receive|enter\s*(?:your\s*)?(?:upi\s*)?pin\s*(?:to\s*)?(?:receive|reactivate|refund))/i
  );
  if (upiReceiveMatch) {
    matches.push({
      id: "HARD_UPI_PIN_TO_RECEIVE",
      weight: 48,
      hardRule: true,
      tactic: "UPI PIN / Collect Request Trap",
      explanation:
        "Your UPI PIN is ONLY for sending money out — never for receiving a refund, cashback, or reactivating an account.",
      evidenceQuote: upiReceiveMatch,
      categoryHint: "bank_kyc_remote",
    });
  }

  // 6. Fake Authority: Police / CBI / ED / Customs / Cyber Cell / Courier-to-Police handoff
  const authorityMatch = findExactMatch(
    rawText,
    /(?:mumbai\s*(?:cyber\s*cell|customs)|cyber\s*cell|cbi\s*officer|ed\s*officer|narcotics|money\s*laundering|fake\s*passports?\s*and\s*drugs|arrest\s*warrant|trai\s*(?:disconnection|officer)|aadhaar\s*(?:linked|misused)|(?:fedex|dhl|bluedart)\s*parcel)/i
  );
  if (authorityMatch) {
    matches.push({
      id: "AUTHORITY_IMPERSONATION",
      weight: 30,
      hardRule: false,
      tactic: "Fake Police / Customs / Courier Handoff",
      explanation:
        "Scammers invent fake drug parcels, SIM misuse, or money-laundering cases to frighten you into obeying a fake officer.",
      evidenceQuote: authorityMatch,
      categoryHint: "digital_arrest",
    });
  }

  // 7. Bank KYC Urgency / Account Block Threat
  const kycMatch = findExactMatch(
    rawText,
    /(?:kyc\s*(?:expires|expired|pending|update|suspended)|account\s*will\s*be\s*(?:blocked|frozen|closed|suspended)|pan\s*card\s*(?:blocked|update)|sim\s*(?:will\s*be\s*)?blocked|electricity\s*(?:will\s*be\s*)?disconnected|expires\s*in\s*\d+\s*minutes?)/i
  );
  if (kycMatch) {
    matches.push({
      id: "KYC_BLOCK_THREAT",
      weight: 28,
      hardRule: false,
      tactic: "Manufactured Account-Block Urgency",
      explanation:
        "Threatening that your bank KYC, SIM, or power will stop in minutes is designed to make you act before checking.",
      evidenceQuote: kycMatch,
      categoryHint: "bank_kyc_remote",
    });
  }

  // 8. Cloned-Voice / Relative Emergency from New Number + Refuses Callback
  const voiceCloneMatch = findExactMatch(
    rawText,
    /(?:my\s*phone\s*broke|new\s*number|police\s*arrested\s*me|after\s*an\s*accident|crying|sounding\s*(?:exactly\s*)?like\s*my\s*(?:son|daughter|brother|sister|father|mother)|lawyer\s*number|lock\s*me\s*up|mummy|papa\s*please)/i
  );
  if (voiceCloneMatch) {
    matches.push({
      id: "VOICE_CLONE_EMERGENCY",
      weight: 38,
      hardRule: false,
      tactic: "Relative Emergency / Possible AI Voice Clone",
      explanation:
        "AI can clone a loved one's voice from social media clips. A sudden crisis from an unknown number must always be verified by calling their saved number.",
      evidenceQuote: voiceCloneMatch,
      categoryHint: "cloned_voice",
    });
  }

  const refuseCallbackMatch = findExactMatch(
    rawText,
    /(?:refuse(?:s|d)?\s*(?:a\s*)?callback|not\s*to\s*hang\s*up\s*or\s*call\s*back|don['’]?t\s*call\s*(?:his|her|their|my)\s*(?:old|real)\s*number|shouted\s*at\s*me\s*not\s*to\s*hang\s*up)/i
  );
  if (refuseCallbackMatch) {
    matches.push({
      id: "REFUSE_CALLBACK",
      weight: 34,
      hardRule: false,
      tactic: "Refusal of Independent Callback",
      explanation:
        "Scammers stop you from calling the relative's saved number because one real callback exposes the lie immediately.",
      evidenceQuote: refuseCallbackMatch,
      categoryHint: "cloned_voice",
    });
  }

  // 9. Urgent Cash / UPI Demand with Time Pressure (excluding tiny redelivery fees)
  const smallFeeMatch = findExactMatch(
    rawText,
    /(?:redelivery\s*fee|parcel\s*(?:is\s*)?on\s*hold|incomplete\s*address|confirm\s*your\s*slot|pay\s*(?:a\s*)?₹\s*(?:1|2|5|10|20|25|29|49|50)\b)/i
  );

  const urgentPaymentMatch = smallFeeMatch
    ? ""
    : findExactMatch(
        rawText,
        /(?:send\s*₹?\s*[\d,.]+\s*(?:by\s*upi|via\s*upi|immediately|now)?|within\s*\d+\s*minutes|pay\s*(?:a\s*)?₹?\s*[\d,.]+|₹\s*[\d,.]+\s*lakh)/i
      );
  if (urgentPaymentMatch) {
    matches.push({
      id: "URGENT_PAYMENT_DEMAND",
      weight: 22,
      hardRule: false,
      tactic: "Time-Pressured Payment Demand",
      explanation:
        "Demanding instant payment within minutes removes your time to pause and verify.",
      evidenceQuote: urgentPaymentMatch,
    });
  }

  // 10. Task Job / Telegram + Prepaid Deposit Scam
  const taskJobMatch = findExactMatch(
    rawText,
    /(?:earn\s*₹?\s*[\d,.]+\s*(?:\/day|per\s*day|daily)|liking\s*(?:youtube\s*)?videos|part-?time\s*hr|telegram\s*group|prepaid\s*task|guaranteed\s*returns)/i
  );
  if (taskJobMatch) {
    matches.push({
      id: "TASK_JOB_RECRUITMENT",
      weight: 42,
      hardRule: false,
      tactic: "Fake Part-Time Task / Telegram Recruitment",
      explanation:
        "Easy daily-income offers for liking videos or joining Telegram groups are the opening hook of prepaid task scams.",
      evidenceQuote: taskJobMatch,
      categoryHint: "task_investment",
    });
  }

  const prepaidDepositMatch = findExactMatch(
    rawText,
    /(?:deposit\s*₹?\s*[\d,.]+|unlock\s*(?:my\s*)?(?:pending\s*)?commission|vip\s*level|pay\s*to\s*unlock)/i
  );
  if (prepaidDepositMatch) {
    matches.push({
      id: "TASK_PREPAID_DEPOSIT",
      weight: 45,
      hardRule: false,
      tactic: "Prepaid Deposit to 'Unlock' Earnings",
      explanation:
        "Real employers pay salaries — they never ask you to deposit money to unlock pending commission or VIP levels.",
      evidenceQuote: prepaidDepositMatch,
      categoryHint: "task_investment",
    });
  }

  // 11. Hinglish / Hindi / Kannada urgent credential clues
  const indicHookMatch = findExactMatch(
    rawText,
    /(?:otp\s*batao|pin\s*batao|paise\s*bhejo|turant\s*transfer|jaldi\s*karo|police\s*aa\s*jayegi|giraftaar|ಹಣ\s*ಕಳುಹಿಸಿ|ಓಟಿಪಿ\s*ಹೇಳಿ)/i
  );
  if (indicHookMatch) {
    matches.push({
      id: "INDIC_SCAM_PHRASE",
      weight: 34,
      hardRule: false,
      tactic: "Urgent Credential or Payment Demand",
      explanation:
        "Asking for an OTP, PIN, or urgent transfer in any language is a direct scam red flag.",
      evidenceQuote: indicHookMatch,
    });
  }

  // 12. Small redelivery fee / courier hold link (caution level when no hard threat)
  if (smallFeeMatch) {
    matches.push({
      id: "SMALL_FEE_LINK_HOOK",
      weight: 20,
      hardRule: false,
      tactic: "Small Redelivery / Verification Fee Hook",
      explanation:
        "Asking for a tiny fee via an SMS link is often used to steal your card or UPI details on a fake checkout page.",
      evidenceQuote: smallFeeMatch,
      categoryHint: "suspicious_general",
    });
  }

  // 13. Inspect URLs in text
  const urls = extractUrlsFromText(rawText);
  let hasDangerousOrShortLink = false;
  for (const url of urls) {
    const linkInfo = analyzeUrl(url, rawText);
    if (linkInfo.verdict === "DANGEROUS") {
      hasDangerousOrShortLink = true;
      matches.push({
        id: "LINK_DANGEROUS",
        weight: 40,
        hardRule: linkInfo.isApk,
        tactic: linkInfo.isApk ? "Direct APK App Download Link" : "Dangerous Look-Alike Link",
        explanation: linkInfo.reasons[0] ?? linkInfo.verdictLabel,
        evidenceQuote: url,
      });
    } else if (linkInfo.verdict === "UNVERIFIED") {
      hasDangerousOrShortLink = true;
      matches.push({
        id: linkInfo.isShortener ? "LINK_SHORTENER" : "LINK_UNVERIFIED",
        weight: linkInfo.isShortener ? 24 : 16,
        hardRule: false,
        tactic: linkInfo.isShortener ? "Hidden Shortened URL" : "Unverified External Link",
        explanation: linkInfo.reasons[0] ?? linkInfo.verdictLabel,
        evidenceQuote: url,
      });
    }
  }

  // 14. Inspect Caller ID / SMS Sender ID
  const callerCheck = inspectCallerId(callerId);
  const firedRules = matches.map((m) => m.id);
  if (callerCheck.ruleId) {
    firedRules.push(callerCheck.ruleId);
  }

  // Safe control recognition:
  // Calm, link-free, request-free informational bank/official alert
  const hasAdvisoryNeverShare = /never\s*share\s*otp|do\s*not\s*share\s*otp|never\s*share.*pin/i.test(
    rawText
  );
  const hasStatementOrBalanceInfo = /(?:monthly\s*statement|e-?statement|is\s*ready\s*on\s*official\s*netbanking|credited\s*with|debited\s*for|available\s*balance)/i.test(
    rawText
  );
  const hasAnyThreatOrDemand =
    matches.some((m) => m.id !== "LINK_UNVERIFIED") ||
    /(?:click\s*here|pay\s*now|install|download|call\s*back\s*urgent|blocked|suspended|arrest)/i.test(
      rawText
    );

  if (
    !hasAnyThreatOrDemand &&
    urls.length === 0 &&
    (hasStatementOrBalanceInfo || hasAdvisoryNeverShare) &&
    (callerCheck.isOfficialHeader || !callerId)
  ) {
    const safeScore = callerCheck.isOfficialHeader ? 12 : 18;
    const pb = getPlaybookByCategory("bank");
    return {
      riskScore: safeScore,
      verdictLevel: "LIKELY_SAFE",
      confidence: callerCheck.isOfficialHeader ? "HIGH" : "MEDIUM",
      headline: "No Scam Signs Found",
      scamCategory: "Informational Bank / Service Update",
      alreadyLostSomething: false,
      detectedTactics: [],
      playbook: {
        name: pb.name,
        currentStage: 1,
        totalStages: 5,
        nextMove:
          "No active scam move detected. Always verify statements by opening your official banking app or website yourself.",
      },
      legalRealityCheck: {
        whatScammerClaims: "This message does not make threats, urgent demands, or link requests.",
        whatRealIndianLawDoes:
          "Genuine bank alerts inform you without links or urgency and remind you never to share OTPs or PINs.",
      },
      safeExitScript:
        "No reply needed. Open your official bank app or type the bank website yourself if you want to check your statement.",
      counterQuestions: [
        "Did the message ask me to tap a link, pay money, or share an OTP/PIN? (If no, it is informational.)",
        "Can I see the same statement inside my official banking app directly?",
      ],
      immediateSteps: [
        "Verify your account or statement only by opening your official bank app or website directly.",
        "Never share your OTP, UPI PIN, CVV, or password with anyone, even if they reference this message.",
        "Keep this good habit: treat any future link or sudden urgency with caution.",
      ],
      reportingRoute: "VERIFY_INDEPENDENTLY",
      engineUsed: "local",
      firedRules: [...firedRules, "SAFE_INFORMATIONAL_ALERT"],
      hardRuleTriggered: false,
      sourceText: rawText,
      callerId,
    };
  }

  // Compute score from matches + caller weight
  let rawScore = matches.reduce((sum, m) => sum + m.weight, 0);
  // Only add ordinary mobile weight if there is at least one suspicious signal or claimed authority/bank
  const claimsBankOrOfficial = /(?:bank|hdfc|sbi|icici|axis|rbi|police|cbi|ed|customs|courier|parcel|trai)/i.test(
    rawText
  );
  if (
    callerCheck.weight > 0 &&
    (matches.length > 0 || claimsBankOrOfficial || hasDangerousOrShortLink)
  ) {
    rawScore += callerCheck.weight;
  }

  // Bonus synergy when multiple distinct hooks appear together
  if (matches.length >= 3) {
    rawScore += 8;
  }

  const hardRuleTriggered = matches.some((m) => m.hardRule);
  if (hardRuleTriggered) {
    rawScore = Math.max(rawScore, 88);
  }

  const riskScore = Math.min(99, Math.max(rawText ? 15 : 0, Math.round(rawScore)));

  // Determine category
  let categoryHint: RuleMatch["categoryHint"] = "suspicious_general";
  for (const m of matches) {
    if (m.categoryHint) {
      categoryHint = m.categoryHint;
      break;
    }
  }
  if (matches.some((m) => m.id === "VOICE_CLONE_EMERGENCY" || m.id === "REFUSE_CALLBACK")) {
    categoryHint = "cloned_voice";
  } else if (matches.some((m) => m.id === "TASK_JOB_RECRUITMENT" || m.id === "TASK_PREPAID_DEPOSIT")) {
    categoryHint = "task_investment";
  } else if (matches.some((m) => m.id === "HARD_DIGITAL_ARREST" || m.id === "AUTHORITY_IMPERSONATION")) {
    categoryHint = "digital_arrest";
  } else if (matches.some((m) => m.id === "HARD_REMOTE_ACCESS_APP" || m.id === "HARD_UPI_PIN_TO_RECEIVE")) {
    categoryHint = "bank_kyc_remote";
  }

  const categoryLabels: Record<NonNullable<RuleMatch["categoryHint"]>, string> = {
    digital_arrest: "Digital Arrest / Fake Police, CBI or Customs",
    bank_kyc_remote: "Bank KYC / UPI Refund / Remote-Access Trap",
    cloned_voice: "AI Voice-Cloned Relative Emergency",
    task_investment: "Fake Task Job / Telegram Deposit Scam",
    suspicious_general: "Suspicious Parcel / Fee Link",
  };

  const scamCategory = categoryLabels[categoryHint ?? "suspicious_general"];
  const pb = getPlaybookByCategory(scamCategory);

  const verdictLevel: VerdictLevel =
    hardRuleTriggered || riskScore >= 72
      ? "SCAM_HIGH_RISK"
      : riskScore >= 40
        ? "SUSPICIOUS_CAUTION"
        : "LIKELY_SAFE";

  // Check if user already lost money or shared OTP/app in first person
  const alreadyLostSomething =
    /\b(?:i\s+(?:already\s+)?(?:sent|paid|transferred)\s*(?:the\s*)?(?:money|₹|rs|amount)|money\s*(?:was|got)\s*deducted|i\s+(?:already\s+)?shared\s*(?:my\s*)?(?:otp|pin|aadhaar|cvv)|i\s+(?:already\s+)?installed\s*(?:anydesk|teamviewer|quicksupport|rustdesk|airdroid|the\s*apk))\b/i.test(
      rawText
    );

  const detectedTactics: DetectedTactic[] = matches.map((m) => ({
    tactic: m.tactic,
    explanation: m.explanation,
    evidenceQuote: m.evidenceQuote,
  }));
  if (callerCheck.tactic && callerCheck.weight > 0 && matches.length > 0) {
    detectedTactics.push(callerCheck.tactic);
  }

  const currentStage =
    matches.some((m) => m.id === "HARD_SAFE_ACCOUNT_TRANSFER" || m.id === "URGENT_PAYMENT_DEMAND")
      ? 5
      : matches.some((m) => m.id === "HARD_REMOTE_ACCESS_APP" || m.id === "HARD_UPI_PIN_TO_RECEIVE" || m.id === "TASK_PREPAID_DEPOSIT")
        ? 4
        : matches.some((m) => m.id === "HARD_FORCED_SECRECY" || m.id === "HARD_DIGITAL_ARREST" || m.id === "REFUSE_CALLBACK")
          ? 3
          : matches.length > 0
            ? 2
            : 1;

  const realityMap: Record<NonNullable<RuleMatch["categoryHint"]>, { claim: string; law: string; exit: string; questions: string[] }> = {
    digital_arrest: {
      claim:
        "Caller claims an illegal parcel, SIM or case puts you under 'digital arrest' and requires video monitoring and a verification transfer.",
      law:
        "Indian law has NO 'digital arrest'. Police, CBI, ED, Customs and judges never interrogate over WhatsApp/Skype or demand transfers to 'RBI verification accounts'.",
      exit:
        "I am hanging up now. Real police send written notices — they never arrest or take money on a video call.",
      questions: [
        "What is the official landline number of your police station so I can hang up and call back myself?",
        "What is the physical court address and FIR number I can verify through my local station?",
        "Why are you forbidding me from talking to my family or a lawyer?",
      ],
    },
    bank_kyc_remote: {
      claim:
        "Caller warns your bank KYC or account will be blocked within minutes unless you install an app or enter your UPI PIN to 'reactivate'.",
      law:
        "Banks and RBI never ask you to install AnyDesk/TeamViewer/APKs or enter a UPI PIN to receive refunds or complete KYC on a call.",
      exit:
        "I do not update KYC or install apps on incoming calls. I will visit my bank branch or call the number on my card.",
      questions: [
        "Why are you calling from a 10-digit mobile number instead of an official 1600 bank service number?",
        "Why would I ever enter my UPI PIN to receive money or reactivate an account?",
        "Can you send me to my own nearest home branch instead?",
      ],
    },
    cloned_voice: {
      claim:
        "Voice sounding like a relative begs for urgent UPI money after an accident or arrest from a new number and rejects callbacks.",
      law:
        "AI voice cloning needs only a few seconds of social media audio. Real relatives will let you hang up and call their saved number.",
      exit:
        "I am hanging up right now and calling my family member's saved phone number to check on them directly.",
      questions: [
        "What is our offline family safe word?",
        "Why are you shouting at me not to call the saved number or tell the rest of the family?",
      ],
    },
    task_investment: {
      claim:
        "Recruiter promises high daily income for simple tasks or stock tips, then asks for a prepaid deposit to unlock commissions.",
      law:
        "Real employers pay salaries; they never require deposits to unlock earnings. SEBI-registered firms never guarantee fixed daily returns on Telegram.",
      exit:
        "I will not deposit money to unlock earnings or join any paid task group. Goodbye.",
      questions: [
        "Why must I pay you money first in order to receive my own salary?",
        "What is your company's registered CIN or SEBI number on official portals?",
      ],
    },
    suspicious_general: {
      claim:
        "Message claims a parcel is on hold or a small fee/action is needed urgently through a link.",
      law:
        "Shortened links from random 10-digit mobile numbers are frequently used to steal card/UPI details. Always check directly on the official app or site.",
      exit:
        "I will not tap links or pay fees from SMS. I will check the courier or service directly on its official website.",
      questions: [
        "Why is a major courier or service using a shortened link from a personal 10-digit number?",
        "Can I track this AWB number directly on the official website instead?",
      ],
    },
  };

  const ctx = realityMap[categoryHint ?? "suspicious_general"];

  const headline =
    verdictLevel === "SCAM_HIGH_RISK"
      ? "STOP — THIS IS A SCAM"
      : verdictLevel === "SUSPICIOUS_CAUTION"
        ? "CAUTION — DO NOT PAY OR TAP"
        : "No Scam Signs Found";

  return {
    riskScore,
    verdictLevel,
    confidence:
      hardRuleTriggered || matches.length >= 2
        ? "HIGH"
        : matches.length === 1
          ? "MEDIUM"
          : "LOW",
    headline,
    scamCategory,
    alreadyLostSomething,
    detectedTactics,
    playbook: {
      name: pb.name,
      currentStage,
      totalStages: 5,
      nextMove: pb.stages[Math.min(4, currentStage)] ?? pb.stages[4],
    },
    legalRealityCheck: {
      whatScammerClaims: ctx.claim,
      whatRealIndianLawDoes: ctx.law,
    },
    safeExitScript: ctx.exit,
    counterQuestions: ctx.questions,
    immediateSteps:
      verdictLevel === "LIKELY_SAFE"
        ? [
            "No strong scam hooks were found in the text, but still verify via the official app or website directly.",
            "Never share an OTP, UPI PIN, or password if anyone follows up later.",
            "If you feel unsure, ask a trusted family member to look at the message with you.",
          ]
        : alreadyLostSomething
          ? [
              "Hang up immediately and turn on Airplane Mode if you installed any remote-access app or APK.",
              "Dial 1930 right now and file a report at cybercrime.gov.in with transaction details.",
              "Call your bank via the number on the back of your card and tell a family member right now.",
            ]
          : [
              "Do NOT tap the link, pay any amount, share an OTP/PIN, or install any app.",
              "Hang up or close the chat right now — you do not owe scammers any explanation.",
              "Tell a family member and report the number/message to Chakshu at sancharsaathi.gov.in/sfc/.",
            ],
    reportingRoute: alreadyLostSomething
      ? "HELPLINE_1930_URGENT"
      : verdictLevel === "LIKELY_SAFE"
        ? "VERIFY_INDEPENDENTLY"
        : "CHAKSHU_PRE_LOSS",
    engineUsed: "local",
    firedRules,
    hardRuleTriggered,
    sourceText: rawText,
    callerId,
  };
}

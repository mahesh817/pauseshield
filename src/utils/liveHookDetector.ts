export interface LiveHookDefinition {
  id: string;
  label: string;
  explanation: string;
  hardHook: boolean;
  weight: number;
  pattern: RegExp;
  comeback: string;
  counterQuestion: string;
}

export interface LiveDetectionSnapshot {
  pressureScore: number;
  pressureLevel: "CALM" | "WATCH" | "DANGER";
  detectedHooks: LiveHookDefinition[];
  matchedPhrases: string[];
  shouldInterrupt: boolean;
  safeExitScript: string;
  comebacks: string[];
  counterQuestions: string[];
}

export const LIVE_HOOK_RULES: LiveHookDefinition[] = [
  {
    id: "dont_hang_up",
    label: "Don't Hang Up / Stay on Camera",
    explanation: "Real police or banks never forbid you from hanging up or force you on video.",
    hardHook: false,
    weight: 30,
    pattern:
      /(?:don['’]?t\s*(?:hang\s*up|cut\s*(?:the\s*)?call|disconnect)|stay\s*on\s*(?:the\s*)?(?:video|call|line|camera)|keep\s*(?:your\s*)?camera\s*on|video\s*call\s*mat\s*kaatna|call\s*mat\s*kaatna|phone\s*mat\s*rakhna|camera\s*on\s*rakho)/gi,
    comeback: "I am hanging up and calling the local police station or official helpline myself.",
    counterQuestion: "What is your official station landline so I can call back independently?",
  },
  {
    id: "dont_tell_anyone",
    label: "Secrecy — Don't Tell Family",
    explanation: "Forbidding you from speaking to family is forced isolation used only by scammers.",
    hardHook: true,
    weight: 45,
    pattern:
      /(?:don['’]?t\s*tell\s*(?:anyone|your\s*family|mummy|papa|husband|wife|bank)|keep\s*(?:this|it)\s*secret|must\s*not\s*tell|kisi\s*ko\s*mat\s*batana|ghar\s*walon\s*ko\s*mat\s*batana|kisi\s*se\s*baat\s*mat\s*karo)/gi,
    comeback: "I never make financial or legal decisions without speaking to my family first.",
    counterQuestion: "Why would a real officer or bank stop me from consulting my own family?",
  },
  {
    id: "arrest_warrant_cbi",
    label: "Arrest / Warrant / CBI / Customs",
    explanation: "There is NO 'digital arrest' in India. Police and CBI never arrest on calls.",
    hardHook: false,
    weight: 32,
    pattern:
      /(?:digital\s*arrest|under\s*arrest|arrest\s*warrant|cbi|cyber\s*cell|customs|narcotics|money\s*laundering|ed\s*notice|police\s*aa\s*jayegi|giraftaar|warrant\s*nikla)/gi,
    comeback: "Send any official notice by registered post to my home address. I am hanging up.",
    counterQuestion: "What is the exact court magistrate name and physical FIR number?",
  },
  {
    id: "safe_account_transfer",
    label: "Transfer to 'Safe / RBI' Account",
    explanation: "There is no 'RBI verification' or 'safe' account. Moving money sends it to thieves.",
    hardHook: true,
    weight: 50,
    pattern:
      /(?:safe\s*account|rbi\s*verification|verification\s*account|escrow\s*account|prove\s*(?:your\s*)?innocence|transfer\s*(?:the\s*)?(?:money|amount|balance)|paise\s*transfer\s*karo|surakshit\s*khate)/gi,
    comeback: "No real agency asks for money transfers to prove innocence. Goodbye.",
    counterQuestion: "Why would RBI ever ask a citizen to transfer personal funds to verify innocence?",
  },
  {
    id: "remote_access_app",
    label: "Install AnyDesk / TeamViewer / App",
    explanation: "Remote-access apps and chat APKs hand over control of your phone and bank apps.",
    hardHook: true,
    weight: 50,
    pattern:
      /(?:anydesk|teamviewer|quicksupport|quick\s*support|rustdesk|airdroid|screen\s*share|apk\s*download|install\s*(?:this|an)?\s*app|app\s*download\s*karo)/gi,
    comeback: "I never install apps or share my screen on an incoming call.",
    counterQuestion: "Why does a bank or official need screen control over my phone?",
  },
  {
    id: "share_otp_pin",
    label: "Share OTP / UPI PIN / Aadhaar",
    explanation: "UPI PIN is only for sending money. Never share OTP, PIN, or card details on calls.",
    hardHook: false,
    weight: 36,
    pattern:
      /(?:share\s*(?:the\s*)?(?:otp|pin|aadhaar|cvv)|enter\s*(?:your\s*)?(?:upi\s*)?pin|upi\s*pin\s*daalo|otp\s*batao|pin\s*batao|aadhaar\s*number\s*batao|scan\s*(?:the\s*)?qr)/gi,
    comeback: "I never share OTPs, UPI PINs, or Aadhaar details over the phone.",
    counterQuestion: "If you are really from my bank, why are you asking for an OTP or UPI PIN?",
  },
  {
    id: "new_number_phone_broke",
    label: "'New Number / Phone Broke'",
    explanation: "Voice-clone scams always claim a broken phone and an unknown number.",
    hardHook: false,
    weight: 28,
    pattern:
      /(?:my\s*phone\s*broke|new\s*number|using\s*(?:a\s*)?friend['’]?s\s*phone|mera\s*phone\s*toot\s*gaya|naya\s*number\s*hai|accident\s*ho\s*gaya)/gi,
    comeback: "Wait — tell me our family safe word first, then I am calling your saved number.",
    counterQuestion: "What is our offline family safe word or a private family memory?",
  },
  {
    id: "hurry_urgency",
    label: "Hurry / 'In 5 Minutes'",
    explanation: "Extreme time pressure stops you from pausing to think or check.",
    hardHook: false,
    weight: 22,
    pattern:
      /(?:in\s*\d+\s*minutes|within\s*\d+\s*minutes|right\s*now|immediately|abhi\s*ke\s*abhi|jaldi\s*karo|turant|time\s*nahi\s*hai|last\s*chance)/gi,
    comeback: "I am taking 10 minutes to pause and verify this with my family.",
    counterQuestion: "Why are you rushing me so much that I cannot check with someone I trust?",
  },
  {
    id: "refuses_callback",
    label: "Refuses Callback",
    explanation: "Real relatives and officials never stop you from calling back on an official or saved number.",
    hardHook: false,
    weight: 30,
    pattern:
      /(?:don['’]?t\s*call\s*back|don['’]?t\s*call\s*(?:my|the)\s*(?:old|saved|real)\s*number|call\s*mat\s*karna|wapas\s*call\s*nahi)/gi,
    comeback: "I am hanging up and calling the saved or official number anyway.",
    counterQuestion: "Why are you afraid of me calling the saved number right now?",
  },
];

export function detectLiveHooks(
  transcript: string,
  previousSmoothedScore = 0
): LiveDetectionSnapshot {
  const windowText = transcript.slice(-1500);
  const detectedHooks: LiveHookDefinition[] = [];
  const matchedPhrasesSet = new Set<string>();

  for (const rule of LIVE_HOOK_RULES) {
    rule.pattern.lastIndex = 0;
    const matches = windowText.match(rule.pattern);
    if (matches && matches.length > 0) {
      detectedHooks.push(rule);
      for (const m of matches) {
        matchedPhrasesSet.add(m.trim());
      }
    }
  }

  const rawScore = Math.min(
    100,
    detectedHooks.reduce((acc, h) => acc + h.weight, 0) +
      (detectedHooks.length >= 2 ? 12 : 0)
  );

  // Smooth upward quickly for safety, decay gently only when calm
  const smoothed =
    rawScore >= previousSmoothedScore
      ? Math.round(previousSmoothedScore * 0.25 + rawScore * 0.75)
      : Math.round(previousSmoothedScore * 0.8 + rawScore * 0.2);

  const pressureScore = Math.min(100, Math.max(rawScore, smoothed));
  const hasHardHook = detectedHooks.some((h) => h.hardHook);
  const shouldInterrupt = hasHardHook || detectedHooks.length >= 2;

  const pressureLevel: LiveDetectionSnapshot["pressureLevel"] =
    shouldInterrupt || pressureScore >= 65
      ? "DANGER"
      : detectedHooks.length >= 1 || pressureScore >= 25
        ? "WATCH"
        : "CALM";

  const comebacks =
    detectedHooks.length > 0
      ? detectedHooks.map((h) => h.comeback)
      : [
          "I do not take urgent financial or legal steps on an incoming call. I will call back on an official number.",
        ];

  const counterQuestions =
    detectedHooks.length > 0
      ? Array.from(new Set(detectedHooks.map((h) => h.counterQuestion))).slice(0, 3)
      : [
          "What is your official landline or registered reference number I can verify myself?",
          "Why is this urgent right now?",
        ];

  return {
    pressureScore,
    pressureLevel,
    detectedHooks,
    matchedPhrases: Array.from(matchedPhrasesSet),
    shouldInterrupt,
    safeExitScript:
      "I am hanging up now to verify this independently with my family and official helplines. Hanging up is not a crime.",
    comebacks,
    counterQuestions,
  };
}

export interface PlaybookDefinition {
  id: "digital_arrest" | "bank_kyc_remote" | "cloned_voice" | "task_investment" | "suspicious_general";
  name: string;
  stages: [string, string, string, string, string];
}

export const PLAYBOOKS: Record<PlaybookDefinition["id"], PlaybookDefinition> = {
  digital_arrest: {
    id: "digital_arrest",
    name: "Digital Arrest Playbook",
    stages: [
      "Parcel / SIM / Aadhaar hook",
      "Handoff to 'Police / CBI' on video",
      "Isolation: stay on camera, tell no one",
      "Fake legal papers & interrogation",
      "Transfer money to 'safe account'",
    ],
  },
  bank_kyc_remote: {
    id: "bank_kyc_remote",
    name: "Bank KYC / Remote-Access Playbook",
    stages: [
      "Urgent KYC / blocked-account alert",
      "Call from fake 'bank officer'",
      "Remote-access app or APK install",
      "PIN / OTP / QR payment approval",
      "Account drained and caller disappears",
    ],
  },
  cloned_voice: {
    id: "cloned_voice",
    name: "Cloned-Voice Emergency Playbook",
    stages: [
      "Panic call from a 'new number'",
      "Crying and broken cloned speech",
      "Fake 'police / lawyer' takes over",
      "Secrecy and refusal of callback",
      "Instant UPI demand",
    ],
  },
  task_investment: {
    id: "task_investment",
    name: "Task Job / Investment Trap Playbook",
    stages: [
      "Easy daily-income offer on chat",
      "Move to Telegram / WhatsApp group",
      "Small initial reward to build trust",
      "Prepaid deposit to 'unlock' tasks",
      "Frozen payout & endless top-up demands",
    ],
  },
  suspicious_general: {
    id: "suspicious_general",
    name: "Urgency & Fee Hook Playbook",
    stages: [
      "Unexpected delivery or account notice",
      "Shortened or look-alike link",
      "Small fee or KYC form prompt",
      "Card / UPI / OTP capture",
      "Unauthorised account charges",
    ],
  },
};

export function getPlaybookByCategory(category: string): PlaybookDefinition {
  const lower = category.toLowerCase();
  if (
    lower.includes("digital arrest") ||
    lower.includes("cbi") ||
    lower.includes("police") ||
    lower.includes("customs") ||
    lower.includes("ed") ||
    lower.includes("trai") ||
    lower.includes("parcel")
  ) {
    return PLAYBOOKS.digital_arrest;
  }
  if (
    lower.includes("kyc") ||
    lower.includes("remote") ||
    lower.includes("anydesk") ||
    lower.includes("upi") ||
    lower.includes("bank") ||
    lower.includes("refund")
  ) {
    return PLAYBOOKS.bank_kyc_remote;
  }
  if (
    lower.includes("voice") ||
    lower.includes("relative") ||
    lower.includes("family") ||
    lower.includes("custody") ||
    lower.includes("emergency")
  ) {
    return PLAYBOOKS.cloned_voice;
  }
  if (
    lower.includes("job") ||
    lower.includes("telegram") ||
    lower.includes("task") ||
    lower.includes("investment")
  ) {
    return PLAYBOOKS.task_investment;
  }
  return PLAYBOOKS.suspicious_general;
}

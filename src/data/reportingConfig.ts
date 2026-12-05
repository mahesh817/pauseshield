export const REPORTING_URLS = {
  CHAKSHU_PORTAL: "https://sancharsaathi.gov.in/sfc/",
  SANCHAR_SAATHI_HOME: "https://sancharsaathi.gov.in/",
  CYBERCRIME_PORTAL: "https://cybercrime.gov.in",
} as const;

export const EMERGENCY_NUMBERS = {
  CYBER_HELPLINE: "1930",
  POLICE_EMERGENCY: "112",
} as const;

export const CHAKSHU_LIMITS = {
  MIN_CHARS: 30,
  MAX_CHARS: 500,
  ALLOWED_CHAR_REGEX: /[^a-zA-Z0-9\s\-*#,.!?:\/%"{}+()&@]/g,
  REPORT_WINDOW_DAYS: 30,
} as const;

export const RBI_REPORTING_WINDOW_WORKING_DAYS = 3;

export function sanitizeForChakshu(raw: string): string {
  const cleaned = raw
    .replace(CHAKSHU_LIMITS.ALLOWED_CHAR_REGEX, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= CHAKSHU_LIMITS.MAX_CHARS) {
    return cleaned;
  }
  return cleaned.slice(0, CHAKSHU_LIMITS.MAX_CHARS - 3).trimEnd() + "...";
}

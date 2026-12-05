let chromeKeepAliveTimer: ReturnType<typeof setInterval> | null = null;

function clearKeepAlive(): void {
  if (chromeKeepAliveTimer !== null) {
    clearInterval(chromeKeepAliveTimer);
    chromeKeepAliveTimer = null;
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking(): void {
  clearKeepAlive();
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors on restricted browsers
    }
  }
}

/**
 * Speaks text using Web Speech API.
 * Must be invoked strictly inside a direct user click handler for iOS Safari support.
 */
export function speakText(
  text: string,
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    callbacks?.onError?.();
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    clearKeepAlive();
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    utterance.pitch = 1.0;

    const voices = synth.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === "en-in") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("en-in")) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("en-gb")) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = "en-IN";
    }

    utterance.onstart = () => {
      callbacks?.onStart?.();
    };
    utterance.onend = () => {
      clearKeepAlive();
      callbacks?.onEnd?.();
    };
    utterance.onerror = () => {
      clearKeepAlive();
      callbacks?.onError?.();
    };

    // Call speak() synchronously inside the user click event handler (iOS Safari requirement)
    synth.speak(utterance);

    // Chrome desktop workaround: pause/resume every 12 seconds so long speech never stalls
    chromeKeepAliveTimer = setInterval(() => {
      if (!synth.speaking) {
        clearKeepAlive();
        return;
      }
      if (!synth.paused) {
        synth.pause();
        synth.resume();
      }
    }, 12000);

    return true;
  } catch {
    clearKeepAlive();
    callbacks?.onError?.();
    return false;
  }
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function createSpeechRecognizer(options?: {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
}): SpeechRecognitionInstance | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = options?.lang ?? "en-IN";
  recognition.continuous = options?.continuous ?? false;
  recognition.interimResults = options?.interimResults ?? true;
  return recognition;
}

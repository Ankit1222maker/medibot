"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Bot,
  Languages,
  LoaderCircle,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Language, TriageResult } from "@/lib/ai";

type Message = {
  role: "user" | "assistant";
  text: string;
  specialties?: string[];
};

type RecognitionResult = {
  transcript: string;
};
type RecognitionEvent = {
  results: ArrayLike<ArrayLike<RecognitionResult>>;
};
type RecognitionError = { error: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionConstructor = new () => Recognition;
type SpeechWindow = Window & {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
};

const greetings: Record<Language, string> = {
  en: "Hi, I’m your care guide. Ask a question or use the mic to describe what’s on your mind.",
  hi: "नमस्ते, मैं आपका केयर गाइड हूँ। सवाल पूछें या माइक से अपनी बात बताएं।",
};

export function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [googleCloudEnabled, setGoogleCloudEnabled] = useState(false);
  const [useGoogleCloud, setUseGoogleCloud] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef<Recognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingPartsRef = useRef<BlobPart[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const discardRecordingRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setSpeechSupported(
      Boolean(
        speechWindow.SpeechRecognition ||
          speechWindow.webkitSpeechRecognition,
      ),
    );
    let active = true;
    fetch("/api/speech/config")
      .then((response) => {
        if (!response.ok) throw new Error("Speech configuration could not be loaded.");
        return response.json();
      })
      .then((config: { googleCloudEnabled: boolean }) => {
        if (!active) return;
        setGoogleCloudEnabled(config.googleCloudEnabled);
        setSpeechSupported(
          Boolean(
            speechWindow.SpeechRecognition ||
              speechWindow.webkitSpeechRecognition ||
              (config.googleCloudEnabled && "MediaRecorder" in window),
          ),
        );
      })
      .catch(() => {
        if (active) setError("Hosted voice status is unavailable; browser voice may still work.");
      });
    return () => {
      active = false;
      discardRecordingRef.current = true;
      recognitionRef.current?.stop();
      if (recordingTimerRef.current !== null) {
        window.clearTimeout(recordingTimerRef.current);
      }
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
      audioRef.current?.pause();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);

  function stopListening(discardRecording = false) {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    if (discardRecording) discardRecordingRef.current = true;
    if (recordingTimerRef.current !== null) {
      window.clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    } else {
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setListening(false);
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();
    audioRef.current = null;
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setSpeaking(false);
  }

  function closeAssistant() {
    stopListening(true);
    stopSpeaking();
    setOpen(false);
  }

  async function transcribeCloudAudio(parts: BlobPart[]) {
    const blob = new Blob(parts, { type: "audio/webm" });
    if (!blob.size) {
      setError("No audio was captured. Please try recording again.");
      return;
    }
    if (blob.size > 1024 * 1024) {
      setError("Recording is too large. Keep voice messages under 30 seconds.");
      return;
    }

    setTranscribing(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("audio", blob, "voice.webm");
      formData.append("language", language);
      const response = await fetch("/api/speech/transcribe", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as
        | { transcript: string }
        | { error: string };
      if (!response.ok || "error" in result) {
        throw new Error("error" in result ? result.error : "Speech recognition failed.");
      }
      setInput((current) =>
        current ? `${current} ${result.transcript}` : result.transcript,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Speech recognition failed. Please type your message or try again.",
      );
    } finally {
      setTranscribing(false);
    }
  }

  async function startCloudRecording(): Promise<boolean> {
    if (!("MediaRecorder" in window) || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }
    const mimeType = ["audio/webm;codecs=opus", "audio/webm"].find((type) =>
      MediaRecorder.isTypeSupported(type),
    );
    if (!mimeType) return false;

    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream, { mimeType });
      recordingPartsRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordingPartsRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setError("Recording stopped unexpectedly. Please try again or type your message.");
      };
      recorder.onstop = () => {
        if (recordingTimerRef.current !== null) {
          window.clearTimeout(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setListening(false);
        const parts = recordingPartsRef.current;
        recordingPartsRef.current = [];
        const discard = discardRecordingRef.current;
        discardRecordingRef.current = false;
        if (!discard) void transcribeCloudAudio(parts);
      };
      discardRecordingRef.current = false;
      mediaRecorderRef.current = recorder;
      recorder.start();
      setListening(true);
      recordingTimerRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 30_000);
      return true;
    } catch (requestError) {
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      setError(
        requestError instanceof Error && requestError.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow it in your browser settings or type your message."
          : "Could not access the microphone. Check permission and try again.",
      );
      return true;
    }
  }

  async function startListening() {
    if (googleCloudEnabled && useGoogleCloud) {
      const recordingStarted = await startCloudRecording();
      if (recordingStarted) return;
    }
    const speechWindow = window as SpeechWindow;
    const RecognitionApi =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!RecognitionApi) {
      setError("Voice input is not supported in this browser. You can still type.");
      return;
    }

    setError("");
    const recognition = new RecognitionApi();
    recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((current) => (current ? `${current} ${transcript}` : transcript));
      }
    };
    recognition.onerror = (event) => {
      setError(
        event.error === "not-allowed"
          ? "Microphone permission was denied. Allow it in your browser settings or type your message."
          : `Voice input stopped (${event.error}). Please try again or type your message.`,
      );
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setError("Voice input could not start. Please check microphone permission.");
    }
  }

  function toggleListening() {
    if (listening) {
      stopListening();
      return;
    }
    void startListening();
  }

  async function speak(text: string) {
    stopSpeaking();
    if (googleCloudEnabled && useGoogleCloud) {
      try {
        const response = await fetch("/api/speech/synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language }),
        });
        if (!response.ok) {
          const result = (await response.json()) as { error?: string };
          throw new Error(result.error || "Cloud speech could not synthesize the reply.");
        }
        const url = URL.createObjectURL(await response.blob());
        const audio = new Audio(url);
        audioUrlRef.current = url;
        audioRef.current = audio;
        audio.onended = () => {
          setSpeaking(false);
          audioRef.current = null;
          URL.revokeObjectURL(url);
          audioUrlRef.current = null;
        };
        audio.onerror = () => {
          setSpeaking(false);
          setError("Cloud audio could not be played; trying your device voice.");
          URL.revokeObjectURL(url);
          audioRef.current = null;
          audioUrlRef.current = null;
          speakWithSystemVoice(text);
        };
        setSpeaking(true);
        await audio.play();
        return;
      } catch {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
        setError("Google Cloud voice is unavailable; using your device voice instead.");
      }
    }
    speakWithSystemVoice(text);
  }

  function speakWithSystemVoice(text: string) {
    if (!("speechSynthesis" in window)) {
      setError("Spoken replies are not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    setSpeaking(false);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    const languagePrefix = language === "hi" ? "hi" : "en";
    const voice = window.speechSynthesis
      .getVoices()
      .find((item) => item.lang.toLowerCase().startsWith(languagePrefix));
    if (voice) utterance.voice = voice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setError("The selected system voice could not read this reply.");
    };
    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setError("");
    setMessages((current) => [...current, { role: "user", text }]);
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, language }),
      });
      const result = (await response.json()) as
        | TriageResult
        | { error: string };
      if (!response.ok || "error" in result) {
        throw new Error("error" in result ? result.error : "Could not get guidance.");
      }
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: result.reply,
          specialties: result.specialties,
        },
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <section
          aria-label="AarogyaPath voice assistant"
          className="mb-3 flex h-[min(640px,calc(100dvh-110px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_18px_70px_rgba(26,48,43,0.2)]"
        >
          <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-white">
                <Bot size={19} />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-ink">AarogyaPath care guide</p>
                <p className="text-[9px] text-muted">English · हिन्दी · Not a diagnosis</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Languages size={13} className="mr-1 text-muted" />
              {(["en", "hi"] as const).map((value) => (
                <button
                  key={value}
                  onClick={() => {
                    if (listening) stopListening(true);
                    if (speaking) stopSpeaking();
                    setLanguage(value);
                  }}
                  aria-pressed={language === value}
                  className={`rounded-md px-2 py-1 text-[9px] font-semibold ${
                    language === value
                      ? "bg-mint text-forest"
                      : "text-muted hover:bg-canvas"
                  }`}
                >
                  {value === "en" ? "EN" : "हि"}
                </button>
              ))}
              <button
                onClick={closeAssistant}
                aria-label="Close assistant"
                className="ml-1 rounded-lg p-1.5 text-muted hover:bg-canvas"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div
            aria-live="polite"
            className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#fbfcfb] p-3.5"
          >
            <div className="max-w-[92%] self-start rounded-2xl rounded-tl-md border border-line bg-white px-3 py-2.5 text-[10px] leading-relaxed text-[#52645d]">
              {greetings[language]}
            </div>
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[92%] rounded-2xl px-3 py-2.5 text-[10px] leading-relaxed ${
                  message.role === "user"
                    ? "self-end rounded-tr-md bg-forest text-white"
                    : "self-start rounded-tl-md border border-line bg-white text-[#52645d]"
                }`}
              >
                {message.text}
                {message.specialties && message.specialties.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {message.specialties.map((specialty) => (
                      <span
                        key={specialty}
                        className="rounded-full bg-mint px-2 py-0.5 text-[8px] font-semibold text-forest"
                      >
                        {specialty}
                      </span>
                    ))}
                  </div>
                )}
                {message.role === "assistant" && (
                  <button
                    onClick={() => {
                      if (speaking) {
                        stopSpeaking();
                      } else {
                        void speak(message.text);
                      }
                    }}
                    aria-label="Read reply aloud"
                    className="mt-2 flex items-center gap-1 text-[8px] font-medium text-forest hover:underline"
                  >
                    {speaking ? <VolumeX size={11} /> : <Volume2 size={11} />}
                    {speaking ? "Stop voice" : "Read aloud"}
                  </button>
                )}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-1.5 self-start px-2 text-[9px] text-muted">
                <LoaderCircle size={12} className="animate-spin" /> Finding a helpful next step…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-line bg-white p-3">
            {error && (
              <p role="alert" className="mb-2 text-[9px] leading-relaxed text-red-600">
                {error}
              </p>
            )}
            <form
              onSubmit={sendMessage}
              className="flex items-center gap-1.5 rounded-xl border border-[#dfe8e2] p-1.5 focus-within:border-forest"
            >
              <button
                type="button"
                onClick={toggleListening}
                disabled={!speechSupported || busy || transcribing}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                title={
                  speechSupported
                    ? listening
                      ? "Stop listening"
                      : "Speak in the selected language"
                    : "Voice input is not supported in this browser"
                }
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  listening
                    ? "animate-pulse bg-[#fff0ed] text-[#b05d4f]"
                    : "text-forest hover:bg-mint"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {listening ? <MicOff size={15} /> : <Mic size={15} />}
              </button>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                maxLength={2000}
                aria-label="Type or dictate a message"
                placeholder={
                  language === "hi" ? "अपनी बात लिखें या बोलें…" : "Type or speak a message…"
                }
                className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[10px] text-ink outline-none placeholder:text-[#9aa7a1]"
              />
              <button
                type="submit"
                disabled={!input.trim() || busy}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest text-white hover:bg-[#185c47] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={13} />
              </button>
            </form>
            {googleCloudEnabled && (
              <label className="mt-2 flex cursor-pointer items-start gap-1.5 px-1 text-[8px] leading-relaxed text-[#718079]">
                <input
                  type="checkbox"
                  checked={useGoogleCloud}
                  onChange={(event) => setUseGoogleCloud(event.target.checked)}
                  className="mt-0.5 accent-forest"
                />
                <span>
                  Use Google Cloud voice. When selected, your recording and spoken reply text are sent to Google; billing may apply beyond the monthly free quota.
                </span>
              </label>
            )}
            <p className="mt-1.5 px-1 text-[8px] leading-relaxed text-muted">
              {transcribing
                ? "Transcribing your recording…"
                : listening
                  ? useGoogleCloud
                    ? "Listening… recording stops automatically after 30 seconds."
                    : "Listening with your browser’s speech service…"
                  : speechSupported
                    ? useGoogleCloud
                      ? "Google Cloud voice is enabled only with your consent."
                      : "Browser speech is active; audio is not sent to AarogyaPath."
                    : "Voice input is unavailable in this browser. You can still type."}
              {" "}For emergencies, call 112.
            </p>
            <p className="mt-1 px-1 text-[8px] leading-relaxed text-muted">
              Typed concerns go to AarogyaPath; if a hosted AI provider is configured, it may process message text.
            </p>
          </div>
        </section>
      )}

      <button
        onClick={() => (open ? closeAssistant() : setOpen(true))}
        aria-label={open ? "Close care assistant" : "Open care assistant"}
        aria-expanded={open}
        className="ml-auto flex items-center gap-2 rounded-full bg-forest px-4 py-3 text-white shadow-[0_8px_24px_rgba(28,112,87,0.35)] transition hover:-translate-y-0.5 hover:bg-[#185c47]"
      >
        {open ? <X size={18} /> : <MessageCircle size={19} />}
        <span className="text-[11px] font-semibold">
          {open ? "Close" : "Ask AarogyaPath"}
        </span>
      </button>
    </div>
  );
}

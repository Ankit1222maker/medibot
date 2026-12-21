
"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  Bot,
  LoaderCircle,
  Send,
  Sparkles,
  UserRound,
  Mic,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";

type Language = "en" | "hi" | "bn";

type Message = {
  role: "assistant" | "user";
  text: string;
};

const API_URL = "http://127.0.0.1:8000";

const languageNames: Record<Language, string> = {
  en: "English",
  hi: "हिन्दी",
  bn: "বাংলা",
};

const opening: Record<Language, string> = {
  en: "Hello! I am AarogyaPath. Tell me what you are experiencing, and I will provide general healthcare information and suggest a sensible next step. I cannot diagnose or replace a doctor.",
  hi: "नमस्ते! मैं आरोग्यपथ हूँ। अपनी परेशानी बताएं। मैं आपको सामान्य स्वास्थ्य जानकारी और अगला उचित कदम समझाने में मदद करूँगा। मैं डॉक्टर का विकल्प नहीं हूँ।",
  bn: "নমস্কার! আমি আরোগ্যপথ। আপনার কী সমস্যা হচ্ছে তা বলুন। আমি সাধারণ স্বাস্থ্য তথ্য এবং পরবর্তী উপযুক্ত পদক্ষেপ জানাতে সাহায্য করব। আমি চিকিৎসকের বিকল্প নই।",
};

const prompts: Record<Language, string[]> = {
  en: [
    "I have recurring knee pain.",
    "I want help managing diabetes.",
    "My eyes feel blurry.",
  ],
  hi: [
    "मेरे घुटने में बार-बार दर्द होता है।",
    "मुझे मधुमेह की देखभाल में मदद चाहिए।",
    "मेरी नज़र धुंधली है।",
  ],
  bn: [
    "আমার হাঁটুতে বারবার ব্যথা হয়।",
    "ডায়াবেটিস নিয়ন্ত্রণে সাহায্য চাই।",
    "আমার চোখে ঝাপসা দেখায়।",
  ],
};

const speechLocales: Record<Language, string> = {
  en: "en-IN",
  hi: "hi-IN",
  bn: "bn-IN",
};

export default function AssistantPage() {
  const [language, setLanguage] = useState<Language>("en");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [error, setError] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // Load available browser speech voices
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.getVoices();

    const handleVoicesChanged = () => {
      window.speechSynthesis.getVoices();
    };

    window.speechSynthesis.addEventListener(
      "voiceschanged",
      handleVoicesChanged
    );

    return () => {
      window.speechSynthesis.removeEventListener(
        "voiceschanged",
        handleVoicesChanged
      );

      window.speechSynthesis.cancel();
    };
  }, []);

  // Speak AI response in the selected language
  function speakText(text: string, selectedLanguage: Language) {
    if (!soundEnabled || !text.trim()) return;

    if (!("speechSynthesis" in window)) {
      setError("Your browser does not support speech playback.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const locale = speechLocales[selectedLanguage];

    utterance.lang = locale;
    utterance.rate = 0.88;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();

    // Prefer a voice matching the selected language
    const selectedVoice =
      voices.find(
        (voice) =>
          voice.lang.toLowerCase() === locale.toLowerCase()
      ) ||
      voices.find(
        (voice) =>
          voice.lang.toLowerCase().startsWith(selectedLanguage)
      );

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.onerror = () => {
      setError(
        "Speech playback failed. Check whether your browser has a voice for this language."
      );
    };

    window.speechSynthesis.speak(utterance);
  }

  // Stop speaking
  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  // Send text to local Gemma AI
  async function sendMessage(
    event?: FormEvent,
    suggestion?: string
  ) {
    event?.preventDefault();

    const message = (suggestion ?? input).trim();

    if (!message || busy || voiceBusy || recording) return;

    setInput("");
    setError("");

    setMessages((current) => [
      ...current,
      { role: "user", text: message },
    ]);

    setBusy(true);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          language,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Could not get an AI response."
        );
      }

      if (!result.reply) {
        throw new Error("The AI returned an empty response.");
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", text: result.reply },
      ]);

      speakText(result.reply, language);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  }

  // Start microphone recording
  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone access is not supported by this browser.");
      return;
    }

    try {
      setError("");
      stopSpeaking();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ];

      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError("Microphone recording failed. Please try again.");
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.onstop = async () => {
        setRecording(false);
        setVoiceBusy(true);

        try {
          const audioBlob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          });

          if (audioBlob.size === 0) {
            throw new Error("No audio recorded. Please try again.");
          }

          const extension = recorder.mimeType.includes("mp4")
            ? "mp4"
            : recorder.mimeType.includes("ogg")
              ? "ogg"
              : "webm";

          const formData = new FormData();

          formData.append(
            "audio",
            audioBlob,
            `question.${extension}`
          );

          formData.append("language", language);

          const response = await fetch(`${API_URL}/voice`, {
            method: "POST",
            body: formData,
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              result.detail || "Voice processing failed."
            );
          }

          if (!result.question || !result.reply) {
            throw new Error("The voice response was incomplete.");
          }

          setMessages((current) => [
            ...current,
            {
              role: "user",
              text: result.question,
            },
            {
              role: "assistant",
              text: result.reply,
            },
          ]);

          // Speak the answer using the selected language
          speakText(result.reply, language);

        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not process your voice."
          );
        } finally {
          stream.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          setVoiceBusy(false);
        }
      };

      recorder.start();
      setRecording(true);

    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;

      setError(
        err instanceof Error
          ? err.message
          : "Please allow microphone access."
      );
    }
  }

  // Stop microphone recording
  function stopRecording() {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }

  // Change language and stop old speech
  function changeLanguage(nextLanguage: Language) {
    stopSpeaking();
    setLanguage(nextLanguage);
    setError("");
  }

  return (
    <AppShell
      title={
        language === "hi"
          ? "आपकी देखभाल के लिए सही अगला कदम"
          : language === "bn"
            ? "আপনার যত্নের পরবর্তী পদক্ষেপ"
            : "Find a helpful next step"
      }
      subtitle={
        language === "hi"
          ? "हिंदी, अंग्रेज़ी या बंगाली में बात करें।"
          : language === "bn"
            ? "বাংলা, হিন্দি বা ইংরেজিতে কথা বলুন।"
            : "Talk in English, Hindi or Bengali."
      }
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">

        {/* Main assistant */}
        <section className="overflow-hidden rounded-[22px] border border-line bg-white shadow-card">

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-forest">
                <Bot size={19} />
              </span>

              <div>
                <p className="text-[13px] font-semibold text-ink">
                  AarogyaPath care guide
                </p>
                <p className="mt-0.5 text-[10px] text-muted">
                  General healthcare information
                </p>
              </div>
            </div>

            {/* Language selector */}
            <div className="flex rounded-lg bg-[#f2f6f3] p-1">
              {(["en", "hi", "bn"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => changeLanguage(value)}
                  className={`rounded-md px-3 py-2 text-[10px] font-semibold ${
                    language === value
                      ? "bg-white text-forest shadow-sm"
                      : "text-muted"
                  }`}
                >
                  {languageNames[value]}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex min-h-[420px] flex-col gap-4 bg-[#fbfcfb] p-5 md:p-6">

            {/* Opening message */}
            <div className="flex max-w-[90%] gap-3">
              <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mint text-forest">
                <Sparkles size={14} />
              </span>

              <div className="rounded-2xl rounded-tl-md border border-line bg-white px-4 py-3 text-[12px] leading-relaxed text-[#4f625b]">
                {opening[language]}
              </div>
            </div>

            {/* Conversation */}
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex max-w-[90%] gap-3 ${
                  message.role === "user"
                    ? "ml-auto flex-row-reverse"
                    : ""
                }`}
              >
                <span
                  className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    message.role === "user"
                      ? "bg-[#eaf0fb] text-[#5b78aa]"
                      : "bg-mint text-forest"
                  }`}
                >
                  {message.role === "user" ? (
                    <UserRound size={14} />
                  ) : (
                    <Bot size={14} />
                  )}
                </span>

                <div
                  className={`rounded-2xl px-4 py-3 text-[12px] leading-relaxed ${
                    message.role === "user"
                      ? "rounded-tr-md bg-forest text-white"
                      : "rounded-tl-md border border-line bg-white text-[#4f625b]"
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}

            {(busy || voiceBusy) && (
              <div className="flex items-center gap-2 pl-10 text-[11px] text-muted">
                <LoaderCircle size={14} className="animate-spin" />
                {voiceBusy
                  ? "Processing your voice..."
                  : "Preparing your answer..."}
              </div>
            )}
          </div>

          {/* Input section */}
          <div className="border-t border-line bg-white p-4 md:p-5">

            {error && (
              <p
                role="alert"
                className="mb-3 text-[11px] text-red-600"
              >
                {error}
              </p>
            )}

            <form
              onSubmit={sendMessage}
              className="flex items-center gap-2 rounded-xl border border-[#dfe8e2] bg-white p-1.5 focus-within:border-forest"
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                maxLength={2000}
                aria-label="Describe your concern"
                placeholder={
                  language === "hi"
                    ? "अपनी परेशानी लिखें..."
                    : language === "bn"
                      ? "আপনার সমস্যাটি লিখুন..."
                      : "Type your question..."
                }
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[12px] text-ink outline-none placeholder:text-[#9aa7a1]"
              />

              {/* Microphone */}
              <button
                type="button"
                onClick={recording ? stopRecording : startRecording}
                disabled={busy || voiceBusy}
                title={recording ? "Stop recording" : "Start recording"}
                aria-label={recording ? "Stop recording" : "Start recording"}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white ${
                  recording
                    ? "bg-red-600"
                    : "bg-forest hover:bg-[#185c47]"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {recording ? <Square size={17} /> : <Mic size={18} />}
              </button>

              {/* Send */}
              <button
                type="submit"
                disabled={!input.trim() || busy || voiceBusy || recording}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-forest text-white hover:bg-[#185c47] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            </form>

            {/* Voice controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[10px] text-muted">
                {recording
                  ? "Recording... Tap stop when you finish."
                  : voiceBusy
                    ? "Listening and preparing your answer..."
                    : "Tap the microphone to speak."}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (soundEnabled) stopSpeaking();
                  setSoundEnabled((current) => !current);
                }}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-medium text-forest hover:bg-[#f2f6f3]"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 size={14} />
                    Voice on
                  </>
                ) : (
                  <>
                    <VolumeX size={14} />
                    Voice off
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 text-[9px] text-muted">
              For severe or urgent symptoms, call 112 or seek emergency care.
              This assistant does not diagnose or prescribe medicines.
            </p>
          </div>
        </section>

        {/* Sidebar */}
        <aside className="space-y-4">

          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <p className="text-[12px] font-semibold text-ink">
              {language === "hi"
                ? "शुरुआत के लिए"
                : language === "bn"
                  ? "শুরু করার জন্য"
                  : "Not sure where to start?"}
            </p>

            <p className="mt-1 text-[10px] text-muted">
              {language === "hi"
                ? "इनमें से कोई सवाल पूछें"
                : language === "bn"
                  ? "এই প্রশ্নগুলির একটি চেষ্টা করুন"
                  : "Try one of these questions"}
            </p>

            <div className="mt-4 flex flex-col gap-2">
              {prompts[language].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={busy || voiceBusy || recording}
                  onClick={() => void sendMessage(undefined, prompt)}
                  className="rounded-xl border border-line px-3 py-2.5 text-left text-[10px] leading-relaxed text-[#53665f] hover:border-[#c5dace] hover:bg-[#f8faf8] disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#f1e4d7] bg-[#fffaf4] p-4">
            <p className="text-[11px] font-semibold text-[#875d3e]">
              Healthcare reminder
            </p>

            <p className="mt-1.5 text-[10px] leading-relaxed text-[#8b7867]">
              This assistant provides general information. Always consult
              a qualified healthcare professional for medical advice.
            </p>
          </div>

        </aside>
      </div>
    </AppShell>
  );
}

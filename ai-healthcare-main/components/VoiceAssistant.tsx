
"use client";

import { useRef, useState } from "react";

type VoiceResponse = {
  language: string;
  question: string;
  reply: string;
};

export default function VoiceAssistant() {
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function startRecording() {
    try {
      setError("");
      setQuestion("");
      setReply("");

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );

      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        if (!blob.size) {
          setError("No audio was recorded. Please try again.");
          return;
        }

        await sendAudio(blob);
      };

      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone permission denied or microphone unavailable.");
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") {
      setRecording(false);
      recorderRef.current.stop();
    }
  }

  async function sendAudio(blob: Blob) {
    setLoading(true);
    setError("");

    try {
      const formData = new FormData();

      formData.append("audio", blob, "recording.webm");

      const response = await fetch(
        "http://127.0.0.1:8000/voice",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Voice request failed.");
      }

      const result = data as VoiceResponse;

      setQuestion(result.question);
      setReply(result.reply);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to AarogyaPath AI."
      );
    } finally {
      setLoading(false);
    }
  }

  function speakAnswer() {
    if (!reply || !("speechSynthesis" in window)) {
      setError("Speech output is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(reply);

    const languageCodes: Record<string, string> = {
      Hindi: "hi-IN",
      English: "en-IN",
      Bengali: "bn-IN",
      Tamil: "ta-IN",
      Telugu: "te-IN",
      Marathi: "mr-IN",
      Gujarati: "gu-IN",
      Kannada: "kn-IN",
      Malayalam: "ml-IN",
      Punjabi: "pa-IN",
      Urdu: "ur-IN",
      Odia: "or-IN",
      Assamese: "as-IN",
    };

    const detectedLanguage =
      question.match(/[\u0900-\u097F]/) ? "Hindi" : "English";

    utterance.lang = languageCodes[detectedLanguage];
    utterance.rate = 0.9;

    window.speechSynthesis.speak(utterance);
  }

  return (
    <section className="mx-auto w-full max-w-xl rounded-2xl border bg-white p-6 shadow-lg">
      <div className="mb-5 text-center">
        <h2 className="text-2xl font-bold text-gray-900">
          AarogyaPath AI Assistant
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Speak your healthcare question and get an AI response.
        </p>
      </div>

      <div className="flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={recording ? stopRecording : startRecording}
          disabled={loading}
          className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl text-white shadow-md transition ${
            recording
              ? "animate-pulse bg-red-600"
              : "bg-blue-600 hover:bg-blue-700"
          } disabled:cursor-not-allowed disabled:opacity-50`}
          aria-label={recording ? "Stop recording" : "Start recording"}
        >
          {recording ? "■" : "🎙️"}
        </button>

        <p className="text-sm font-medium text-gray-700">
          {recording
            ? "Recording... Tap to stop"
            : loading
              ? "AarogyaPath is thinking..."
              : "Tap the microphone to speak"}
        </p>
      </div>

      {question && (
        <div className="mt-6 rounded-xl bg-blue-50 p-4">
          <h3 className="font-semibold text-blue-900">Your question</h3>
          <p className="mt-2 text-gray-800">{question}</p>
        </div>
      )}

      {reply && (
        <div className="mt-4 rounded-xl bg-green-50 p-4">
          <h3 className="font-semibold text-green-900">
            AarogyaPath response
          </h3>

          <p className="mt-2 whitespace-pre-wrap text-gray-800">
            {reply}
          </p>

          <button
            type="button"
            onClick={speakAnswer}
            className="mt-4 rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
          >
            🔊 Listen to answer
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-center text-sm text-red-600">
          {error}
        </p>
      )}

      <p className="mt-5 text-center text-xs text-gray-500">
        General healthcare information only. Not a replacement for medical care.
      </p>
    </section>
  );
}

"use client";

import { ChangeEvent, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { extractReportText } from "@/lib/report-extract";
import type { Language } from "@/lib/ai";
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
  Upload,
} from "lucide-react";

type ReportSummary = { summary: string; source: "gemini" | "openai" | "groq" | "local" };

export default function ReportReaderPage() {
  const [language, setLanguage] = useState<Language>("en");
  const [fileName, setFileName] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setSummary(null);
    setExtractedText("");
    setFileName(file.name);
    if (file.size > 10 * 1024 * 1024) {
      setError("Choose a report smaller than 10 MB.");
      return;
    }
    setBusy(true);
    try {
      const text = await extractReportText(file, setProgress);
      if (!text.trim()) throw new Error("No readable text was found in the report.");
      setExtractedText(text);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The report could not be read. Try a clearer image or a text-based PDF.",
      );
      setFileName("");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function summarize() {
    if (!extractedText || busy) return;
    setBusy(true);
    setError("");
    setProgress("Preparing a plain-language summary…");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: extractedText, language }),
      });
      const result = (await response.json()) as ReportSummary | { error: string };
      if (!response.ok || "error" in result) {
        throw new Error("error" in result ? result.error : "Summary could not be generated.");
      }
      setSummary(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Summary could not be generated. Please try again.",
      );
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  return (
    <AppShell
      title="Make your report easier to understand."
      subtitle="Extract text from a report on this device, then get a plain-language summary in English or Hindi."
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
        <section className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Upload a medical report</h2>
              <p className="mt-1 text-[10px] text-muted">PDF or image · up to 10 MB and 20 pages</p>
            </div>
            <div className="flex rounded-lg bg-[#f2f6f3] p-1">
              {(["en", "hi"] as const).map((value) => (
                <button key={value} onClick={() => setLanguage(value)} className={`rounded-md px-3 py-1.5 text-[9px] font-semibold ${language === value ? "bg-white text-forest shadow-sm" : "text-muted"}`}>
                  {value === "en" ? "English" : "हिन्दी"}
                </button>
              ))}
            </div>
          </div>

          <label className="mt-5 flex min-h-[190px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#bdcfc3] bg-[#f8fbf8] px-5 text-center transition hover:border-forest hover:bg-[#f4f9f5]">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-mint text-forest"><Upload size={19} /></span>
            <span className="mt-3 text-[12px] font-semibold text-ink">{fileName || "Choose a report to get started"}</span>
            <span className="mt-1 text-[10px] text-muted">PDF, PNG, JPEG, or WebP</span>
            <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={onFileSelected} className="sr-only" />
          </label>

          {busy && <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#f3f8f5] px-3 py-2.5 text-[10px] text-forest"><LoaderCircle size={14} className="animate-spin" /> {progress}</div>}
          {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-[10px] text-red-700"><AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}</p>}

          {extractedText && !busy && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-[11px] font-semibold text-ink"><FileText size={14} className="text-forest" /> Extracted text</h3>
                <span className="text-[9px] text-muted">{extractedText.length.toLocaleString()} characters</span>
              </div>
              <textarea readOnly value={extractedText} rows={8} className="w-full resize-y rounded-xl border border-line bg-[#fbfcfb] p-3 text-[10px] leading-relaxed text-[#52645d] outline-none" />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[9px] text-muted">Review the extracted text before requesting a summary.</p>
                <button onClick={() => void summarize()} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-[10px] font-semibold text-white hover:bg-[#185c47] disabled:opacity-50"><Sparkles size={14} /> Summarize report</button>
              </div>
            </div>
          )}

          {summary && (
            <div className="mt-5 rounded-2xl border border-[#dce9df] bg-[#f7fbf8] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[12px] font-semibold text-ink"><CheckCircle2 size={15} className="text-forest" /> Plain-language summary</h3>
                <span className="rounded-full bg-white px-2.5 py-1 text-[8px] font-medium text-muted">Source: {summary.source}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[10px] leading-relaxed text-[#52645d]">{summary.summary}</p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-[22px] border border-[#dce9df] bg-[#f5f9f6] p-5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-forest"><LockKeyhole size={15} /> Privacy, by design</div>
            <ul className="mt-3 space-y-2.5 text-[10px] leading-relaxed text-[#607168]">
              <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-forest" /> Your selected file is processed in this browser and is not saved by AarogyaPath.</li>
              <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-forest" /> The extracted text is sent to this app’s summary endpoint only after you press “Summarize”.</li>
              <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-forest" /> If you configure a hosted AI provider, report text is sent to that provider for processing.</li>
              <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-forest" /> OCR may load its public language model from Tesseract.js CDN; report pixels stay in your browser.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-[#f1e4d7] bg-[#fffaf4] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#875d3e]"><FileImage size={14} /> Important to know</div>
            <p className="mt-2 text-[9px] leading-relaxed text-[#8b7867]">Automated text extraction and summaries can miss or misread findings. They do not interpret your health, provide a diagnosis, or replace a clinician. Review the original report with your care team.</p>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

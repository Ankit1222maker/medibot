export type Language = "en" | "hi";
export type AIProvider = "gemini" | "openai" | "groq";

export interface TriageResult {
  reply: string;
  specialties: string[];
  source: "gemini" | "openai" | "groq" | "local";
}

const specialtySignals: Array<{ specialty: string; signals: string[] }> = [
  {
    specialty: "Cardiology",
    signals: ["chest pain", "palpitation", "heart", "सीने में दर्द", "धड़कन"],
  },
  {
    specialty: "Endocrinology",
    signals: ["diabetes", "blood sugar", "thyroid", "मधुमेह", "शुगर", "थायरॉइड"],
  },
  {
    specialty: "Orthopaedics",
    signals: ["joint", "knee", "back pain", "bone", "जोड़", "घुटने", "कमर दर्द"],
  },
  {
    specialty: "Ophthalmology",
    signals: ["eye", "vision", "blurred", "आंख", "नज़र"],
  },
  {
    specialty: "Obstetrics & Gynaecology",
    signals: ["pregnan", "period", "menstrual", "गर्भावस्था", "मासिक धर्म"],
  },
  {
    specialty: "Dermatology",
    signals: ["skin", "rash", "itch", "त्वचा", "खुजली", "दाने"],
  },
  {
    specialty: "Gastroenterology",
    signals: ["stomach", "abdominal", "digestion", "पेट दर्द", "पाचन"],
  },
  {
    specialty: "Neurology",
    signals: ["headache", "migraine", "numbness", "सिरदर्द", "सुन्न"],
  },
];

function findSpecialties(symptoms: string): string[] {
  const normalized = symptoms.toLocaleLowerCase();
  const matched = specialtySignals
    .filter(({ signals }) =>
      signals.some((signal) => normalized.includes(signal.toLocaleLowerCase())),
    )
    .map(({ specialty }) => specialty);
  return matched.length > 0 ? matched.slice(0, 3) : ["General Medicine"];
}

function localTriage(symptoms: string, specialties: string[], language: Language) {
  const urgentSignals = [
    "chest pain",
    "difficulty breathing",
    "can't breathe",
    "severe bleeding",
    "unconscious",
    "सीने में दर्द",
    "सांस लेने में तकलीफ",
    "बेहोश",
    "बहुत खून",
  ];
  const needsUrgentCare = urgentSignals.some((signal) =>
    symptoms.toLocaleLowerCase().includes(signal.toLocaleLowerCase()),
  );
  if (language === "hi") {
    const urgent = needsUrgentCare
      ? "आपके बताए लक्षणों में आपात स्थिति का संकेत हो सकता है। कृपया अभी नज़दीकी आपातकालीन सेवा से संपर्क करें या 112 पर कॉल करें।"
      : `आपके बताए लक्षणों के आधार पर ${specialties.join(" या ")} से परामर्श लेना एक उचित अगला कदम हो सकता है।`;
    return `${urgent} यह केवल सामान्य मार्गदर्शन है, निदान नहीं। सही मूल्यांकन के लिए पंजीकृत चिकित्सक से बात करें।`;
  }
  const urgent = needsUrgentCare
    ? "The symptoms you described may indicate an emergency. Please contact the nearest emergency service now or call 112."
    : `Based on the symptoms you shared, consulting ${specialties.join(" or ")} may be a reasonable next step.`;
  return `${urgent} This is general navigation, not a diagnosis. Please speak with a registered clinician for an assessment.`;
}

async function requestProvider(
  prompt: string,
): Promise<{ text: string; provider: AIProvider } | null> {
  const provider = process.env.AI_PROVIDER as AIProvider | undefined;
  if (!provider || !["gemini", "openai", "groq"].includes(provider)) return null;

  const system =
    "You are a cautious healthcare navigation assistant, not a doctor. Never diagnose, prescribe, or recommend changing medication. Give general next-step guidance only, encourage a qualified clinician, and direct emergency symptoms to immediate local emergency care. Keep the answer concise.";
  const model = process.env.AI_MODEL;
  let endpoint: string;
  let headers: Record<string, string>;
  let body: Record<string, unknown>;

  if (provider === "gemini") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY is required for the Gemini provider");
    endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model || "gemini-2.0-flash"}:generateContent?key=${encodeURIComponent(key)}`;
    headers = { "Content-Type": "application/json" };
    body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ parts: [{ text: prompt }] }],
    };
  } else {
    const key = provider === "openai" ? process.env.OPENAI_API_KEY : process.env.GROQ_API_KEY;
    if (!key) throw new Error(`${provider.toUpperCase()}_API_KEY is required`);
    endpoint =
      provider === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : "https://api.groq.com/openai/v1/chat/completions";
    headers = {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    };
    body = {
      model: model || (provider === "openai" ? "gpt-4o-mini" : "llama-3.3-70b-versatile"),
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
    };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    throw new Error(`${provider} returned HTTP ${response.status}`);
  }
  const payload: unknown = await response.json();
  let text: unknown;
  if (provider === "gemini") {
    const result = payload as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    text = result.candidates?.[0]?.content?.parts?.[0]?.text;
  } else {
    const result = payload as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    text = result.choices?.[0]?.message?.content;
  }
  if (typeof text !== "string" || !text.trim()) {
    throw new Error(`${provider} returned an empty response`);
  }
  return { text: text.trim(), provider };
}

export async function triageSymptoms(
  symptoms: string,
  language: Language = "en",
): Promise<TriageResult> {
  const specialties = findSpecialties(symptoms);
  const fallback = localTriage(symptoms, specialties, language);
  try {
    const result = await requestProvider(
      `Respond in ${language === "hi" ? "Hindi" : "English"}. The person describes: "${symptoms}". Relevant specialties to mention: ${specialties.join(", ")}. Give general care-navigation guidance, not a diagnosis.`,
    );
    return result
      ? { reply: result.text, specialties, source: result.provider }
      : { reply: fallback, specialties, source: "local" };
  } catch (error) {
    console.error(
      "AI provider unavailable; using local triage fallback:",
      error instanceof Error ? error.message : "unknown provider error",
    );
    return { reply: fallback, specialties, source: "local" };
  }
}

export async function summarizeMedicalReport(
  reportText: string,
  language: Language = "en",
): Promise<{ summary: string; source: TriageResult["source"] }> {
  const clipped = reportText.slice(0, 12_000);
  const localSummary =
    language === "hi"
      ? `रिपोर्ट से निकाला गया पाठ (${clipped.length} अक्षर)। मुख्य निष्कर्ष: ${clipped.slice(0, 900)}${clipped.length > 900 ? "…" : ""}\n\nयह स्वतः तैयार सारांश है, चिकित्सा व्याख्या नहीं। रिपोर्ट पर अपने चिकित्सक से चर्चा करें।`
      : `Text extracted from the report (${clipped.length} characters). Key excerpt: ${clipped.slice(0, 900)}${clipped.length > 900 ? "…" : ""}\n\nThis is an automated summary, not a medical interpretation. Please review the report with your clinician.`;
  try {
    const result = await requestProvider(
      `Summarize this medical report in ${language === "hi" ? "Hindi" : "English"} using plain language. Do not diagnose, prescribe, or infer missing facts. State that findings need clinician interpretation.\n\n${clipped}`,
    );
    return result
      ? { summary: result.text, source: result.provider }
      : { summary: localSummary, source: "local" };
  } catch (error) {
    console.error(
      "AI report summary unavailable; using local excerpt:",
      error instanceof Error ? error.message : "unknown provider error",
    );
    return { summary: localSummary, source: "local" };
  }
}

"use client";

type ProgressCallback = (message: string) => void;

const maximumPages = 20;
const maximumTextLength = 50_000;

async function createOcrWorker(onProgress: ProgressCallback) {
  const { createWorker } = await import("tesseract.js");
  onProgress("Preparing English and Hindi OCR…");
  return createWorker("eng+hin");
}

export async function extractReportText(
  file: File,
  onProgress: ProgressCallback,
): Promise<string> {
  const supportedImage = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
  if (supportedImage) {
    const worker = await createOcrWorker(onProgress);
    try {
      onProgress("Reading text from the image…");
      const { data } = await worker.recognize(file);
      return data.text.trim().slice(0, maximumTextLength);
    } finally {
      await worker.terminate();
    }
  }
  if (file.type !== "application/pdf") {
    throw new Error("Choose a PDF, PNG, JPEG, or WebP report.");
  }

  onProgress("Opening the PDF in your browser…");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
  }).promise;
  if (pdf.numPages > maximumPages) {
    await pdf.destroy();
    throw new Error(`PDFs are limited to ${maximumPages} pages for this demo.`);
  }

  const pageTexts: string[] = [];
  let ocrWorker: Awaited<ReturnType<typeof createOcrWorker>> | undefined;
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      onProgress(`Reading PDF page ${pageNumber} of ${pdf.numPages}…`);
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .trim();

      if (text) {
        pageTexts.push(text);
      } else {
        ocrWorker ??= await createOcrWorker(onProgress);
        const viewport = page.getViewport({ scale: 1.6 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Your browser could not prepare the PDF page for OCR.");
        await page.render({ canvasContext: context, viewport }).promise;
        const { data } = await ocrWorker.recognize(canvas);
        pageTexts.push(data.text.trim());
      }

      if (pageTexts.join("\n").length > maximumTextLength) break;
    }
  } finally {
    if (ocrWorker) await ocrWorker.terminate();
    await pdf.destroy();
  }

  const result = pageTexts.join("\n\n").slice(0, maximumTextLength);
  if (!result) {
    throw new Error("No readable text was found in the report.");
  }
  return result;
}

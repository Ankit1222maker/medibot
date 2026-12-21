# AarogyaPath

AarogyaPath is a local-first healthcare navigator prototype for India. It brings
care-pathway guidance, indicative treatment costs, facility and doctor
discovery, comparisons, and personal planning into one responsive application.
The bundled directory and pricing data are synthetic and intended for demos.

## Run locally

**Requirements:** Node.js 22.5+ and npm.

```bash
npm install
npm run db:seed     # optional; the application also initializes the database on first API use
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No hosted database or AI
credentials are required. The assistant and report summarizer use deterministic
local fallbacks when no provider is configured.

```bash
npm run typecheck
npm run build
npm run start
```

## Deploy on Railway

1. Push this repository to GitHub and create a Railway project from the
   `asitos/ai-healthcare` repository.
2. Deploy it as a Node.js service. Use `npm run build` as the build command and
   `npm run start` as the start command. The project requires Node.js 22.5 or
   newer.
3. Add a Railway volume to the service, mounted at `/data`, then set
   `DATABASE_PATH=/data/aarogyapath.db` in the service variables. The app creates
   and seeds the SQLite database on first use. Keep a single service replica:
   SQLite and a Railway volume are not configured here for shared multi-instance
   writes.
4. Set `ADMIN_API_KEY` to a long, unique secret before making the service
   public. Enter the same key on `/admin` when making administrator changes.
   Add optional AI provider variables and `GOOGLE_CLOUD_SPEECH_API_KEY` only if
   you have configured those services.
5. Redeploy, then verify the site and `/api/healthcare`. Railway provides the
   public domain from the service's **Networking** settings.

The database will persist across deployments only while the volume remains
attached. Back it up before removing or replacing the volume. This prototype
has no user accounts; do not enter real patient information.

To try a hosted model, copy `.env.example` to `.env.local` and set
`AI_PROVIDER` to `gemini`, `openai`, or `groq`, with the corresponding API key.
`AI_MODEL` optionally overrides the provider's default model. Never commit
`.env.local`. When a hosted provider is configured, symptom and report text sent
for assistance is processed by that provider; review its data-handling terms.

### Optional Google Cloud voice (STT + TTS)

The floating assistant works with built-in browser speech by default. To enable
Google Cloud speech as an opt-in alternative:

1. Create a Google Cloud project and enable **Cloud Speech-to-Text API** and
   **Cloud Text-to-Speech API**.
2. Configure billing, then create an API key restricted to those two APIs (and
   to your server IPs when your hosting setup supports it).
3. Add `GOOGLE_CLOUD_SPEECH_API_KEY=...` to `.env.local`. Keep it server-side:
   never add a `NEXT_PUBLIC_` prefix or put it in client code.
4. Restart `npm run dev`, open the floating assistant, and select the Google
   Cloud voice consent checkbox. Recording stops at 30 seconds; recognized text
   is placed in the input for review before sending.

The integration uses Google Speech-to-Text V1 with `en-IN`/`hi-IN`, and
`en-IN-Standard-A` / `hi-IN-Standard-A` for TTS. Google's current pricing pages
list up to **60 minutes/month** free for Speech-to-Text and **4 million
characters/month** for Standard TTS voices. TTS requires billing to be enabled;
usage above free allowances is billable. Free quotas and pricing can change:
configure API quotas and billing alerts in Google Cloud, and review the current
[STT pricing](https://cloud.google.com/speech-to-text/pricing) and
[TTS pricing](https://cloud.google.com/text-to-speech/pricing) before use.

## Application areas

- **Patient overview** at `/patient`: links to each care tool.
- **Care assistant** at `/patient/assistant`: English/Hindi symptom navigation,
  specialty suggestions, emergency escalation, and an explicit no-diagnosis
  disclaimer.
- **Floating voice assistant**: available at the bottom-right on every route.
  It uses browser `SpeechRecognition`/`webkitSpeechRecognition` with `en-IN` or
  `hi-IN`, and reads replies using the browser's system voice when available.
  Unsupported browsers retain the text chat.
- **Cost estimator** at `/patient/estimator`: itemized consultation,
  diagnostics, procedure, medicines, and follow-up ranges. Estimates vary by
  city tier, facility category, room type, and optional facility adjustment.
- **Discovery** at `/patient/discovery`: hospitals and doctors with city,
  specialty, category, service, estimated-cost, and optional location filters;
  list and OpenStreetMap views are available.
- **Comparison** at `/patient/compare`: side-by-side cost, service, availability,
  and rating information, with a transparent recommendation score.
- **Care planner** at `/patient/planner`: budgets, logged consultation/test/
  medicine/procedure expenses, appointment dates, and a consent-based profile
  kept only in the current browser's local storage.
- **Report reader** at `/patient/reports`: in-browser PDF text extraction and
  English/Hindi OCR for PDFs or images, followed by a plain-language summary.
- **Emergency finder** at `/patient/emergency`: city facility directory, map,
  directions, device-location sorting, and a direct `tel:112` action.
- **Healthcare administrator** at `/admin`: facility settings at
  `/admin/pricing` for indicative pricing adjustments, services, and availability.

## Architecture and data

```text
Next.js App Router UI
        │
        ├── REST route handlers (app/api)
        │      ├── AI provider adapter + local fallback (lib/ai.ts)
        │      ├── estimate / discovery / comparison domain logic (lib/healthcare.ts)
        │      └── local SQLite access (lib/database.ts)
        │
        └── Synthetic seed catalogue (data/healthcare.json)
                 └── SQLite schema (data/schema.sql)
```

The seed catalogue covers Bhopal, Gwalior, Indore, Jaipur, Lucknow, Sehore, and
Datia, including hospitals, doctors, specialties, services, treatments, and
component base prices. The schema and repeatable seed command use Node's
`node:sqlite`; the generated `data/aarogyapath.db` is ignored by Git. The JSON
catalogue is the source for seed data; administrator overrides and care plans
are stored in SQLite.

The cost model uses synthetic baseline ranges and transparent tier/category/
room multipliers. It is inspired by the *structure* of public package-rate
programs such as CGHS and Ayushman Bharat; it does not contain official tariff
tables, validate scheme eligibility, or promise a provider's price. Facility
ratings, availability, coordinates, services, and provider profiles are also
demonstration data.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/healthcare` | City and treatment catalogue |
| `GET` | `/api/facilities` | Filter facilities by city, specialty, or category |
| `GET` | `/api/doctors` | Filter doctors by city, specialty, or category |
| `POST` | `/api/estimate` | Calculate an itemized indicative range |
| `GET` | `/api/compare` | Rank facilities for a treatment and city |
| `GET`, `POST`, `PATCH` | `/api/plans` | List, create, and update budgets/reminder dates |
| `GET`, `POST` | `/api/plans/:id/expenses` | List and log plan expenses |
| `POST` | `/api/assistant` | English/Hindi care navigation |
| `POST` | `/api/reports` | Summarize extracted report text |
| `GET` | `/api/speech/config` | Report whether Google Cloud speech is configured |
| `POST` | `/api/speech/transcribe` | Transcribe a short English/Hindi WebM recording |
| `POST` | `/api/speech/synthesize` | Return English/Hindi MP3 speech |
| `GET` | `/api/emergency` | City emergency-facility directory |
| `GET`, `PATCH` | `/api/admin/pricing` | Read or update facility pricing adjustment |
| `GET`, `PATCH` | `/api/admin/facilities` | Read or update services and availability |

Administrator writes work without a key in local development. In production,
set `ADMIN_API_KEY`; the admin page sends it as a bearer token. This shared-key
demo guard is not a substitute for user identity, role-based access control,
audit trails, rate limiting, or CSRF protections. Do not expose this prototype
as a public healthcare service without adding those controls and a deployment-
grade database with backups.

## Privacy and safety

- AarogyaPath provides healthcare navigation, not medical diagnosis, treatment,
  prescriptions, or emergency response. Consult a qualified clinician; call
  **112** for an emergency.
- Report files are read in the browser and are not uploaded or stored by the
  app. Extracted text is sent to `/api/reports` only after the user asks for a
  summary. If a hosted AI provider is configured, that text is forwarded to it.
- Tesseract.js may fetch OCR worker/language assets from its public CDN. Image
  contents are processed in the browser; OCR quality depends on scan clarity
  and language.
- Browser speech recognition support and voice quality vary. The browser may
  process microphone audio using its own speech service; AarogyaPath does not
  send the audio to its API. For a production deployment needing consistent
  Hindi/English quality and explicit provider controls, the optional Google
  Cloud integration sends microphone audio and spoken reply text to Google
  only after the user opts in. Obtain explicit consent before recording.
- Speech endpoints have short recording/input limits and a per-process
  best-effort rate limit. Add durable per-user/edge rate limits and monitor
  provider quotas before exposing them publicly; Google free tier is not a hard
  spending cap.
- The optional health profile is saved only in browser local storage after
  consent. It is not sent to the server and can be cleared from the planner.
- This demo has no patient accounts or per-user authorization. Server-side care
  plans and expense records are shared by the local app instance; never enter
  real patient or identifiable health information. Add authentication,
  authorization, encryption, and India-specific privacy/compliance controls
  before using any real health data.
- Location access is optional and requested only after the user selects the
  location action. Facility map tiles are served by OpenStreetMap; directions
  open Google Maps.
- Cost ranges and facility listings are synthetic. Confirm clinical suitability,
  availability, and final charges directly with a provider.

The browser implementation uses the [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API).
For hosted alternatives, see the current Google Cloud
[Speech-to-Text language list](https://cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages)
and [Text-to-Speech voice list](https://cloud.google.com/text-to-speech/docs/voices).

## Reference adaptation

The implementation was informed by the reference projects' discovery data
patterns, geolocation/map ideas, multilingual assistant, document processing,
and privacy-oriented profiles. The code, UI, seed records, and data model here
were written as one cohesive application; the ignored `references/` directory
is not part of this repository's commits.

import { getCities, getTreatments } from "@/lib/healthcare";

export const runtime = "nodejs";

export async function GET() {
  return Response.json({ cities: getCities(), treatments: getTreatments() });
}

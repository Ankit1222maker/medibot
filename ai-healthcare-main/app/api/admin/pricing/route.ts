import { getDatabase } from "@/lib/database";
import { getPricingMultiplier, setPricingMultiplier } from "@/lib/healthcare";
import { requireAdminKey } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function GET() {
  const db = getDatabase();
  const entries = db
    .prepare(
      `SELECT p.hospital_id AS hospitalId, h.name AS hospitalName,
              p.treatment_id AS treatmentId, t.name AS treatmentName,
              p.multiplier, p.updated_at AS updatedAt
       FROM pricing_overrides p
       JOIN hospitals h ON h.id = p.hospital_id
       JOIN treatments t ON t.id = p.treatment_id
       ORDER BY p.updated_at DESC`,
    )
    .all();
  return Response.json({ entries });
}

export async function PATCH(request: Request) {
  const unauthorized = requireAdminKey(request);
  if (unauthorized) return unauthorized;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { hospitalId, treatmentId, multiplier } = body;
  if (
    typeof hospitalId !== "string" ||
    typeof treatmentId !== "string" ||
    typeof multiplier !== "number" ||
    !Number.isFinite(multiplier) ||
    multiplier < 0.5 ||
    multiplier > 2
  ) {
    return Response.json({ error: "Choose a hospital, treatment, and multiplier from 0.5 to 2." }, { status: 400 });
  }
  const db = getDatabase();
  const hospitalExists = db
    .prepare("SELECT 1 AS found FROM hospitals WHERE id = ?")
    .get(hospitalId);
  const treatmentExists = db
    .prepare("SELECT 1 AS found FROM treatments WHERE id = ?")
    .get(treatmentId);
  if (!hospitalExists || !treatmentExists) {
    return Response.json({ error: "Hospital or treatment was not found." }, { status: 404 });
  }
  const entry = getPricingMultiplier(hospitalId, treatmentId);
  const updated = setPricingMultiplier(hospitalId, treatmentId, multiplier);
  return Response.json({ entry: { ...updated, created: !entry } });
}

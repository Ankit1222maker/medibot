import { getDatabase } from "@/lib/database";

export const runtime = "nodejs";

type DoctorRow = {
  id: string;
  name: string;
  specialty: string;
  experience: number;
  consultationFee: number;
  hospitalName: string;
  city: string;
  category: string;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clauses: string[] = [];
  const values: string[] = [];
  const city = searchParams.get("city");
  const specialty = searchParams.get("specialty");
  const category = searchParams.get("category");
  if (city) {
    clauses.push("h.city = ?");
    values.push(city);
  }
  if (specialty) {
    clauses.push("d.specialty = ?");
    values.push(specialty);
  }
  if (category) {
    clauses.push("h.category = ?");
    values.push(category);
  }
  const rows = getDatabase()
    .prepare(
      `SELECT d.id, d.name, d.specialty, d.experience,
              d.consultation_fee AS consultationFee,
              h.name AS hospitalName, h.city, h.category
       FROM doctors d JOIN hospitals h ON h.id = d.hospital_id
       ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
       ORDER BY d.experience DESC`,
    )
    .all(...values) as unknown as DoctorRow[];
  return Response.json({ doctors: rows });
}

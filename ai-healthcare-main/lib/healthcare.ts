import { getDatabase } from "@/lib/database";
import type {
  City,
  Hospital,
  HospitalCategory,
  RoomType,
  Treatment,
} from "@/lib/types";
import dataset from "@/data/healthcare.json";

type FacilityRow = Omit<Hospital, "specialties" | "services"> & {
  specialties: string;
  services: string;
  cityTier: City["tier"];
};

type TreatmentRow = {
  id: string;
  name: string;
  specialty: string;
  description: string;
  consultation: number;
  diagnostics: number;
  procedure: number;
  medicines: number;
  follow_up: number;
};

export interface EstimateLine {
  key: string;
  label: string;
  min: number;
  max: number;
}

export interface CostEstimate {
  treatment: string;
  city: string;
  tier: City["tier"];
  category: HospitalCategory;
  roomType: RoomType;
  min: number;
  max: number;
  confidence: number;
  lines: EstimateLine[];
  source: string;
}

export function listFacilities(filters: {
  city?: string;
  specialty?: string;
  category?: string;
} = {}): Array<Hospital & { cityTier: City["tier"] }> {
  const db = getDatabase();
  const clauses: string[] = [];
  const values: string[] = [];
  if (filters.city) {
    clauses.push("h.city = ?");
    values.push(filters.city);
  }
  if (filters.category) {
    clauses.push("h.category = ?");
    values.push(filters.category);
  }
  if (filters.specialty) {
    clauses.push("h.specialties LIKE ?");
    values.push(`%${filters.specialty}%`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT h.*, c.tier AS cityTier
       FROM hospitals h JOIN cities c ON c.name = h.city
       ${where} ORDER BY h.rating DESC`,
    )
    .all(...values) as unknown as FacilityRow[];
  return rows.map((row) => ({
    ...row,
    specialties: JSON.parse(row.specialties) as string[],
    services: JSON.parse(row.services) as string[],
  }));
}

export function getTreatment(id: string): Treatment | undefined {
  const row = getDatabase()
    .prepare("SELECT * FROM treatments WHERE id = ?")
    .get(id) as TreatmentRow | undefined;
  if (!row) return undefined;
  return {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    description: row.description,
    baseCosts: {
      consultation: row.consultation,
      diagnostics: row.diagnostics,
      procedure: row.procedure,
      medicines: row.medicines,
      followUp: row.follow_up,
    },
  };
}

export function getCities(): City[] {
  return dataset.cities.map((city) => ({
    ...city,
    tier: city.tier as City["tier"],
  }));
}

export function getTreatments(): Treatment[] {
  return dataset.treatments;
}

const categoryFactor: Record<HospitalCategory, number> = {
  Government: 0.48,
  Charitable: 0.72,
  "Mid-tier Private": 1,
  Corporate: 1.55,
};
const tierFactor: Record<City["tier"], number> = {
  "Tier 1": 1.35,
  "Tier 2": 1,
  "Tier 3": 0.82,
};
const roomFactor: Record<RoomType, number> = {
  General: 0.9,
  "Semi-private": 1,
  Private: 1.25,
};
const componentLabels = [
  ["consultation", "Consultation"],
  ["diagnostics", "Diagnostics"],
  ["procedure", "Procedure / treatment"],
  ["medicines", "Medicines"],
  ["followUp", "Follow-up"],
] as const;

export function estimateCost(input: {
  treatmentId: string;
  cityName: string;
  category: HospitalCategory;
  roomType: RoomType;
  hospitalId?: string;
}): CostEstimate | undefined {
  const treatment = getTreatment(input.treatmentId);
  const city = getCities().find((item) => item.name === input.cityName);
  if (!treatment || !city) return undefined;

  let override = 1;
  if (input.hospitalId) {
    const row = getDatabase()
      .prepare(
        "SELECT multiplier FROM pricing_overrides WHERE hospital_id = ? AND treatment_id = ?",
      )
      .get(input.hospitalId, input.treatmentId) as
      | { multiplier: number }
      | undefined;
    override = row?.multiplier ?? 1;
  }

  const factor =
    categoryFactor[input.category] * tierFactor[city.tier] * override;
  const uncertainty =
    input.category === "Government" ? 0.18 : input.category === "Corporate" ? 0.28 : 0.23;
  const lines = componentLabels.map(([key, label]) => {
    const base = treatment.baseCosts[key];
    const room = key === "procedure" ? roomFactor[input.roomType] : 1;
    const expected = base * factor * room;
    return {
      key,
      label,
      min: Math.round((expected * (1 - uncertainty)) / 50) * 50,
      max: Math.round((expected * (1 + uncertainty)) / 50) * 50,
    };
  });
  return {
    treatment: treatment.name,
    city: city.name,
    tier: city.tier,
    category: input.category,
    roomType: input.roomType,
    min: lines.reduce((sum, line) => sum + line.min, 0),
    max: lines.reduce((sum, line) => sum + line.max, 0),
    confidence: input.category === "Government" ? 76 : 68,
    lines,
    source: "Synthetic indicative rates inspired by CGHS and Ayushman Bharat package structures; not official quotations.",
  };
}

export function getPricingMultiplier(hospitalId: string, treatmentId: string) {
  return getDatabase()
    .prepare(
      "SELECT multiplier, updated_at AS updatedAt FROM pricing_overrides WHERE hospital_id = ? AND treatment_id = ?",
    )
    .get(hospitalId, treatmentId) as
    | { multiplier: number; updatedAt: string }
    | undefined;
}

export function setPricingMultiplier(
  hospitalId: string,
  treatmentId: string,
  multiplier: number,
) {
  getDatabase()
    .prepare(
      `INSERT INTO pricing_overrides (hospital_id, treatment_id, multiplier, updated_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(hospital_id, treatment_id) DO UPDATE SET
         multiplier = excluded.multiplier, updated_at = CURRENT_TIMESTAMP`,
    )
    .run(hospitalId, treatmentId, multiplier);
  return getPricingMultiplier(hospitalId, treatmentId);
}

export function getCategoryOptions(): HospitalCategory[] {
  return ["Government", "Charitable", "Mid-tier Private", "Corporate"];
}

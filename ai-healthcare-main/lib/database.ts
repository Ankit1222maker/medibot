import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import dataset from "@/data/healthcare.json";

let connection: DatabaseSync | undefined;

export function getDatabase(): DatabaseSync {
  if (connection) return connection;

  const dbPath =
    process.env.DATABASE_PATH?.trim() ||
    path.join(process.cwd(), "data", "aarogyapath.db");
  mkdirSync(path.dirname(dbPath), { recursive: true });
  connection = new DatabaseSync(dbPath);
  connection.exec(
    readFileSync(path.join(process.cwd(), "data", "schema.sql"), "utf8"),
  );
  seedIfEmpty(connection);
  return connection;
}

function seedIfEmpty(db: DatabaseSync): void {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM cities").get() as {
    count: number;
  };
  if (existing.count > 0) return;

  db.exec("BEGIN");
  try {
    const city = db.prepare(
      "INSERT INTO cities (name, state, tier, latitude, longitude) VALUES (?, ?, ?, ?, ?)",
    );
    for (const item of dataset.cities) {
      city.run(item.name, item.state, item.tier, item.latitude, item.longitude);
    }

    const treatment = db.prepare(
      `INSERT INTO treatments
        (id, name, specialty, description, consultation, diagnostics, procedure, medicines, follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of dataset.treatments) {
      treatment.run(
        item.id,
        item.name,
        item.specialty,
        item.description,
        item.baseCosts.consultation,
        item.baseCosts.diagnostics,
        item.baseCosts.procedure,
        item.baseCosts.medicines,
        item.baseCosts.followUp,
      );
    }

    const hospital = db.prepare(
      `INSERT INTO hospitals
        (id, name, city, category, address, specialties, services, rating, availability, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of dataset.hospitals) {
      hospital.run(
        item.id,
        item.name,
        item.city,
        item.category,
        item.address,
        JSON.stringify(item.specialties),
        JSON.stringify(item.services),
        item.rating,
        item.availability,
        item.latitude,
        item.longitude,
      );
    }

    const doctor = db.prepare(
      `INSERT INTO doctors
        (id, name, specialty, hospital_id, experience, consultation_fee)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (const item of dataset.doctors) {
      doctor.run(
        item.id,
        item.name,
        item.specialty,
        item.hospitalId,
        item.experience,
        item.consultationFee,
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

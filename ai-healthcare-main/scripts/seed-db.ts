import { getDatabase } from "../lib/database";

const db = getDatabase();
const counts = {
  cities: db.prepare("SELECT COUNT(*) AS count FROM cities").get() as {
    count: number;
  },
  hospitals: db.prepare("SELECT COUNT(*) AS count FROM hospitals").get() as {
    count: number;
  },
  doctors: db.prepare("SELECT COUNT(*) AS count FROM doctors").get() as {
    count: number;
  },
  treatments: db.prepare("SELECT COUNT(*) AS count FROM treatments").get() as {
    count: number;
  },
};

console.log(
  `Database ready: ${counts.cities.count} cities, ${counts.hospitals.count} hospitals, ${counts.doctors.count} doctors, ${counts.treatments.count} treatments.`,
);

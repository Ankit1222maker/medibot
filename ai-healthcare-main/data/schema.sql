PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS cities (
  name TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('Tier 1', 'Tier 2', 'Tier 3')),
  latitude REAL NOT NULL,
  longitude REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS treatments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  description TEXT NOT NULL,
  consultation INTEGER NOT NULL,
  diagnostics INTEGER NOT NULL,
  procedure INTEGER NOT NULL,
  medicines INTEGER NOT NULL,
  follow_up INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hospitals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL REFERENCES cities(name),
  category TEXT NOT NULL CHECK (category IN ('Government', 'Charitable', 'Mid-tier Private', 'Corporate')),
  address TEXT NOT NULL,
  specialties TEXT NOT NULL,
  services TEXT NOT NULL,
  rating REAL NOT NULL CHECK (rating >= 0 AND rating <= 5),
  availability TEXT NOT NULL CHECK (availability IN ('Available', 'Limited')),
  latitude REAL NOT NULL,
  longitude REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS doctors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  experience INTEGER NOT NULL,
  consultation_fee INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pricing_overrides (
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  treatment_id TEXT NOT NULL REFERENCES treatments(id),
  multiplier REAL NOT NULL CHECK (multiplier > 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (hospital_id, treatment_id)
);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  treatment_id TEXT REFERENCES treatments(id),
  city TEXT NOT NULL REFERENCES cities(name),
  budget INTEGER NOT NULL CHECK (budget >= 0),
  spent INTEGER NOT NULL DEFAULT 0 CHECK (spent >= 0),
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS plan_expenses (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('Consultation', 'Test', 'Medicine', 'Procedure', 'Other')),
  description TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  spent_on TEXT NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS hospitals_city_idx ON hospitals(city);
CREATE INDEX IF NOT EXISTS hospitals_category_idx ON hospitals(category);
CREATE INDEX IF NOT EXISTS doctors_hospital_idx ON doctors(hospital_id);
CREATE INDEX IF NOT EXISTS plan_expenses_plan_idx ON plan_expenses(plan_id);

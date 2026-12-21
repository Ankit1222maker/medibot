export type CityTier = "Tier 1" | "Tier 2" | "Tier 3";
export type HospitalCategory =
  | "Government"
  | "Charitable"
  | "Mid-tier Private"
  | "Corporate";
export type RoomType = "General" | "Semi-private" | "Private";

export interface City {
  name: string;
  state: string;
  tier: CityTier;
  latitude: number;
  longitude: number;
}

export interface Treatment {
  id: string;
  name: string;
  specialty: string;
  description: string;
  baseCosts: {
    consultation: number;
    diagnostics: number;
    procedure: number;
    medicines: number;
    followUp: number;
  };
}

export interface Hospital {
  id: string;
  name: string;
  city: string;
  category: HospitalCategory;
  address: string;
  specialties: string[];
  services: string[];
  rating: number;
  availability: "Available" | "Limited";
  latitude: number;
  longitude: number;
  doctors: string[];
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  hospitalId: string;
  experience: number;
  consultationFee: number;
}

export interface HealthcareDataset {
  cities: City[];
  treatments: Treatment[];
  hospitals: Hospital[];
  doctors: Doctor[];
}

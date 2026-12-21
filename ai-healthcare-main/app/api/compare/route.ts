import { estimateCost, getTreatments, listFacilities } from "@/lib/healthcare";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const treatmentId = searchParams.get("treatmentId");
  const city = searchParams.get("city");
  if (!treatmentId || !city) {
    return Response.json({ error: "treatmentId and city are required." }, { status: 400 });
  }
  if (!getTreatments().some((treatment) => treatment.id === treatmentId)) {
    return Response.json({ error: "Treatment was not found." }, { status: 404 });
  }
  const facilities = listFacilities({ city }).filter((facility) =>
    facility.specialties.some((specialty) =>
      getTreatments().some(
        (treatment) =>
          treatment.id === treatmentId && treatment.specialty === specialty,
      ),
    ),
  );
  const ranked = facilities.map((facility) => {
    const estimate = estimateCost({
      treatmentId,
      cityName: city,
      category: facility.category,
      roomType: "Semi-private",
      hospitalId: facility.id,
    });
    if (!estimate) return null;
    const affordability = Math.max(0, 100 - (estimate.min / 200_000) * 100);
    const specialty = facility.specialties.includes(
      getTreatments().find((treatment) => treatment.id === treatmentId)!.specialty,
    )
      ? 100
      : 0;
    const availability = facility.availability === "Available" ? 100 : 55;
    const score = Math.round(
      facility.rating * 8 + affordability * 0.3 + specialty * 0.15 + availability * 0.15,
    );
    return {
      ...facility,
      estimate,
      score,
      reasons: [
        `Rated ${facility.rating.toFixed(1)} out of 5`,
        `Offers ${getTreatments().find((treatment) => treatment.id === treatmentId)?.specialty}`,
        facility.availability === "Available" ? "Availability listed as available" : "Availability is limited",
        `Indicative range ₹${estimate.min.toLocaleString("en-IN")}–₹${estimate.max.toLocaleString("en-IN")}`,
      ],
    };
  });
  return Response.json({
    treatment: getTreatments().find((treatment) => treatment.id === treatmentId),
    city,
    scoring: "40% facility rating, 30% estimated affordability, 15% specialty fit, 15% listed availability.",
    facilities: ranked.filter((item) => item !== null).sort((a, b) => b.score - a.score),
  });
}

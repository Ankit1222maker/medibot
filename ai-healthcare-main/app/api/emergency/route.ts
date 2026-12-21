import { listFacilities } from "@/lib/healthcare";
import dataset from "@/data/healthcare.json";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const cityName = new URL(request.url).searchParams.get("city");
  const city = dataset.cities.find((item) => item.name === cityName);
  if (!city) {
    return Response.json({ error: "Choose a city from the available list." }, { status: 400 });
  }
  const facilities = listFacilities({ city: city.name })
    .filter((facility) => facility.services.includes("Emergency"))
    .map((facility) => ({
      ...facility,
      distanceKm: Number(
        (
          Math.hypot(
            (facility.latitude - city.latitude) * 111,
            (facility.longitude - city.longitude) *
              111 *
              Math.cos((city.latitude * Math.PI) / 180),
          )
        ).toFixed(1),
      ),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
  return Response.json({
    emergencyNumber: "112",
    note: "Synthetic directory listing. For an emergency, call 112; verify facility availability directly.",
    facilities,
  });
}

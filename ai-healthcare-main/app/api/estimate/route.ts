import { estimateCost, getCategoryOptions } from "@/lib/healthcare";
import type { HospitalCategory, RoomType } from "@/lib/types";

export const runtime = "nodejs";

const roomTypes: RoomType[] = ["General", "Semi-private", "Private"];

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { treatmentId, city, category, roomType, hospitalId } = body;
  if (
    typeof treatmentId !== "string" ||
    typeof city !== "string" ||
    typeof category !== "string" ||
    !getCategoryOptions().includes(category as HospitalCategory) ||
    typeof roomType !== "string" ||
    !roomTypes.includes(roomType as RoomType) ||
    (hospitalId !== undefined && typeof hospitalId !== "string")
  ) {
    return Response.json({ error: "Choose a valid treatment, city, category, and room type." }, { status: 400 });
  }
  const estimate = estimateCost({
    treatmentId,
    cityName: city,
    category: category as HospitalCategory,
    roomType: roomType as RoomType,
    hospitalId,
  });
  if (!estimate) {
    return Response.json({ error: "Treatment or city was not found." }, { status: 404 });
  }
  return Response.json(estimate);
}

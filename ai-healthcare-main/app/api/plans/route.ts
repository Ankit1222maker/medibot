import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/database";
import { getCities, getTreatments } from "@/lib/healthcare";

export const runtime = "nodejs";

type PlanRow = {
  id: string;
  title: string;
  treatment_id: string | null;
  city: string;
  budget: number;
  spent: number;
  due_date: string | null;
  created_at: string;
};

function planById(id: string) {
  return getDatabase()
    .prepare("SELECT * FROM plans WHERE id = ?")
    .get(id) as PlanRow | undefined;
}

function toPlan(plan: PlanRow) {
  return {
    id: plan.id,
    title: plan.title,
    treatmentId: plan.treatment_id,
    city: plan.city,
    budget: plan.budget,
    spent: plan.spent,
    dueDate: plan.due_date,
    createdAt: plan.created_at,
  };
}

function plans() {
  return getDatabase()
    .prepare("SELECT * FROM plans ORDER BY created_at DESC")
    .all() as unknown as PlanRow[];
}

export async function GET() {
  return Response.json({
    plans: plans().map(toPlan),
  });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { title, treatmentId, city, budget, dueDate } = body;
  const numericBudget = Number(budget);
  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof city !== "string" ||
    !getCities().some((item) => item.name === city) ||
    !Number.isSafeInteger(numericBudget) ||
    numericBudget < 0 ||
    (treatmentId !== undefined &&
      treatmentId !== null &&
      (typeof treatmentId !== "string" ||
        !getTreatments().some((item) => item.id === treatmentId))) ||
    (dueDate !== undefined &&
      dueDate !== null &&
      (typeof dueDate !== "string" || Number.isNaN(Date.parse(dueDate))))
  ) {
    return Response.json({ error: "Please provide a title, valid city, and non-negative whole-number budget." }, { status: 400 });
  }
  const id = randomUUID();
  const safeTreatmentId = typeof treatmentId === "string" ? treatmentId : null;
  const safeDueDate = typeof dueDate === "string" ? dueDate : null;
  getDatabase()
    .prepare(
      "INSERT INTO plans (id, title, treatment_id, city, budget, due_date) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, title.trim().slice(0, 120), safeTreatmentId, city, numericBudget, safeDueDate);
  const plan = planById(id);
  if (!plan) return Response.json({ error: "Plan could not be saved." }, { status: 500 });
  return Response.json({ plan: toPlan(plan) }, { status: 201 });
}

export async function PATCH(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { id, budget, dueDate } = body;
  if (typeof id !== "string" || (budget === undefined && dueDate === undefined)) {
    return Response.json({ error: "Provide a plan id and a budget or due date to update." }, { status: 400 });
  }
  const current = planById(id);
  if (!current) return Response.json({ error: "Plan was not found." }, { status: 404 });
  if (
    (budget !== undefined &&
      (typeof budget !== "number" ||
        !Number.isSafeInteger(budget) ||
        budget < current.spent)) ||
    (dueDate !== undefined &&
      dueDate !== null &&
      (typeof dueDate !== "string" || Number.isNaN(Date.parse(dueDate))))
  ) {
    return Response.json({ error: "Budget must be a whole number at least equal to expenses; due date must be valid." }, { status: 400 });
  }
  const nextBudget = typeof budget === "number" ? budget : current.budget;
  const nextDueDate =
    dueDate === undefined ? current.due_date : typeof dueDate === "string" ? dueDate : null;
  getDatabase()
    .prepare(
      "UPDATE plans SET budget = ?, due_date = ? WHERE id = ?",
    )
    .run(nextBudget, nextDueDate, id);
  const updated = planById(id);
  if (!updated) return Response.json({ error: "Plan could not be updated." }, { status: 500 });
  return Response.json({ plan: toPlan(updated) });
}

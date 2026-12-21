import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/database";

export const runtime = "nodejs";

const kinds = ["Consultation", "Test", "Medicine", "Procedure", "Other"] as const;
type ExpenseKind = (typeof kinds)[number];
function isExpenseKind(value: unknown): value is ExpenseKind {
  return typeof value === "string" && kinds.includes(value as ExpenseKind);
}
type ExpenseRow = {
  id: string;
  kind: ExpenseKind;
  description: string;
  amount: number;
  spent_on: string;
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const db = getDatabase();
  const exists = db.prepare("SELECT 1 FROM plans WHERE id = ?").get(id);
  if (!exists) return Response.json({ error: "Plan was not found." }, { status: 404 });
  const expenses = db
    .prepare("SELECT * FROM plan_expenses WHERE plan_id = ? ORDER BY spent_on DESC")
    .all(id) as unknown as ExpenseRow[];
  return Response.json({
    expenses: expenses.map((item) => ({
      id: item.id,
      kind: item.kind,
      description: item.description,
      amount: item.amount,
      spentOn: item.spent_on,
    })),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { kind, description, amount, spentOn } = body;
  if (
    !isExpenseKind(kind) ||
    typeof description !== "string" ||
    !description.trim() ||
    description.length > 120 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    (spentOn !== undefined &&
      (typeof spentOn !== "string" || Number.isNaN(Date.parse(spentOn))))
  ) {
    return Response.json({ error: "Provide an expense type, description, positive whole-number amount, and valid date." }, { status: 400 });
  }

  const db = getDatabase();
  if (!db.prepare("SELECT 1 FROM plans WHERE id = ?").get(id)) {
    return Response.json({ error: "Plan was not found." }, { status: 404 });
  }
  const expenseId = randomUUID();
  const expenseDate =
    typeof spentOn === "string" ? spentOn : new Date().toISOString().slice(0, 10);
  db.exec("BEGIN");
  try {
    db.prepare(
      "INSERT INTO plan_expenses (id, plan_id, kind, description, amount, spent_on) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      expenseId,
      id,
      kind,
      description.trim(),
      amount,
      expenseDate,
    );
    db.prepare("UPDATE plans SET spent = spent + ? WHERE id = ?").run(amount, id);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return Response.json(
    { expense: { id: expenseId, kind, description: description.trim(), amount, spentOn: expenseDate } },
    { status: 201 },
  );
}

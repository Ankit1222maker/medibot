"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import type { City, Treatment } from "@/lib/types";
import {
  CalendarDays,
  Check,
  CirclePlus,
  ClipboardList,
  IndianRupee,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";

type Expense = {
  id: string;
  kind: string;
  description: string;
  amount: number;
  spentOn: string;
};
type Plan = {
  id: string;
  title: string;
  treatmentId: string | null;
  city: string;
  budget: number;
  spent: number;
  dueDate: string | null;
  createdAt: string;
  expenses?: Expense[];
};
type HealthProfile = {
  age: string;
  conditions: string;
  allergies: string;
  medicines: string;
};
const emptyProfile: HealthProfile = { age: "", conditions: "", allergies: "", medicines: "" };
const expenseKinds = ["Consultation", "Test", "Medicine", "Procedure", "Other"];
const inr = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
const profileKey = "aarogyapath-health-profile";

export default function PlannerPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [title, setTitle] = useState("");
  const [city, setCity] = useState("");
  const [treatmentId, setTreatmentId] = useState("");
  const [budget, setBudget] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [activePlan, setActivePlan] = useState("");
  const [expenseKind, setExpenseKind] = useState("Consultation");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [consented, setConsented] = useState(false);
  const [profile, setProfile] = useState<HealthProfile>(emptyProfile);
  const [profileSaved, setProfileSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadPlans() {
    const response = await fetch("/api/plans");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Care plans could not be loaded.");
    const withExpenses = await Promise.all(
      (result.plans as Plan[]).map(async (plan) => {
        const expenseResponse = await fetch(`/api/plans/${plan.id}/expenses`);
        if (!expenseResponse.ok) {
          throw new Error("Saved expense history could not be loaded.");
        }
        const expenseData = await expenseResponse.json();
        return { ...plan, expenses: expenseData.expenses as Expense[] };
      }),
    );
    setPlans(withExpenses);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/healthcare").then((response) => response.json()),
      loadPlans(),
    ])
      .then(([healthcare]) => {
        setCities(healthcare.cities);
        setTreatments(healthcare.treatments);
        setCity(healthcare.cities[0]?.name ?? "");
        setTreatmentId(healthcare.treatments[0]?.id ?? "");
      })
      .catch((requestError: unknown) =>
        setError(requestError instanceof Error ? requestError.message : "Planner data could not be loaded."),
      )
      .finally(() => setLoading(false));
    try {
      const saved = window.localStorage.getItem(profileKey);
      if (saved) {
        setProfile(JSON.parse(saved) as HealthProfile);
        setConsented(true);
      }
    } catch {
      setError("Saved profile could not be read from this browser.");
    }
  }, []);

  async function createPlan(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          treatmentId: treatmentId || null,
          city,
          budget: Number(budget),
          dueDate: dueDate || null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Plan could not be saved.");
      setPlans((current) => [{ ...result.plan, expenses: [] }, ...current]);
      setTitle("");
      setBudget("");
      setDueDate("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Plan could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function addExpense(event: FormEvent, planId: string) {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch(`/api/plans/${planId}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: expenseKind,
          description: expenseDescription.trim(),
          amount: Number(expenseAmount),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Expense could not be saved.");
      await loadPlans();
      setExpenseDescription("");
      setExpenseAmount("");
      setActivePlan("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Expense could not be saved.");
    }
  }

  function saveHealthProfile(event: FormEvent) {
    event.preventDefault();
    if (!consented) {
      setError("Please give consent before saving a health profile.");
      return;
    }
    try {
      window.localStorage.setItem(profileKey, JSON.stringify(profile));
      setProfileSaved(true);
      setError("");
      window.setTimeout(() => setProfileSaved(false), 2500);
    } catch {
      setError("This browser could not save the profile. Check available storage and try again.");
    }
  }

  function clearHealthProfile() {
    try {
      window.localStorage.removeItem(profileKey);
      setProfile(emptyProfile);
      setConsented(false);
      setProfileSaved(false);
      setError("");
    } catch {
      setError("The saved profile could not be cleared from this browser.");
    }
  }

  return (
    <AppShell
      title="Make a care plan that feels manageable."
      subtitle="Keep your appointments, tests, and costs together. Your health profile stays in this browser."
    >
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[10px] text-red-700">{error}</p>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Your treatment plans</h2>
              <p className="mt-1 text-[10px] text-muted">Track estimates, real expenses, and upcoming dates.</p>
            </div>
            <span className="rounded-full bg-mint px-2.5 py-1 text-[9px] font-semibold text-forest">{plans.length} saved</span>
          </div>
          <form onSubmit={createPlan} className="mb-4 rounded-2xl border border-line bg-white p-4 shadow-card">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-semibold text-ink"><CirclePlus size={16} className="text-forest" /> Start a care plan</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-[9px] font-semibold text-[#566760]">
                Plan name
                <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Knee consultation" className="mt-1.5 w-full rounded-xl border border-line px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest" />
              </label>
              <label className="text-[9px] font-semibold text-[#566760]">
                Treatment
                <select value={treatmentId} onChange={(event) => setTreatmentId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
                  {treatments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label className="text-[9px] font-semibold text-[#566760]">
                City
                <select value={city} onChange={(event) => setCity(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
                  {cities.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                </select>
              </label>
              <label className="text-[9px] font-semibold text-[#566760]">
                Budget (INR)
                <input required type="number" min="0" step="1" value={budget} onChange={(event) => setBudget(event.target.value)} placeholder="e.g. 25000" className="mt-1.5 w-full rounded-xl border border-line px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest" />
              </label>
              <label className="text-[9px] font-semibold text-[#566760] sm:col-span-2">
                Appointment / follow-up reminder date <span className="font-normal text-muted">(optional)</span>
                <input type="date" min={new Date().toISOString().slice(0, 10)} value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest" />
              </label>
            </div>
            <button type="submit" disabled={saving || loading} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-[10px] font-semibold text-white hover:bg-[#185c47] disabled:opacity-50">
              {saving ? <Loader size={13} /> : <Plus size={13} />} Save plan
            </button>
          </form>

          <div className="space-y-3">
            {plans.map((plan) => {
              const percent = plan.budget > 0 ? Math.min(100, (plan.spent / plan.budget) * 100) : 0;
              return (
                <article key={plan.id} className="rounded-2xl border border-line bg-white p-4 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef4f0] text-forest"><ClipboardList size={17} /></span>
                      <div>
                        <h3 className="text-[12px] font-semibold text-ink">{plan.title}</h3>
                        <p className="mt-1 text-[9px] text-muted">{plan.city} · {treatments.find((item) => item.id === plan.treatmentId)?.name ?? "Care plan"}</p>
                      </div>
                    </div>
                    <button onClick={() => setActivePlan((current) => current === plan.id ? "" : plan.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#dce7df] px-2.5 py-2 text-[9px] font-semibold text-forest hover:bg-[#f4f8f5]"><Plus size={12} /> Add expense</button>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[10px]">
                    <span className="text-muted">Spent <strong className="font-semibold text-ink">{inr(plan.spent)}</strong> of {inr(plan.budget)}</span>
                    <span className={`font-semibold ${percent >= 100 ? "text-[#b05d4f]" : "text-forest"}`}>{Math.round(percent)}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#edf2ee]"><div className={`h-full rounded-full ${percent >= 100 ? "bg-[#d98272]" : "bg-[#68a78b]"}`} style={{ width: `${percent}%` }} /></div>
                  {plan.dueDate && <div className="mt-3 flex items-center gap-1.5 text-[9px] text-[#816d53]"><CalendarDays size={12} /> Reminder date: {new Date(`${plan.dueDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>}
                  {activePlan === plan.id && (
                    <form onSubmit={(event) => void addExpense(event, plan.id)} className="mt-4 grid gap-2 rounded-xl bg-[#f7f9f7] p-3 sm:grid-cols-[1fr_1.5fr_1fr_auto]">
                      <select value={expenseKind} onChange={(event) => setExpenseKind(event.target.value)} className="rounded-lg border border-line bg-white px-2.5 py-2 text-[9px] text-ink">{expenseKinds.map((kind) => <option key={kind}>{kind}</option>)}</select>
                      <input required maxLength={120} value={expenseDescription} onChange={(event) => setExpenseDescription(event.target.value)} placeholder="Expense description" className="rounded-lg border border-line bg-white px-2.5 py-2 text-[9px] text-ink outline-none focus:border-forest" />
                      <input required type="number" min="1" step="1" value={expenseAmount} onChange={(event) => setExpenseAmount(event.target.value)} placeholder="Amount ₹" className="rounded-lg border border-line bg-white px-2.5 py-2 text-[9px] text-ink outline-none focus:border-forest" />
                      <button type="submit" className="rounded-lg bg-forest px-3 py-2 text-[9px] font-semibold text-white">Add</button>
                    </form>
                  )}
                  {plan.expenses && plan.expenses.length > 0 && (
                    <div className="mt-3 divide-y divide-line border-t border-line">
                      {plan.expenses.map((expense) => <div key={expense.id} className="flex items-center justify-between gap-3 py-2 text-[9px]"><span className="min-w-0 truncate text-[#5b6b64]">{expense.kind} · {expense.description}</span><span className="shrink-0 font-semibold text-ink">{inr(expense.amount)}</span></div>)}
                    </div>
                  )}
                </article>
              );
            })}
            {!loading && plans.length === 0 && <div className="rounded-2xl border border-dashed border-[#d4dfd8] bg-white p-8 text-center"><p className="text-[12px] font-semibold text-ink">Your plan starts here</p><p className="mt-1 text-[10px] text-muted">Save a treatment budget and track expenses as you go.</p></div>}
          </div>
        </section>

        <aside className="space-y-4">
          <form onSubmit={saveHealthProfile} className="rounded-[22px] border border-line bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff3fa] text-[#5b78aa]"><ShieldCheck size={17} /></span>
              <div><h2 className="text-[13px] font-semibold text-ink">Your health profile</h2><p className="mt-0.5 text-[9px] text-muted">Optional · stays on this device</p></div>
            </div>
            <div className="mt-4 rounded-xl border border-[#e9ede9] bg-[#fafcfb] p-3">
              <label className="flex cursor-pointer items-start gap-2 text-[9px] leading-relaxed text-[#5b6c64]">
                <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} className="mt-0.5 accent-forest" />
                <span>I consent to storing this optional profile in this browser’s local storage. It is not sent to AarogyaPath’s server.</span>
              </label>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-[9px] font-semibold text-[#566760]">Age <span className="font-normal text-muted">(optional)</span><input disabled={!consented} type="number" min="1" max="120" value={profile.age} onChange={(event) => setProfile({ ...profile, age: event.target.value })} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-[10px] text-ink outline-none focus:border-forest disabled:bg-[#f5f6f5]" /></label>
              <label className="block text-[9px] font-semibold text-[#566760]">Health conditions<textarea disabled={!consented} rows={2} value={profile.conditions} onChange={(event) => setProfile({ ...profile, conditions: event.target.value })} placeholder="Only what you choose to note" className="mt-1 w-full resize-y rounded-lg border border-line px-3 py-2 text-[10px] text-ink outline-none focus:border-forest disabled:bg-[#f5f6f5]" /></label>
              <label className="block text-[9px] font-semibold text-[#566760]">Allergies<textarea disabled={!consented} rows={2} value={profile.allergies} onChange={(event) => setProfile({ ...profile, allergies: event.target.value })} className="mt-1 w-full resize-y rounded-lg border border-line px-3 py-2 text-[10px] text-ink outline-none focus:border-forest disabled:bg-[#f5f6f5]" /></label>
              <label className="block text-[9px] font-semibold text-[#566760]">Current medicines<textarea disabled={!consented} rows={2} value={profile.medicines} onChange={(event) => setProfile({ ...profile, medicines: event.target.value })} className="mt-1 w-full resize-y rounded-lg border border-line px-3 py-2 text-[10px] text-ink outline-none focus:border-forest disabled:bg-[#f5f6f5]" /></label>
            </div>
            <div className="mt-4 flex gap-2">
              <button type="submit" disabled={!consented} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest px-3 py-2.5 text-[9px] font-semibold text-white hover:bg-[#185c47] disabled:opacity-40">{profileSaved ? <Check size={13} /> : <LockKeyhole size={13} />}{profileSaved ? "Saved on this device" : "Save with consent"}</button>
              <button type="button" onClick={clearHealthProfile} className="rounded-xl border border-line px-3 text-[#7d6a64] hover:bg-[#faf7f6]" aria-label="Clear saved health profile"><Trash2 size={14} /></button>
            </div>
          </form>
          <div className="flex gap-2 rounded-2xl border border-[#e2ece5] bg-[#f5f9f6] p-4">
            <IndianRupee size={15} className="mt-0.5 shrink-0 text-forest" />
            <p className="text-[9px] leading-relaxed text-[#607168]">Estimates are guides only. Your actual care and expenses should be confirmed with your clinician and facility.</p>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

function Loader({ size }: { size: number }) {
  return <span className="h-[13px] w-[13px] animate-spin rounded-full border-2 border-white/40 border-t-white" style={{ width: size, height: size }} />;
}

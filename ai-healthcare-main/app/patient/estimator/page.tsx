"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/app-shell";
import type { CostEstimate } from "@/lib/healthcare";
import type { City, HospitalCategory, RoomType, Treatment } from "@/lib/types";
import { CheckCircle2, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

type FacilityOption = { id: string; name: string; category: HospitalCategory };

const categories: HospitalCategory[] = [
  "Government",
  "Charitable",
  "Mid-tier Private",
  "Corporate",
];
const rooms: RoomType[] = ["General", "Semi-private", "Private"];
const inr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export default function EstimatorPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [city, setCity] = useState("");
  const [treatmentId, setTreatmentId] = useState("");
  const [category, setCategory] = useState<HospitalCategory>("Mid-tier Private");
  const [roomType, setRoomType] = useState<RoomType>("Semi-private");
  const [hospitalId, setHospitalId] = useState("");
  const [estimate, setEstimate] = useState<CostEstimate | null>(null);
  const [error, setError] = useState("");
  const [loadingData, setLoadingData] = useState(true);
  const [estimating, setEstimating] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/healthcare").then((response) => response.json()),
      fetch("/api/facilities?city=Bhopal").then((response) => response.json()),
    ])
      .then(([healthcare, facilityData]) => {
        if (!active) return;
        setCities(healthcare.cities);
        setTreatments(healthcare.treatments);
        setCity(healthcare.cities[0]?.name ?? "");
        setTreatmentId(healthcare.treatments[0]?.id ?? "");
        setFacilities(facilityData.facilities);
      })
      .catch(() => {
        if (active) setError("Could not load the pricing catalogue. Please refresh to try again.");
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!city) return;
    let active = true;
    fetch(`/api/facilities?city=${encodeURIComponent(city)}`)
      .then((response) => {
        if (!response.ok) throw new Error("Facility list could not be loaded.");
        return response.json();
      })
      .then((data: { facilities: FacilityOption[] }) => {
        if (active) {
          setFacilities(data.facilities);
          setHospitalId("");
        }
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Facility list could not be loaded.",
          );
      });
    return () => {
      active = false;
    };
  }, [city]);

  async function calculate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setEstimating(true);
    try {
      const response = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treatmentId, city, category, roomType, hospitalId: hospitalId || undefined }),
      });
      const result = (await response.json()) as CostEstimate | { error: string };
      if (!response.ok || "error" in result) {
        throw new Error("error" in result ? result.error : "Estimate could not be calculated.");
      }
      setEstimate(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Estimate could not be calculated. Please try again.",
      );
      setEstimate(null);
    } finally {
      setEstimating(false);
    }
  }

  const chartData =
    estimate?.lines.map((line) => ({
      name: line.label,
      min: line.min,
      range: Math.max(0, line.max - line.min),
    })) ?? [];

  return (
    <AppShell
      title="Know the range before you decide."
      subtitle="A transparent estimate, shaped by your city, facility type, and room choice."
    >
      <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <form onSubmit={calculate} className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
          <div className="mb-5">
            <p className="text-[13px] font-semibold text-ink">Personalize your estimate</p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">Change any selection to see a different indicative range.</p>
          </div>
          {loadingData ? (
            <div className="flex items-center gap-2 py-10 text-[12px] text-muted">
              <LoaderCircle size={16} className="animate-spin" /> Loading price catalogue…
            </div>
          ) : (
            <div className="space-y-4">
              <label className="block text-[10px] font-semibold text-[#566760]">
                Treatment
                <select
                  required
                  value={treatmentId}
                  onChange={(event) => setTreatmentId(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[12px] font-medium text-ink outline-none focus:border-forest"
                >
                  {treatments.map((treatment) => (
                    <option key={treatment.id} value={treatment.id}>{treatment.name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-[10px] font-semibold text-[#566760]">
                City
                <select
                  required
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[12px] font-medium text-ink outline-none focus:border-forest"
                >
                  {cities.map((item) => (
                    <option key={item.name} value={item.name}>{item.name} · {item.tier}</option>
                  ))}
                </select>
              </label>
              <label className="block text-[10px] font-semibold text-[#566760]">
                Facility category
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as HospitalCategory)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[12px] font-medium text-ink outline-none focus:border-forest"
                >
                  {categories.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block text-[10px] font-semibold text-[#566760]">
                Room category
                <select
                  value={roomType}
                  onChange={(event) => setRoomType(event.target.value as RoomType)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[12px] font-medium text-ink outline-none focus:border-forest"
                >
                  {rooms.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block text-[10px] font-semibold text-[#566760]">
                Specific facility <span className="font-normal text-muted">(optional)</span>
                <select
                  value={hospitalId}
                  onChange={(event) => {
                    setHospitalId(event.target.value);
                    const selected = facilities.find((item) => item.id === event.target.value);
                    if (selected) setCategory(selected.category);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[12px] font-medium text-ink outline-none focus:border-forest"
                >
                  <option value="">Use typical category pricing</option>
                  {facilities.map((facility) => (
                    <option key={facility.id} value={facility.id}>{facility.name}</option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={loadingData || estimating || !treatmentId || !city}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-[12px] font-semibold text-white hover:bg-[#185c47] disabled:opacity-50"
              >
                {estimating && <LoaderCircle size={15} className="animate-spin" />}
                {estimating ? "Calculating…" : "Calculate estimate"}
              </button>
            </div>
          )}
          {error && <p role="alert" className="mt-3 text-[10px] leading-relaxed text-red-600">{error}</p>}
        </form>

        <div className="space-y-4">
          {estimate ? (
            <>
              <section className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-muted">Indicative total range</p>
                    <h2 className="mt-2 text-[26px] font-semibold tracking-tight text-ink md:text-[32px]">
                      {inr(estimate.min)} <span className="text-[15px] font-normal text-muted">–</span> {inr(estimate.max)}
                    </h2>
                    <p className="mt-2 text-[11px] text-muted">
                      {estimate.treatment} · {estimate.city} ({estimate.tier})
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-[10px] font-semibold text-forest">
                    <ShieldCheck size={13} /> {estimate.confidence}% confidence
                  </span>
                </div>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#f7f9f7] px-3.5 py-3 text-[10px] text-muted">
                    <span className="block font-semibold text-ink">{estimate.category}</span> Facility category
                  </div>
                  <div className="rounded-xl bg-[#f7f9f7] px-3.5 py-3 text-[10px] text-muted">
                    <span className="block font-semibold text-ink">{estimate.roomType}</span> Room category
                  </div>
                </div>
              </section>

              <section className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[13px] font-semibold text-ink">Itemized cost breakdown</h3>
                    <p className="mt-1 text-[10px] text-muted">Estimated component ranges in INR</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-[#f2f7f4] px-2.5 py-1.5 text-[9px] font-semibold text-forest">
                    <Sparkles size={12} /> Transparent estimate
                  </span>
                </div>
                <div className="mt-5 h-[190px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 8 }}>
                      <CartesianGrid stroke="#eef2ef" horizontal={false} />
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="name" width={142} tick={{ fontSize: 10, fill: "#718079" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(value, name) => [inr(Number(value)), name === "min" ? "Minimum" : "Range above minimum"]}
                        contentStyle={{ borderRadius: 10, borderColor: "#e6ece8", fontSize: 10 }}
                      />
                      <Bar dataKey="min" stackId="cost" fill="#6ba68c" radius={[4, 0, 0, 4]} />
                      <Bar dataKey="range" stackId="cost" fill="#dbece3" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 divide-y divide-line">
                  {estimate.lines.map((line) => (
                    <div key={line.key} className="flex items-center justify-between py-3 text-[11px]">
                      <span className="font-medium text-[#52645d]">{line.label}</span>
                      <span className="font-semibold text-ink">{inr(line.min)} – {inr(line.max)}</span>
                    </div>
                  ))}
                </div>
              </section>

              <div className="flex gap-2 rounded-2xl border border-[#f1e4d7] bg-[#fffaf4] p-4">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#b77d48]" />
                <p className="text-[10px] leading-relaxed text-[#806d5d]">{estimate.source} Actual costs vary by clinical need, provider, and treatment plan. Confirm directly with the facility.</p>
              </div>
            </>
          ) : (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[22px] border border-dashed border-[#d4dfd8] bg-white p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint text-forest"><Sparkles size={22} /></span>
              <h2 className="mt-4 text-[15px] font-semibold text-ink">Your estimate will appear here</h2>
              <p className="mt-2 max-w-[330px] text-[11px] leading-relaxed text-muted">Choose a treatment, city, facility type, and room category to see an itemized price range.</p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

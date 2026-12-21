"use client";

import { useEffect, useMemo, useState } from "react";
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
import type { City, Treatment } from "@/lib/types";
import { CheckCircle2, Clock3, LoaderCircle, Medal, ShieldCheck, Star } from "lucide-react";

type ComparedFacility = {
  id: string;
  name: string;
  category: string;
  address: string;
  rating: number;
  availability: string;
  services: string[];
  score: number;
  reasons: string[];
  estimate: { min: number; max: number; confidence: number };
};
type Comparison = {
  treatment: Treatment;
  city: string;
  scoring: string;
  facilities: ComparedFacility[];
};
const inr = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

export default function ComparePage() {
  const [cities, setCities] = useState<City[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [city, setCity] = useState("Bhopal");
  const [treatmentId, setTreatmentId] = useState("");
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/healthcare")
      .then((response) => response.json())
      .then((data: { cities: City[]; treatments: Treatment[] }) => {
        setCities(data.cities);
        setTreatments(data.treatments);
        setTreatmentId(data.treatments[0]?.id ?? "");
      })
      .catch(() => setError("Could not load comparison options."));
  }, []);

  useEffect(() => {
    if (!city || !treatmentId) return;
    let active = true;
    setLoading(true);
    setError("");
    fetch(`/api/compare?${new URLSearchParams({ city, treatmentId })}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Comparison could not be loaded.");
        return result as Comparison;
      })
      .then((result) => {
        if (active) setComparison(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setComparison(null);
          setError(requestError instanceof Error ? requestError.message : "Comparison could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city, treatmentId]);

  const chartData = useMemo(
    () =>
      (comparison?.facilities ?? []).map((facility) => ({
        name: facility.name.length > 21 ? `${facility.name.slice(0, 19)}…` : facility.name,
        low: facility.estimate.min,
        range: facility.estimate.max - facility.estimate.min,
      })),
    [comparison],
  );

  return (
    <AppShell
      title="Compare with context, not guesswork."
      subtitle="A transparent look at indicative cost, relevant services, and why each facility appears in your results."
    >
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4 shadow-card">
        <label className="min-w-[180px] flex-1 text-[10px] font-semibold text-[#566760]">
          Treatment
          <select value={treatmentId} onChange={(event) => setTreatmentId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
            {treatments.map((treatment) => <option key={treatment.id} value={treatment.id}>{treatment.name}</option>)}
          </select>
        </label>
        <label className="min-w-[160px] flex-1 text-[10px] font-semibold text-[#566760]">
          City
          <select value={city} onChange={(event) => setCity(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
            {cities.map((item) => <option key={item.name} value={item.name}>{item.name} · {item.tier}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-2 rounded-xl bg-[#f3f8f5] px-3 py-2.5 text-[10px] font-medium text-forest">
          <ShieldCheck size={14} /> Shared comparison criteria
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[10px] text-red-700">{error}</p>}
      {loading && <div className="mb-4 flex items-center gap-2 text-[11px] text-muted"><LoaderCircle size={14} className="animate-spin" /> Comparing listed facilities…</div>}
      {comparison && comparison.facilities.length > 0 ? (
        <>
          <section className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-semibold text-ink">Estimated range by facility</h2>
                <p className="mt-1 text-[10px] text-muted">{comparison.treatment.name} · {comparison.city} · Semi-private room estimate</p>
              </div>
              <div className="flex items-center gap-3 text-[9px] text-muted"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#6ba68c]" /> Lower estimate</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#dbece3]" /> Range above minimum</span></div>
            </div>
            <div className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 24, bottom: 5, left: 8 }}>
                  <CartesianGrid stroke="#eef2ef" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 9, fill: "#829089" }} tickFormatter={(value) => `₹${Number(value) / 1000}k`} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={154} tick={{ fontSize: 9, fill: "#65756e" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value, name) => [inr(Number(value)), name === "low" ? "Minimum" : "Range above minimum"]} contentStyle={{ borderRadius: 10, borderColor: "#e6ece8", fontSize: 10 }} />
                  <Bar dataKey="low" stackId="estimate" fill="#6ba68c" radius={[4, 0, 0, 4]} />
                  <Bar dataKey="range" stackId="estimate" fill="#dbece3" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="mt-5 overflow-hidden rounded-[22px] border border-line bg-white shadow-card">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-[14px] font-semibold text-ink">Side-by-side comparison</h2>
              <p className="mt-1 text-[10px] text-muted">The score explains fit for this search; it is not a clinical quality rating.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[790px] border-collapse text-left">
                <thead>
                  <tr className="bg-[#f8faf8] text-[9px] uppercase tracking-[0.08em] text-muted">
                    <th className="px-5 py-3 font-semibold">Facility</th>
                    <th className="px-4 py-3 font-semibold">Indicative range</th>
                    <th className="px-4 py-3 font-semibold">Listed rating</th>
                    <th className="px-4 py-3 font-semibold">Availability</th>
                    <th className="px-4 py-3 font-semibold">Recommendation score</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.facilities.map((facility, index) => (
                    <tr key={facility.id} className="border-t border-line align-top">
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-2">
                          {index === 0 && <Medal size={15} className="mt-0.5 shrink-0 text-[#b98644]" />}
                          <div>
                            <p className="text-[11px] font-semibold text-ink">{facility.name}</p>
                            <p className="mt-1 text-[9px] text-muted">{facility.category}</p>
                            <div className="mt-2 flex flex-wrap gap-1">
                              {facility.services.slice(0, 3).map((service) => <span key={service} className="rounded-full bg-[#f3f6f4] px-2 py-1 text-[8px] text-[#64746e]">{service}</span>)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[10px] font-semibold text-forest">{inr(facility.estimate.min)} – {inr(facility.estimate.max)}<p className="mt-1 text-[8px] font-normal text-muted">{facility.estimate.confidence}% estimate confidence</p></td>
                      <td className="px-4 py-4"><span className="flex items-center gap-1 text-[10px] font-medium text-ink"><Star size={12} fill="#e2aa5a" className="text-[#e2aa5a]" /> {facility.rating.toFixed(1)}</span></td>
                      <td className="px-4 py-4"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-medium ${facility.availability === "Available" ? "bg-mint text-forest" : "bg-[#fff4e5] text-[#a57537]"}`}><Clock3 size={11} /> {facility.availability}</span></td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-[15px] font-semibold text-ink">{facility.score}</span>
                          <span className="text-[8px] text-muted">/100</span>
                        </div>
                        <ul className="mt-2 space-y-1">
                          {facility.reasons.map((reason) => <li key={reason} className="flex items-start gap-1 text-[8px] leading-relaxed text-muted"><CheckCircle2 size={10} className="mt-0.5 shrink-0 text-forest" />{reason}</li>)}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-[9px] leading-relaxed text-muted">Ranking method: {comparison.scoring} Estimates are synthetic, may not include complications or additional services, and are not provider quotations.</p>
          </section>
        </>
      ) : (
        !loading && <div className="rounded-2xl border border-dashed border-[#d4dfd8] bg-white p-10 text-center"><h2 className="text-[13px] font-semibold text-ink">No matching facilities for this treatment in {city}</h2><p className="mt-2 text-[10px] text-muted">Try another city or treatment to compare available options.</p></div>
      )}
    </AppShell>
  );
}

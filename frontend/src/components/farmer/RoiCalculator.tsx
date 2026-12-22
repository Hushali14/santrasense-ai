import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from "recharts";
import { IndianRupee, Users, Droplets, Info } from "lucide-react";

export function RoiCalculator() {
  const [acres, setAcres] = useState(20);
  const [roundsPerYear, setRoundsPerYear] = useState(8);
  const [infectedSharePct, setInfectedSharePct] = useState(25);
  const [model, setModel] = useState<"fpo" | "own">("fpo");

  // Illustrative Nagpur/Vidarbha planning assumptions (labelled clearly for judges)
  const conventionalChemPerAcre = 950;
  const conventionalLabourPerAcre = 420;
  const conventionalWaterLPerAcre = 180;

  const targetedRatio = Math.max(0.15, Math.min(1, (infectedSharePct / 100) * 1.1));
  const droneServicePerAcre = model === "fpo" ? 380 : 190;
  const droneWaterLPerAcre = 12;

  const conventionalAnnualCost = Math.round(acres * roundsPerYear * (conventionalChemPerAcre + conventionalLabourPerAcre));
  const santraSenseAnnualCost = Math.round(
    acres * roundsPerYear * (conventionalChemPerAcre * targetedRatio + droneServicePerAcre * targetedRatio + 65) +
      (model === "own" ? 140000 : 0) // Annualized depreciation/maintenance slice if owned
  );

  const annualSavings = conventionalAnnualCost - santraSenseAnnualCost;
  const waterSavedLiters = Math.round(
    acres * roundsPerYear * (conventionalWaterLPerAcre - droneWaterLPerAcre * targetedRatio)
  );
  const chemSavedPct = Math.round((1 - targetedRatio) * 100);
  const labourDaysSaved = Math.round(acres * roundsPerYear * 0.45);

  const chartData = [
    { name: "Conventional Blanket Spray", cost: conventionalAnnualCost, fill: "#94a3b8" },
    { name: "SantraSense Targeted", cost: santraSenseAnnualCost, fill: "#059669" },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900 flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Planning Estimate (Vidarbha Context):</strong> Uses illustrative Nagpur mandarin spray-round benchmarks for Ambia &amp; Mrig bahar. Replace defaults with ICAR-CCRI trial actuals during field validation.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
          <h3 className="text-sm font-bold text-slate-900">Orchard Assumptions</h3>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Orchard Size</span>
              <span className="font-bold text-orchard-800">{acres} acres</span>
            </div>
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={acres}
              onChange={(e) => setAcres(Number(e.target.value))}
              className="w-full accent-santra-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Spray Rounds / Year (Ambia + Mrig)</span>
              <span className="font-bold text-orchard-800">{roundsPerYear}</span>
            </div>
            <input
              type="range"
              min={4}
              max={14}
              value={roundsPerYear}
              onChange={(e) => setRoundsPerYear(Number(e.target.value))}
              className="w-full accent-santra-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Avg. Area Needing Spot Spray</span>
              <span className="font-bold text-orchard-800">{infectedSharePct}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={70}
              step={5}
              value={infectedSharePct}
              onChange={(e) => setInfectedSharePct(Number(e.target.value))}
              className="w-full accent-santra-600"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium">Operating Model (Low-Cost Strategy)</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => setModel("fpo")}
                className={`p-2.5 rounded-xl border font-semibold transition ${
                  model === "fpo"
                    ? "bg-orchard-800 text-white border-orchard-800"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                FPO / Rental CHC
              </button>
              <button
                onClick={() => setModel("own")}
                className={`p-2.5 rounded-xl border font-semibold transition ${
                  model === "own"
                    ? "bg-orchard-800 text-white border-orchard-800"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                Own Drone Rig
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              {model === "fpo"
                ? "Recommended for Vidarbha smallholders (5–25 acres): zero capex, pay per acre via FPO Custom Hiring Centre."
                : "Best for large estates (40+ acres) or cooperatives sharing one ₹8–12L spraying drone."}
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5 text-emerald-600" /> Annual Net Savings
              </div>
              <div className={`text-xl font-extrabold mt-1 ${annualSavings >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                ₹{annualSavings.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] text-slate-500">Chemical Reduction</div>
              <div className="text-xl font-extrabold mt-1 text-santra-600">{chemSavedPct}%</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-sky-600" /> Water Saved / Yr
              </div>
              <div className="text-xl font-extrabold mt-1 text-sky-700">
                {(waterSavedLiters / 1000).toFixed(1)} kL
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-indigo-600" /> Labour-Days Saved
              </div>
              <div className="text-xl font-extrabold mt-1 text-indigo-700">{labourDaysSaved}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Annual Spraying Cost Comparison (₹)</h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`} />
                  <Bar dataKey="cost" radius={[8, 8, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

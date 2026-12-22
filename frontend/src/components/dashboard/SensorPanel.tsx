import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Droplets, Wind, Thermometer, Activity } from "lucide-react";
import type { SensorReading } from "../../types";

interface Props {
  latest: SensorReading | null;
  history: SensorReading[];
  windLimit: number;
  onTriggerScenario: (scenario: "normal" | "drought" | "high_wind" | "pest_risk") => Promise<void>;
}

export function SensorPanel({ latest, history, windLimit, onTriggerScenario }: Props) {
  const windUnsafe = (latest?.wind_speed_kmh ?? 0) > windLimit;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-orchard-600" />
            Live IoT Telemetry (Simulated Stream)
          </h3>
          <p className="text-xs text-slate-500">
            Test demo safety locks & anomalies directly against the backend
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <button
            onClick={() => onTriggerScenario("normal")}
            className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold"
          >
            Normal Wind
          </button>
          <button
            onClick={() => onTriggerScenario("high_wind")}
            className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold"
          >
            High Wind Lock
          </button>
          <button
            onClick={() => onTriggerScenario("drought")}
            className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold"
          >
            Drought Spike
          </button>
          <button
            onClick={() => onTriggerScenario("pest_risk")}
            className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold"
          >
            Pest Humidity
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <Droplets className="w-3.5 h-3.5 text-sky-600" /> Moisture
          </div>
          <div className="text-lg font-bold text-slate-900">{latest?.moisture_pct ?? "--"}%</div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <Thermometer className="w-3.5 h-3.5 text-santra-600" /> Canopy Temp
          </div>
          <div className="text-lg font-bold text-slate-900">{latest?.canopy_temp_c ?? "--"}°C</div>
        </div>
        <div
          className={`rounded-xl border p-2.5 ${
            windUnsafe ? "bg-red-50 border-red-200" : "bg-emerald-50/70 border-emerald-200"
          }`}
        >
          <div className="flex items-center gap-1 text-[11px] text-slate-600">
            <Wind className={`w-3.5 h-3.5 ${windUnsafe ? "text-red-600" : "text-emerald-600"}`} /> Wind
          </div>
          <div className={`text-lg font-bold ${windUnsafe ? "text-red-700" : "text-emerald-800"}`}>
            {latest?.wind_speed_kmh ?? "--"} km/h
          </div>
        </div>
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history} margin={{ top: 6, right: 12, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="recorded_at" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="moisture_pct"
              name="Moisture %"
              stroke="#0284c7"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="wind_speed_kmh"
              name="Wind km/h"
              stroke="#ea580c"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

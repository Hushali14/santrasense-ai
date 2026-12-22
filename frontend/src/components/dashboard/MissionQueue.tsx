import { useState } from "react";
import { ShieldCheck, ShieldAlert, Send, Eye, XCircle, Plane } from "lucide-react";
import type { Mission } from "../../types";

interface Props {
  missions: Mission[];
  windKmh: number;
  windLimit: number;
  onGenerate: () => Promise<void>;
  onDecide: (missionId: string, decision: "approve" | "reject" | "rescout") => Promise<void>;
  onSelectMission: (mission: Mission) => void;
}

export function MissionQueue({
  missions,
  windKmh,
  windLimit,
  onGenerate,
  onDecide,
  onSelectMission,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const windLocked = windKmh > windLimit;

  const handleGenerate = async () => {
    setBusy(true);
    setError("");
    try {
      await onGenerate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate mission.");
    } finally {
      setBusy(false);
    }
  };

  const handleDecide = async (missionId: string, decision: "approve" | "reject" | "rescout") => {
    setBusy(true);
    setError("");
    try {
      await onDecide(missionId, decision);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action blocked.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Plane className="w-4 h-4 text-santra-600" />
            Precision Spray Queue (Human-in-the-Loop)
          </h3>
          <p className="text-xs text-slate-500">
            Targeted GeoJSON polygons · Farmer approves before dispatch
          </p>
        </div>
        <button
          disabled={busy}
          onClick={handleGenerate}
          className="px-3 py-1.5 rounded-xl bg-orchard-800 hover:bg-orchard-950 text-white text-xs font-semibold transition disabled:opacity-50"
        >
          + Generate Mission
        </button>
      </div>

      <div
        className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium border ${
          windLocked
            ? "bg-red-50 border-red-200 text-red-800"
            : "bg-emerald-50 border-emerald-200 text-emerald-800"
        }`}
      >
        {windLocked ? <ShieldAlert className="w-4 h-4 shrink-0" /> : <ShieldCheck className="w-4 h-4 shrink-0" />}
        <span>
          {windLocked
            ? `Safety Lock Active: Wind is ${windKmh} km/h (max ${windLimit} km/h) — spray approval blocked.`
            : `Pre-flight Safety Check PASS: Wind ${windKmh} km/h (≤ ${windLimit} km/h limit).`}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {missions.length === 0 ? (
        <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 text-center">
          Click <strong>+ Generate Mission</strong> to compute targeted spray polygons, waypoints, and water/chemical savings for critical zones.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
          {missions.map((m) => (
            <div
              key={m.mission_id}
              onClick={() => onSelectMission(m)}
              className="rounded-xl border border-slate-200 hover:border-santra-500 p-3 cursor-pointer transition bg-slate-50/50 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {m.mission_id} · Zones: {m.target_zones.join(", ")}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    m.status === "approved_dispatched"
                      ? "bg-emerald-100 text-emerald-800"
                      : m.status === "pending_approval"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {m.status.replace(/_/g, " ")}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="bg-white rounded-lg p-1.5 border border-slate-100">
                  <div className="text-slate-400">Chemical Saved</div>
                  <div className="font-bold text-emerald-700">{m.chemical_saved_pct}%</div>
                </div>
                <div className="bg-white rounded-lg p-1.5 border border-slate-100">
                  <div className="text-slate-400">Water Saved</div>
                  <div className="font-bold text-sky-700">{m.water_saved_liters} L</div>
                </div>
                <div className="bg-white rounded-lg p-1.5 border border-slate-100">
                  <div className="text-slate-400">Est. Saved</div>
                  <div className="font-bold text-santra-700">₹{m.cost_saved_inr.toLocaleString("en-IN")}</div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                Spraying <strong>{m.targeted_spray_acres}</strong> of {m.total_orchard_acres} acres · Est. {m.estimated_flight_min} min flight
              </div>

              {m.status === "pending_approval" && (
                <div className="flex flex-wrap gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    disabled={busy}
                    onClick={() => handleDecide(m.mission_id, "approve")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDecide(m.mission_id, "rescout")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" /> Manual Scout
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDecide(m.mission_id, "reject")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

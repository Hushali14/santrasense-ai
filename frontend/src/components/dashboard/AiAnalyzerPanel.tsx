import { useState } from "react";
import { Upload, Sparkles, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { api, assetUrl } from "../../api";
import type { AnalysisResult, Zone } from "../../types";

interface Props {
  zones: Zone[];
  selectedZoneId: string;
  onAnalysisComplete: () => Promise<void>;
}

export function AiAnalyzerPanel({ zones, selectedZoneId, onAnalysisComplete }: Props) {
  const [targetZone, setTargetZone] = useState(selectedZoneId || "Z-B2");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.analyzeImage(targetZone, file);
      setResult(res);
      await onAnalysisComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-santra-600" />
            Live AI Fruit & Disease Detector
          </h3>
          <p className="text-xs text-slate-500">
            Upload a UAV or mobile citrus image to update the GIS zone immediately
          </p>
        </div>
        <select
          value={targetZone}
          onChange={(e) => setTargetZone(e.target.value)}
          className="text-xs font-medium border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
        >
          {zones.map((z) => (
            <option key={z.zone_id} value={z.zone_id}>
              {z.zone_id}
            </option>
          ))}
        </select>
      </div>

      <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-santra-500 rounded-xl p-4 cursor-pointer bg-slate-50/70 transition text-center">
        <Upload className="w-5 h-5 text-santra-600 mb-1" />
        <span className="text-xs font-semibold text-slate-700">
          {loading ? "Analyzing citrus imagery..." : "Click to upload leaf / orange photo"}
        </span>
        <span className="text-[11px] text-slate-400 mt-0.5">
          Tip: name a file with <code>canker</code>, <code>miner</code>, <code>yellow</code>, or <code>healthy</code> for quick scenario checks
        </span>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          disabled={loading}
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </label>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
          {error}
        </div>
      )}

      {result && (
        <div className="border border-slate-200 rounded-xl p-3 space-y-2.5 bg-slate-50/60">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <img
              src={assetUrl(result.annotated_image_url)}
              alt="AI annotated detection"
              className="w-full h-36 object-cover rounded-lg border border-slate-200 bg-white"
            />
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{result.detected_issue}</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    result.severity === "high"
                      ? "bg-red-100 text-red-700"
                      : result.severity === "medium"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {Math.round(result.confidence * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-3 text-slate-600">
                <span>
                  Ripe: <strong className="text-santra-600">{result.fruit_counts.harvest_ready}</strong>
                </span>
                <span>
                  Unripe: <strong className="text-emerald-700">{result.fruit_counts.unripe}</strong>
                </span>
                <span className="inline-flex items-center gap-0.5 text-slate-400">
                  <Clock className="w-3 h-3" /> {result.response_time_ms} ms
                </span>
              </div>

              <p className="text-slate-700 leading-relaxed">{result.recommendation_en}</p>

              {result.needs_manual_scouting ? (
                <div className="flex items-start gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Confidence &lt; 70% — Auto-spray suppressed. Manual scout advised.</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Zone {result.zone_id} updated on GIS map
                </div>
              )}
            </div>
          </div>
          <p className="text-[10px] text-slate-400">Engine: {result.model_source}</p>
        </div>
      )}
    </div>
  );
}

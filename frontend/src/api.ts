import type {
  AlertItem,
  AnalysisResult,
  MetricsSummary,
  Mission,
  SensorReading,
  TreeNode,
  Zone,
} from "./types";

const BASE = import.meta.env.VITE_API_URL || "";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) message = err.detail;
    } catch {
      // ignore non-json error bodies
    }
    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return res.json() as Promise<T>;
}

export const api = {
  getZones: () =>
    request<{ orchard_name: string; center: [number, number]; total_acres: number; zones: Zone[] }>(
      "/api/orchard/zones"
    ),
  getTrees: (zoneId?: string) =>
    request<{ trees: TreeNode[] }>(
      zoneId ? `/api/orchard/trees?zone_id=${encodeURIComponent(zoneId)}` : "/api/orchard/trees"
    ),
  getSensors: () =>
    request<{ latest: SensorReading; wind_safety_limit_kmh: number; history: SensorReading[] }>(
      "/api/sensors/latest"
    ),
  simulateSensor: (scenario: "normal" | "drought" | "high_wind" | "pest_risk", zone_id = "Z-B2") =>
    request<{ reading: SensorReading; wind_safety_limit_kmh: number }>("/api/sensors/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario, zone_id }),
    }),
  analyzeImage: (zoneId: string, file: File) => {
    const form = new FormData();
    form.append("zone_id", zoneId);
    form.append("file", file);
    return request<AnalysisResult>("/api/ai/analyze", { method: "POST", body: form });
  },
  getMissions: () => request<{ missions: Mission[] }>("/api/missions"),
  generateMission: (targetZoneIds?: string[]) =>
    request<Mission>("/api/missions/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_zone_ids: targetZoneIds ?? null }),
    }),
  decideMission: (missionId: string, decision: "approve" | "reject" | "rescout", note = "") =>
    request<Mission>(`/api/missions/${encodeURIComponent(missionId)}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approved_by: "Orchard Owner", decision, note }),
    }),
  getAlerts: () => request<{ alerts: AlertItem[] }>("/api/alerts"),
  getMetrics: () => request<MetricsSummary>("/api/metrics/summary"),
  resetDemo: () => request<{ status: string }>("/api/demo/reset", { method: "POST" }),
};

export const assetUrl = (path: string) => (path.startsWith("http") ? path : `${BASE}${path}`);

import type {
  AlertItem,
  AnalysisResult,
  AuthorizedWorker,
  CameraEvent,
  DailyCheck,
  DailyCheckResponse,
  MetricsSummary,
  Mission,
  OrchardDevice,
  OrganicGuideItem,
  RealtimeStatus,
  SensorReading,
  TreeNode,
  VoiceCommandLog,
  VoiceCommandResponse,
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
  getOrganicGuide: () =>
    request<{
      disclaimer_en: string;
      disclaimer_mr: string;
      disclaimer_hi: string;
      items: OrganicGuideItem[];
    }>("/api/organic/guide"),
  getDailyChecks: (zoneId?: string) =>
    request<{ today_checks: number; streak_days: number; checks: DailyCheck[] }>(
      zoneId ? `/api/monitoring/daily?zone_id=${encodeURIComponent(zoneId)}` : "/api/monitoring/daily"
    ),
  submitDailyCheck: (payload: {
    zone_id: string;
    leaf_condition: "green" | "yellow" | "spotted";
    fruit_drop: "none" | "low" | "medium" | "high";
    soil_feel: "moist" | "normal" | "dry";
    note?: string;
  }) =>
    request<DailyCheckResponse>("/api/monitoring/daily", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  getRealtime: () => request<RealtimeStatus>("/api/monitoring/realtime"),
  getDevices: () => request<{ devices: OrchardDevice[]; logs: VoiceCommandLog[] }>("/api/devices/status"),
  toggleDevice: (deviceId: string, status?: "ON" | "OFF") =>
    request<{ device: OrchardDevice }>(`/api/devices/${encodeURIComponent(deviceId)}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: status ?? null, updated_by: "manual_ui" }),
    }),
  sendVoiceCommand: (transcript: string, lang: "en" | "hi" | "mr") =>
    request<VoiceCommandResponse>("/api/voice/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript, lang }),
    }),
  getWorkers: () => request<{ workers: AuthorizedWorker[]; events: CameraEvent[] }>("/api/security/workers"),
  addWorker: (payload: {
    name: string;
    role: string;
    zone_access: string;
    phone?: string;
    file: File;
  }) => {
    const form = new FormData();
    form.append("name", payload.name);
    form.append("role", payload.role);
    form.append("zone_access", payload.zone_access);
    form.append("phone", payload.phone ?? "");
    form.append("file", payload.file);
    return request<{ worker: AuthorizedWorker; engine: string }>("/api/security/workers", {
      method: "POST",
      body: form,
    });
  },
  toggleWorker: (workerId: string) =>
    request<{ worker: AuthorizedWorker }>(`/api/security/workers/${encodeURIComponent(workerId)}/toggle`, {
      method: "PATCH",
    }),
  deleteWorker: (workerId: string) =>
    request<{ status: string }>(`/api/security/workers/${encodeURIComponent(workerId)}`, {
      method: "DELETE",
    }),
  analyzeCameraFrame: (zoneId: string, file: File) => {
    const form = new FormData();
    form.append("zone_id", zoneId);
    form.append("file", file);
    return request<{ event: CameraEvent; engine: string; notification_suppressed: boolean }>(
      "/api/security/camera/analyze",
      { method: "POST", body: form }
    );
  },
  resetDemo: () => request<{ status: string }>("/api/demo/reset", { method: "POST" }),
};

export const assetUrl = (path: string) => (path.startsWith("http") ? path : `${BASE}${path}`);

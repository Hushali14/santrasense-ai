import { useCallback, useEffect, useState } from "react";
import {
  Citrus,
  LayoutDashboard,
  Smartphone,
  Calculator,
  RotateCcw,
  Bell,
  ShieldCheck,
  ShieldAlert,
  Droplets,
  Gauge,
  Mic,
} from "lucide-react";
import { api } from "./api";
import { UI_TEXT } from "./i18n/translations";
import type { AlertItem, Lang, MetricsSummary, Mission, SensorReading, TreeNode, Zone } from "./types";
import { OrchardMap } from "./components/map/OrchardMap";
import { AiAnalyzerPanel } from "./components/dashboard/AiAnalyzerPanel";
import { SensorPanel } from "./components/dashboard/SensorPanel";
import { MissionQueue } from "./components/dashboard/MissionQueue";
import { FarmerMobileView } from "./components/farmer/FarmerMobileView";
import { RoiCalculator } from "./components/farmer/RoiCalculator";
import { VoiceControlPanel } from "./components/smart/VoiceControlPanel";
import { AuthorizedWorkersPanel } from "./components/smart/AuthorizedWorkersPanel";

type Tab = "command" | "farmer" | "smart" | "roi";

export default function App() {
  const [tab, setTab] = useState<Tab>("command");
  const [lang, setLang] = useState<Lang>("en");
  const [center, setCenter] = useState<[number, number]>([21.2725, 78.5872]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [trees, setTrees] = useState<TreeNode[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState("Z-B2");
  const [sensorLatest, setSensorLatest] = useState<SensorReading | null>(null);
  const [sensorHistory, setSensorHistory] = useState<SensorReading[]>([]);
  const [windLimit, setWindLimit] = useState(15);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [connError, setConnError] = useState("");
  const [lastLiveTick, setLastLiveTick] = useState<string>("");

  const t = UI_TEXT[lang];

  const loadAll = useCallback(async () => {
    try {
      const [zRes, tRes, sRes, mRes, aRes, kRes] = await Promise.all([
        api.getZones(),
        api.getTrees(),
        api.getSensors(),
        api.getMissions(),
        api.getAlerts(),
        api.getMetrics(),
      ]);
      setCenter(zRes.center);
      setZones(zRes.zones);
      setTrees(tRes.trees);
      setSensorLatest(sRes.latest);
      setSensorHistory(sRes.history);
      setWindLimit(sRes.wind_safety_limit_kmh);
      setMissions(mRes.missions);
      setActiveMission((prev) => {
        if (!prev) return mRes.missions[0] ?? null;
        return mRes.missions.find((m) => m.mission_id === prev.mission_id) ?? mRes.missions[0] ?? null;
      });
      setAlerts(aRes.alerts);
      setMetrics(kRes);
      setConnError("");
    } catch {
      setConnError("Backend API unreachable on port 8000. Run: uvicorn main:app --reload --port 8000 in backend/");
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(async () => {
      try {
        const rt = await api.getRealtime();
        setLastLiveTick(rt.updated_at.slice(11));
        setSensorLatest(rt.sensor);
      } catch {
        // silent poll retry
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const handleSimulate = async (scenario: "normal" | "drought" | "high_wind" | "pest_risk") => {
    await api.simulateSensor(scenario, selectedZoneId);
    await loadAll();
  };

  const handleGenerateMission = async () => {
    const created = await api.generateMission();
    setActiveMission(created);
    await loadAll();
  };

  const handleDecideMission = async (missionId: string, decision: "approve" | "reject" | "rescout") => {
    const updated = await api.decideMission(missionId, decision);
    setActiveMission(updated);
    await loadAll();
  };

  const handleReset = async () => {
    await api.resetDemo();
    setActiveMission(null);
    await loadAll();
  };

  const selectedZone = zones.find((z) => z.zone_id === selectedZoneId) ?? null;
  const pendingMission = missions.find((m) => m.status === "pending_approval") ?? null;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-orchard-950 text-white border-b border-emerald-900 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-santra-500 flex items-center justify-center shadow-md">
              <Citrus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight leading-tight">SantraSense AI</h1>
              <p className="text-[11px] text-emerald-200">{t.appTag}</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 bg-white/10 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setTab("command")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === "command" ? "bg-white text-orchard-950 shadow-sm" : "text-emerald-100 hover:bg-white/10"
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" /> {t.tabCommand}
            </button>
            <button
              onClick={() => setTab("farmer")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === "farmer" ? "bg-white text-orchard-950 shadow-sm" : "text-emerald-100 hover:bg-white/10"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> {t.tabFarmer}
            </button>
            <button
              onClick={() => setTab("smart")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === "smart" ? "bg-white text-orchard-950 shadow-sm" : "text-emerald-100 hover:bg-white/10"
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> {t.tabSmart}
            </button>
            <button
              onClick={() => setTab("roi")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === "roi" ? "bg-white text-orchard-950 shadow-sm" : "text-emerald-100 hover:bg-white/10"
              }`}
            >
              <Calculator className="w-3.5 h-3.5" /> {t.tabRoi}
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-100">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {t.liveLabel} {lastLiveTick || "SYNC"}
            </span>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-700 hover:bg-emerald-900 text-xs font-medium text-emerald-100 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-4 space-y-4">
        {connError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800">
            {connError}
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-emerald-600" /> Avg Health Score
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {metrics?.avg_health_score ?? "--"}<span className="text-xs font-medium text-slate-400">/100</span>
            </div>
            <div className="text-[10px] text-slate-400">
              {metrics?.total_acres ?? 20} acres · {metrics?.critical_zones ?? 0} critical
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-[11px] text-slate-500">Harvest Ready Ratio</div>
            <div className="text-xl font-extrabold text-santra-600 mt-0.5">
              {metrics?.harvest_ready_pct ?? "--"}%
            </div>
            <div className="text-[10px] text-slate-400">
              {metrics?.sample_ripe_fruits ?? 0} ripe · {metrics?.sample_unripe_fruits ?? 0} unripe
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-[11px] text-slate-500">Proj. Chemical Saved</div>
            <div className="text-xl font-extrabold text-emerald-700 mt-0.5">
              {metrics?.projected_chemical_saved_pct ?? "--"}%
            </div>
            <div className="text-[10px] text-slate-400">Targeted vs. blanket spray</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-sky-600" /> Water Saved
            </div>
            <div className="text-xl font-extrabold text-sky-700 mt-0.5">
              {metrics?.projected_water_saved_l?.toLocaleString("en-IN") ?? "--"} L
            </div>
            <div className="text-[10px] text-slate-400">Per spray round (ULV drone)</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm col-span-2 md:col-span-1">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              {metrics?.wind_safe_to_spray ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
              )}
              Spray Safety Gate
            </div>
            <div
              className={`text-lg font-extrabold mt-0.5 ${
                metrics?.wind_safe_to_spray ? "text-emerald-700" : "text-red-600"
              }`}
            >
              {metrics?.wind_safe_to_spray ? "PASS" : "LOCKED"}
            </div>
            <div className="text-[10px] text-slate-400">
              Wind {metrics?.current_wind_kmh ?? "--"} km/h (limit {windLimit})
            </div>
          </div>
        </div>

        {tab === "command" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2 space-y-4">
              <OrchardMap
                center={center}
                zones={zones}
                trees={trees}
                selectedZoneId={selectedZoneId}
                activeMission={activeMission}
                onSelectZone={setSelectedZoneId}
              />
              <SensorPanel
                latest={sensorLatest}
                history={sensorHistory}
                windLimit={windLimit}
                onTriggerScenario={handleSimulate}
              />
            </div>

            <div className="space-y-4">
              {selectedZone && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-santra-600">{selectedZone.zone_id} · {selectedZone.block_label}</div>
                      <h3 className="text-sm font-bold text-slate-900">{selectedZone.name}</h3>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        selectedZone.status === "critical"
                          ? "bg-red-100 text-red-700"
                          : selectedZone.status === "watch"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {selectedZone.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Issue: <strong className="text-slate-900">{selectedZone.dominant_issue}</strong> ({Math.round(selectedZone.confidence * 100)}% conf.)
                  </p>
                  <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    {selectedZone.recommended_action_en}
                  </p>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>{selectedZone.tree_count} trees ({selectedZone.area_acres} ac)</span>
                    <span>Moisture: <b>{selectedZone.moisture_pct}%</b></span>
                    <span>Ripe: <b>{selectedZone.ripe_fruit_pct}%</b></span>
                  </div>
                </div>
              )}

              <AiAnalyzerPanel
                zones={zones}
                selectedZoneId={selectedZoneId}
                onAnalysisComplete={loadAll}
              />

              <MissionQueue
                missions={missions}
                windKmh={metrics?.current_wind_kmh ?? 8.5}
                windLimit={windLimit}
                onGenerate={handleGenerateMission}
                onDecide={handleDecideMission}
                onSelectMission={(m) => setActiveMission(m)}
              />

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-santra-600" />
                  Actionable Alerts ({alerts.length})
                </h3>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-2.5 text-xs space-y-0.5 ${
                        a.severity === "critical"
                          ? "bg-red-50/80 border-red-200"
                          : "bg-amber-50/80 border-amber-200"
                      }`}
                    >
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{a.title}</span>
                        <span className="text-[10px] text-slate-500">{a.zone_id}</span>
                      </div>
                      <p className="text-slate-600">{a.message_en}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "farmer" && (
          <FarmerMobileView
            lang={lang}
            onChangeLang={setLang}
            zones={zones}
            pendingMission={pendingMission}
            windKmh={metrics?.current_wind_kmh ?? 8.5}
            windLimit={windLimit}
            onDecide={handleDecideMission}
            onRefreshAll={loadAll}
          />
        )}

        {tab === "smart" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <VoiceControlPanel lang={lang} onChangeLang={setLang} onStateChange={loadAll} />
            <AuthorizedWorkersPanel lang={lang} zones={zones} onRefreshAll={loadAll} />
          </div>
        )}

        {tab === "roi" && <RoiCalculator />}
      </main>
    </div>
  );
}

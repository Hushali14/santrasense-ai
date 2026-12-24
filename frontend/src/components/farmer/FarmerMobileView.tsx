import { useEffect, useState } from "react";
import {
  Volume2,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Eye,
  Droplets,
  Home,
  Camera,
  CalendarCheck,
  Leaf,
  AlertTriangle,
  Flame,
  Info,
  Mic,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { api, assetUrl } from "../../api";
import { UI_TEXT } from "../../i18n/translations";
import { VoiceControlPanel } from "../smart/VoiceControlPanel";
import type {
  AnalysisResult,
  DailyCheck,
  DailyCheckResponse,
  Lang,
  Mission,
  OrganicGuideItem,
  OrganicTreatment,
  Zone,
} from "../../types";

type FarmerSubTab = "home" | "scan" | "voice" | "daily" | "organic";

interface Props {
  lang: Lang;
  onChangeLang: (l: Lang) => void;
  zones: Zone[];
  pendingMission: Mission | null;
  windKmh: number;
  windLimit: number;
  onDecide: (missionId: string, decision: "approve" | "rescout") => Promise<void>;
  onRefreshAll: () => Promise<void>;
}

export function FarmerMobileView({
  lang,
  onChangeLang,
  zones,
  pendingMission,
  windKmh,
  windLimit,
  onDecide,
  onRefreshAll,
}: Props) {
  const t = UI_TEXT[lang];
  const [subTab, setSubTab] = useState<FarmerSubTab>("home");
  const [msg, setMsg] = useState("");
  const [scanZone, setScanZone] = useState("Z-B2");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<AnalysisResult | null>(null);
  const [scanError, setScanError] = useState("");

  // Daily Check state
  const [dailyZone, setDailyZone] = useState("Z-B2");
  const [leaf, setLeaf] = useState<"green" | "yellow" | "spotted">("green");
  const [drop, setDrop] = useState<"none" | "low" | "medium" | "high">("none");
  const [soil, setSoil] = useState<"moist" | "normal" | "dry">("normal");
  const [note, setNote] = useState("");
  const [dailyHistory, setDailyHistory] = useState<DailyCheck[]>([]);
  const [streakDays, setStreakDays] = useState(0);
  const [todayChecks, setTodayChecks] = useState(0);
  const [dailySaved, setDailySaved] = useState<DailyCheckResponse | null>(null);
  const [dailyBusy, setDailyBusy] = useState(false);

  // Organic Guide state
  const [guideItems, setGuideItems] = useState<OrganicGuideItem[]>([]);
  const [guideDisclaimer, setGuideDisclaimer] = useState("");
  const [openGuideIssue, setOpenGuideIssue] = useState<string | null>(null);

  const windLocked = windKmh > windLimit;

  const loadDaily = async () => {
    try {
      const res = await api.getDailyChecks();
      setDailyHistory(res.checks);
      setStreakDays(res.streak_days);
      setTodayChecks(res.today_checks);
    } catch {
      // keep existing UI
    }
  };

  const loadGuide = async () => {
    try {
      const res = await api.getOrganicGuide();
      setGuideItems(res.items);
      setGuideDisclaimer(
        lang === "mr" ? res.disclaimer_mr : lang === "hi" ? res.disclaimer_hi : res.disclaimer_en
      );
      if (!openGuideIssue && res.items[0]) setOpenGuideIssue(res.items[0].issue);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadDaily();
    loadGuide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const pick = (en?: string, mr?: string, hi?: string) =>
    (lang === "mr" ? mr : lang === "hi" ? hi : en) || en || "";

  const handleAction = async (decision: "approve" | "rescout") => {
    if (!pendingMission) return;
    setMsg("");
    try {
      await onDecide(pendingMission.mission_id, decision);
      setMsg(decision === "approve" ? "Approved!" : "Manual scout requested.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Action failed.");
    }
  };

  const handleScanUpload = async (file: File | null) => {
    if (!file) return;
    setScanLoading(true);
    setScanError("");
    try {
      const res = await api.analyzeImage(scanZone, file);
      setScanResult(res);
      await onRefreshAll();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setScanLoading(false);
    }
  };

  const handleSaveDaily = async () => {
    setDailyBusy(true);
    setDailySaved(null);
    try {
      const res = await api.submitDailyCheck({
        zone_id: dailyZone,
        leaf_condition: leaf,
        fruit_drop: drop,
        soil_feel: soil,
        note,
      });
      setDailySaved(res);
      setNote("");
      await Promise.all([loadDaily(), onRefreshAll()]);
    } finally {
      setDailyBusy(false);
    }
  };

  const renderTreatmentCard = (tx: OrganicTreatment, idx: number) => (
    <div key={idx} className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 space-y-1">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-extrabold text-emerald-950">{tx.name}</span>
        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900">
          {tx.type}
        </span>
      </div>
      <div className="text-[11px] text-emerald-900">
        <b>Dose:</b> {tx.dosage}
      </div>
      <div className="text-[11px] text-emerald-800">
        <b>When:</b> {tx.timing}
      </div>
      <p className="text-xs text-slate-700 leading-relaxed">{pick(tx.steps_en, tx.steps_mr, tx.steps_hi)}</p>
      <button
        onClick={() => speak(`${tx.name}. ${tx.dosage}. ${pick(tx.steps_en, tx.steps_mr, tx.steps_hi)}`)}
        className="inline-flex items-center gap-1 text-[11px] font-bold text-orchard-800 pt-0.5"
      >
        <Volume2 className="w-3.5 h-3.5" /> {t.listenBtn}
      </button>
    </div>
  );

  const trendData = [...dailyHistory]
    .reverse()
    .slice(-10)
    .map((d) => ({
      date: d.check_date.slice(5),
      score: d.health_score,
      zone: d.zone_id,
    }));

  return (
    <div className="max-w-md mx-auto bg-slate-900 rounded-[2.2rem] p-2.5 shadow-2xl border border-slate-700">
      <div className="bg-slate-50 rounded-[1.6rem] overflow-hidden flex flex-col min-h-[680px]">
        {/* Header */}
        <div className="bg-orchard-950 text-white px-4 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">{t.farmerTitle}</h2>
              <p className="text-[11px] text-emerald-200">{t.farmerSubtitle}</p>
            </div>
            <div className="flex gap-1 bg-white/10 p-1 rounded-lg text-[11px] font-bold">
              {(["en", "mr", "hi"] as Lang[]).map((code) => (
                <button
                  key={code}
                  onClick={() => onChangeLang(code)}
                  className={`px-2 py-0.5 rounded-md transition ${
                    lang === code ? "bg-santra-500 text-white" : "text-emerald-100 hover:bg-white/10"
                  }`}
                >
                  {code === "en" ? "EN" : code === "mr" ? "मर" : "हि"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={`flex-1 flex items-center gap-1.5 text-[11px] font-semibold rounded-xl px-2.5 py-1.5 ${
                windLocked
                  ? "bg-red-500/20 text-red-100 border border-red-400/40"
                  : "bg-emerald-500/20 text-emerald-100"
              }`}
            >
              {windLocked ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {windLocked ? `${t.windLocked} (${windKmh})` : `${t.windSafe} (${windKmh})`}
              </span>
            </div>
            <div className="inline-flex items-center gap-1 bg-santra-500/25 border border-santra-400/40 text-santra-100 text-[11px] font-bold rounded-xl px-2.5 py-1.5">
              <Flame className="w-3.5 h-3.5 text-santra-300" /> {streakDays}d
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 pb-5">
          {subTab === "home" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSubTab("scan")}
                  className="rounded-2xl bg-santra-600 hover:bg-santra-700 text-white p-3.5 text-left space-y-1 shadow-sm transition"
                >
                  <Camera className="w-6 h-6" />
                  <div className="text-sm font-extrabold">{t.navScan}</div>
                  <div className="text-[10px] text-orange-100">Leaf / Fruit Photo</div>
                </button>
                <button
                  onClick={() => setSubTab("daily")}
                  className="rounded-2xl bg-orchard-800 hover:bg-orchard-950 text-white p-3.5 text-left space-y-1 shadow-sm transition"
                >
                  <CalendarCheck className="w-6 h-6" />
                  <div className="text-sm font-extrabold">{t.navDaily}</div>
                  <div className="text-[10px] text-emerald-100">
                    {t.todayLabel}: {todayChecks}
                  </div>
                </button>
              </div>

              {pendingMission ? (
                <div className="rounded-2xl bg-santra-50 border-2 border-santra-500 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-santra-700">
                      {pendingMission.mission_id} · {pendingMission.target_zones.join(", ")}
                    </span>
                    <span className="text-xs font-bold text-emerald-700">
                      -{pendingMission.chemical_saved_pct}% spray
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleAction("approve")}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <CheckCircle2 className="w-4 h-4" /> {t.approveBtn}
                    </button>
                    <button
                      onClick={() => handleAction("rescout")}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 text-xs font-bold"
                    >
                      <Eye className="w-4 h-4" /> {t.scoutBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-center text-slate-500 bg-white rounded-xl border border-slate-200 p-3">
                  {t.noPending}
                </div>
              )}

              {msg && (
                <div className="text-xs font-semibold text-center bg-slate-200 text-slate-800 rounded-lg py-1.5 px-2">
                  {msg}
                </div>
              )}

              <div className="space-y-2.5">
                {zones.map((z) => {
                  const badge =
                    z.status === "critical"
                      ? "bg-red-100 text-red-700 border-red-200"
                      : z.status === "watch"
                        ? "bg-amber-100 text-amber-800 border-amber-200"
                        : "bg-emerald-100 text-emerald-800 border-emerald-200";
                  const label = z.status === "critical" ? t.critical : z.status === "watch" ? t.watch : t.healthy;
                  const rec = pick(z.recommended_action_en, z.recommended_action_mr, z.recommended_action_hi);
                  return (
                    <div key={z.zone_id} className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {z.zone_id} · {z.block_label}
                          </div>
                          <div className="text-[11px] text-slate-500">{z.dominant_issue}</div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge}`}>
                          {label}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">{rec}</p>

                      {z.confidence < 0.7 && (
                        <div className="text-[11px] font-medium text-amber-800 bg-amber-50 rounded-lg px-2 py-1">
                          {t.manualNote}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-sky-600" /> {t.moisture}: <b>{z.moisture_pct}%</b>
                        </span>
                        <span>
                          {t.ripeReady}: <b className="text-santra-600">{z.ripe_fruit_pct}%</b>
                        </span>
                        <button
                          onClick={() => speak(`${z.zone_id}. ${rec}`)}
                          className="inline-flex items-center gap-1 text-orchard-800 font-bold"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> {t.listenBtn}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {subTab === "scan" && (
            <div className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                <h3 className="text-sm font-extrabold text-slate-900">{t.scanTitle}</h3>
                <p className="text-xs text-slate-500">{t.scanSubtitle}</p>

                <select
                  value={scanZone}
                  onChange={(e) => setScanZone(e.target.value)}
                  className="w-full text-sm font-bold border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                >
                  {zones.map((z) => (
                    <option key={z.zone_id} value={z.zone_id}>
                      {z.name}
                    </option>
                  ))}
                </select>

                <label className="flex flex-col items-center justify-center rounded-2xl bg-santra-600 hover:bg-santra-700 text-white py-6 px-4 cursor-pointer text-center shadow-md transition">
                  <Camera className="w-9 h-9 mb-1.5" />
                  <span className="text-sm font-extrabold">
                    {scanLoading ? "Analyzing..." : t.takePhotoBtn}
                  </span>
                  <span className="text-[11px] text-orange-100 mt-0.5">
                    Works with phone camera or gallery photo
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    disabled={scanLoading}
                    onChange={(e) => handleScanUpload(e.target.files?.[0] ?? null)}
                  />
                </label>

                {scanError && (
                  <div className="text-xs bg-red-50 border border-red-200 text-red-700 rounded-xl p-2.5">
                    {scanError}
                  </div>
                )}
              </div>

              {scanResult && (
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3">
                  <img
                    src={assetUrl(scanResult.annotated_image_url)}
                    alt="Scanned orange plant"
                    className="w-full h-44 object-cover rounded-xl border border-slate-200"
                  />

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{scanResult.detected_issue}</div>
                      <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {scanResult.stage?.replace("_", " ")} · {t.confidence}:{" "}
                        {Math.round(scanResult.confidence * 100)}%
                      </span>
                    </div>
                    <button
                      onClick={() =>
                        speak(
                          `${scanResult.detected_issue}. ${pick(
                            scanResult.recommendation_en,
                            scanResult.recommendation_mr,
                            scanResult.recommendation_hi
                          )}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orchard-100 text-orchard-800 text-xs font-bold"
                    >
                      <Volume2 className="w-4 h-4" /> {t.listenBtn}
                    </button>
                  </div>

                  <p className="text-xs text-slate-800 leading-relaxed bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    {pick(scanResult.recommendation_en, scanResult.recommendation_mr, scanResult.recommendation_hi)}
                  </p>

                  {scanResult.needs_manual_scouting && (
                    <div className="flex items-start gap-1.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{t.manualNote}</span>
                    </div>
                  )}

                  {scanResult.early_care_en && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 text-xs">
                      <div className="font-bold text-amber-900 mb-0.5">{t.earlyCareHeading}</div>
                      <p className="text-slate-700">
                        {pick(scanResult.early_care_en, scanResult.early_care_mr, scanResult.early_care_hi)}
                      </p>
                    </div>
                  )}

                  {scanResult.organic_treatments && scanResult.organic_treatments.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1">
                        <Leaf className="w-4 h-4 text-emerald-600" /> {t.organicHeading}
                      </div>
                      {scanResult.organic_treatments.map((tx, idx) => renderTreatmentCard(tx, idx))}
                    </div>
                  )}

                  <div className="flex items-start gap-1.5 text-[10px] text-slate-500">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {pick(
                        scanResult.safety_disclaimer_en,
                        scanResult.safety_disclaimer_mr,
                        scanResult.safety_disclaimer_hi
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {subTab === "daily" && (
            <div className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">{t.dailyTitle}</h3>
                  <span className="text-[11px] font-bold text-santra-700 bg-santra-50 px-2 py-0.5 rounded-full">
                    {t.streakLabel}: {streakDays}
                  </span>
                </div>

                <select
                  value={dailyZone}
                  onChange={(e) => setDailyZone(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                >
                  {zones.map((z) => (
                    <option key={z.zone_id} value={z.zone_id}>
                      {z.zone_id} · {z.name}
                    </option>
                  ))}
                </select>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">{t.leafQ}</div>
                  <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                    {([
                      ["green", t.leafGreen, "bg-emerald-600"],
                      ["yellow", t.leafYellow, "bg-amber-500"],
                      ["spotted", t.leafSpotted, "bg-red-600"],
                    ] as const).map(([val, label, activeBg]) => (
                      <button
                        key={val}
                        onClick={() => setLeaf(val)}
                        className={`py-2.5 rounded-xl border transition ${
                          leaf === val ? `${activeBg} text-white border-transparent` : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">{t.dropQ}</div>
                  <div className="grid grid-cols-4 gap-1.5 text-[11px] font-bold">
                    {([
                      ["none", t.dropNone],
                      ["low", t.dropLow],
                      ["medium", t.dropMedium],
                      ["high", t.dropHigh],
                    ] as const).map(([val, label]) => (
                      <button
                        key={val}
                        onClick={() => setDrop(val)}
                        className={`py-2 rounded-xl border transition ${
                          drop === val
                            ? "bg-orchard-800 text-white border-transparent"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">{t.soilQ}</div>
                  <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                    {([
                      ["moist", t.soilMoist],
                      ["normal", t.soilNormal],
                      ["dry", t.soilDry],
                    ] as const).map(([val, label]) => (
                      <button
                        key={val}
                        onClick={() => setSoil(val)}
                        className={`py-2.5 rounded-xl border transition ${
                          soil === val
                            ? "bg-sky-600 text-white border-transparent"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note (e.g. ants near trunk)"
                  className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                />

                <button
                  disabled={dailyBusy}
                  onClick={handleSaveDaily}
                  className="w-full py-3 rounded-xl bg-santra-600 hover:bg-santra-700 text-white text-sm font-extrabold shadow-sm disabled:opacity-60"
                >
                  {dailyBusy ? "Saving..." : t.saveCheck}
                </button>
              </div>

              {dailySaved && (
                <div className="bg-white rounded-2xl border-2 border-emerald-500 p-3.5 space-y-2">
                  <div className="text-xs font-extrabold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> {t.savedBanner}
                  </div>
                  <div className="text-xs text-slate-800">
                    Score: <b>{dailySaved.check.health_score}/100</b> · Issue: <b>{dailySaved.check.suggested_issue}</b>
                  </div>
                  <p className="text-xs text-slate-700">
                    {pick(dailySaved.early_care_en, dailySaved.early_care_mr, dailySaved.early_care_hi)}
                  </p>
                  {dailySaved.organic_treatments[0] && renderTreatmentCard(dailySaved.organic_treatments[0], 0)}
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
                <h4 className="text-xs font-extrabold text-slate-900">{t.trendHeading}</h4>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#059669"
                        fill="#a7f3d0"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {subTab === "voice" && (
            <VoiceControlPanel lang={lang} compact onStateChange={onRefreshAll} />
          )}

          {subTab === "organic" && (
            <div className="space-y-2.5">
              <div className="bg-emerald-900 text-white rounded-2xl p-3.5">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-emerald-300" /> {t.organicGuideTitle}
                </h3>
                <p className="text-[11px] text-emerald-100 mt-0.5">{t.organicGuideSub}</p>
              </div>

              {guideItems.map((item) => {
                const isOpen = openGuideIssue === item.issue;
                return (
                  <div key={item.issue} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      onClick={() => setOpenGuideIssue(isOpen ? null : item.issue)}
                      className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-slate-900">{item.issue}</div>
                        <div className="text-[10px] text-slate-500 uppercase">{item.stage.replace("_", " ")}</div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          item.severity === "high"
                            ? "bg-red-100 text-red-700"
                            : item.severity === "medium"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {item.severity}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-3.5 pb-3.5 space-y-2 border-t border-slate-100 pt-2.5">
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {pick(item.rec_en, item.rec_mr, item.rec_hi)}
                        </p>
                        <div className="bg-amber-50 rounded-xl p-2 text-[11px] text-amber-900">
                          <b>{t.earlyCareHeading}:</b>{" "}
                          {pick(item.early_care_en, item.early_care_mr, item.early_care_hi)}
                        </div>
                        {item.organic_treatments.map((tx, idx) => renderTreatmentCard(tx, idx))}
                      </div>
                    )}
                  </div>
                );
              })}

              {guideDisclaimer && (
                <div className="text-[10px] text-slate-500 px-1 flex items-start gap-1">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{guideDisclaimer}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Android-style Bottom Navigation */}
        <nav className="bg-white border-t border-slate-200 grid grid-cols-5 px-1 py-1.5">
          {([
            ["home", t.navHome, Home],
            ["scan", t.navScan, Camera],
            ["voice", t.navVoice, Mic],
            ["daily", t.navDaily, CalendarCheck],
            ["organic", t.navOrganic, Leaf],
          ] as const).map(([key, label, Icon]) => {
            const active = subTab === key;
            return (
              <button
                key={key}
                onClick={() => setSubTab(key)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition ${
                  active ? "text-santra-600 bg-santra-50" : "text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

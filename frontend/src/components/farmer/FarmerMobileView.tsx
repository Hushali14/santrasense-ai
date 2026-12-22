import { useState } from "react";
import { Volume2, ShieldCheck, ShieldAlert, CheckCircle2, Eye, Droplets } from "lucide-react";
import { UI_TEXT } from "../../i18n/translations";
import type { Lang, Mission, Zone } from "../../types";

interface Props {
  lang: Lang;
  onChangeLang: (l: Lang) => void;
  zones: Zone[];
  pendingMission: Mission | null;
  windKmh: number;
  windLimit: number;
  onDecide: (missionId: string, decision: "approve" | "rescout") => Promise<void>;
}

export function FarmerMobileView({
  lang,
  onChangeLang,
  zones,
  pendingMission,
  windKmh,
  windLimit,
  onDecide,
}: Props) {
  const t = UI_TEXT[lang];
  const [msg, setMsg] = useState("");
  const windLocked = windKmh > windLimit;

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const getRec = (z: Zone) =>
    lang === "mr" ? z.recommended_action_mr : lang === "hi" ? z.recommended_action_hi : z.recommended_action_en;

  const handleAction = async (decision: "approve" | "rescout") => {
    if (!pendingMission) return;
    setMsg("");
    try {
      await onDecide(pendingMission.mission_id, decision);
      setMsg(decision === "approve" ? "Mission approved & queued for drone." : "Manual scout dispatched.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Action failed.");
    }
  };

  return (
    <div className="max-w-md mx-auto bg-slate-900 rounded-[2.2rem] p-3 shadow-2xl border border-slate-700">
      <div className="bg-slate-50 rounded-[1.6rem] overflow-hidden min-h-[600px]">
        <div className="bg-orchard-950 text-white px-4 py-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">{t.farmerTitle}</h2>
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

          <div
            className={`flex items-center gap-2 text-xs font-semibold rounded-xl px-3 py-2 ${
              windLocked ? "bg-red-500/20 text-red-100 border border-red-400/40" : "bg-emerald-500/20 text-emerald-100"
            }`}
          >
            {windLocked ? <ShieldAlert className="w-4 h-4 shrink-0" /> : <ShieldCheck className="w-4 h-4 shrink-0" />}
            {windLocked ? `${t.windLocked} (${windKmh} km/h)` : `${t.windSafe} (${windKmh} km/h)`}
          </div>
        </div>

        <div className="p-3 space-y-3">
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
            <div className="text-xs font-medium text-center bg-slate-200/80 text-slate-800 rounded-lg py-1.5 px-2">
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
              const rec = getRec(z);
              return (
                <div key={z.zone_id} className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{z.zone_id} · {z.block_label}</div>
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
                      className="inline-flex items-center gap-1 text-orchard-800 font-bold hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> {t.listenBtn}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

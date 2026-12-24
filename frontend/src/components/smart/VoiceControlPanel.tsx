import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Volume2, Power, Droplets, Cog, Lightbulb, ShieldCheck } from "lucide-react";
import { api } from "../../api";
import { UI_TEXT } from "../../i18n/translations";
import type { Lang, OrchardDevice, VoiceCommandLog } from "../../types";

interface Props {
  lang: Lang;
  onChangeLang?: (l: Lang) => void;
  compact?: boolean;
  onStateChange?: () => Promise<void>;
}

const QUICK_CHIPS: Record<Lang, string[]> = {
  en: [
    "Turn on the water pump.",
    "Stop the irrigation motor.",
    "Turn on zone A2 drip valve.",
    "Check wind safety.",
  ],
  hi: [
    "पानी का पंप चालू करो।",
    "सिंचाई मोटर बंद करो।",
    "ज़ोन A2 ड्रिप वाल्व चालू करो।",
    "हवा की स्थिति बताओ।",
  ],
  mr: [
    "पाण्याचा पंप सुरू करा.",
    "सिंचन मोटर बंद करा.",
    "झोन A2 ठिबक व्हॉल्व्ह सुरू करा.",
    "वाऱ्याची स्थिती सांगा.",
  ],
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceControlPanel({ lang, onChangeLang, compact = false, onStateChange }: Props) {
  const t = UI_TEXT[lang];
  const [devices, setDevices] = useState<OrchardDevice[]>([]);
  const [logs, setLogs] = useState<VoiceCommandLog[]>([]);
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const speechSupported = Boolean(getSpeechCtor());

  const loadDevices = async () => {
    try {
      const res = await api.getDevices();
      setDevices(res.devices);
      setLogs(res.logs);
    } catch {
      // keep existing UI state
    }
  };

  useEffect(() => {
    loadDevices();
    return () => {
      try {
        recogRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const runCommand = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.sendVoiceCommand(clean, lang);
      setDevices(res.devices);
      setLogs((prev) => [res.log, ...prev].slice(0, 12));
      const localized =
        lang === "mr"
          ? res.result.response_mr
          : lang === "hi"
            ? res.result.response_hi
            : res.result.response_en;
      setReply(localized);
      speak(localized);
      if (onStateChange) await onStateChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run command.");
    } finally {
      setBusy(false);
    }
  };

  const toggleListening = () => {
    setError("");
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setError("Voice recognition is not supported on this browser. Please use the command box or quick chips below.");
      return;
    }
    try {
      const recog = new Ctor();
      recog.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        setTranscript(spoken);
        if (spoken.trim()) {
          void runCommand(spoken);
        }
      };
      recog.onerror = (ev) => {
        setError(ev.error === "not-allowed" ? "Microphone permission denied. Use the typed command box below." : `Voice error: ${ev.error || "try again"}`);
        setListening(false);
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      recog.start();
      setListening(true);
    } catch {
      setError("Could not start microphone. Please use the typed command box or quick chips.");
      setListening(false);
    }
  };

  const handleManualToggle = async (device: OrchardDevice) => {
    try {
      const res = await api.toggleDevice(device.device_id);
      setDevices((prev) => prev.map((d) => (d.device_id === device.device_id ? res.device : d)));
      if (onStateChange) await onStateChange();
    } catch {
      setError("Failed to toggle device.");
    }
  };

  const deviceName = (d: OrchardDevice) =>
    lang === "mr" ? d.name_mr : lang === "hi" ? d.name_hi : d.name_en;

  const deviceIcon = (type: string) => {
    if (type === "pump") return <Droplets className="w-4 h-4" />;
    if (type === "motor") return <Cog className="w-4 h-4" />;
    if (type === "light") return <Lightbulb className="w-4 h-4" />;
    return <Power className="w-4 h-4" />;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Mic className="w-4 h-4 text-santra-600" /> {t.voiceTitle}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">{t.voiceSub}</p>
        </div>
        {onChangeLang && (
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg text-[11px] font-bold">
            {(["en", "hi", "mr"] as Lang[]).map((code) => (
              <button
                key={code}
                onClick={() => onChangeLang(code)}
                className={`px-2 py-0.5 rounded-md transition ${
                  lang === code ? "bg-orchard-950 text-white" : "text-slate-600 hover:bg-white"
                }`}
              >
                {code === "en" ? "EN" : code === "hi" ? "हिंदी" : "मराठी"}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Big Mic Trigger */}
      <button
        onClick={toggleListening}
        disabled={busy}
        className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-extrabold transition shadow-sm ${
          listening
            ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
            : "bg-orchard-950 hover:bg-orchard-800 text-white"
        }`}
      >
        {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        {listening ? t.micStop : t.micStart} ({lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN"})
      </button>

      {!speechSupported && (
        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
          Browser Web Speech API unavailable — use the typed command box or quick-tap chips below.
        </div>
      )}

      {/* Typed Backup Command Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runCommand(transcript);
        }}
        className="flex gap-2"
      >
        <input
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder={t.voicePlaceholder}
          className="flex-1 text-xs border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-santra-500"
        />
        <button
          type="submit"
          disabled={busy || !transcript.trim()}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-santra-600 hover:bg-santra-700 text-white text-xs font-bold disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" /> {t.voiceSend}
        </button>
      </form>

      {/* Quick-Tap Demo Command Chips */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_CHIPS[lang].map((chip) => (
          <button
            key={chip}
            disabled={busy}
            onClick={() => {
              setTranscript(chip);
              void runCommand(chip);
            }}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 text-slate-700 transition"
          >
            {chip}
          </button>
        ))}
      </div>

      {reply && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 flex items-start justify-between gap-2">
          <div className="text-xs font-semibold text-emerald-900 flex items-start gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{reply}</span>
          </div>
          <button
            onClick={() => speak(reply)}
            className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="text-xs bg-red-50 border border-red-200 text-red-700 rounded-xl px-3 py-2">
          {error}
        </div>
      )}

      {/* Live Simulated Orchard Devices */}
      <div className={`grid ${compact ? "grid-cols-2" : "grid-cols-2 md:grid-cols-4"} gap-2`}>
        {devices.map((d) => {
          const isOn = d.status === "ON";
          return (
            <button
              key={d.device_id}
              onClick={() => void handleManualToggle(d)}
              className={`rounded-xl border p-2.5 text-left transition ${
                isOn
                  ? "bg-emerald-600 border-emerald-700 text-white shadow-sm"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center justify-between">
                {deviceIcon(d.device_type)}
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                    isOn ? "bg-white text-emerald-700" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {d.status}
                </span>
              </div>
              <div className="text-[11px] font-bold mt-1.5 leading-snug">{deviceName(d)}</div>
              <div className={`text-[10px] mt-0.5 ${isOn ? "text-emerald-100" : "text-slate-400"}`}>
                Zone {d.zone_id}
              </div>
            </button>
          );
        })}
      </div>

      {/* Recent Voice Audit Log */}
      {!compact && logs.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Recent Voice Commands</div>
          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
            {logs.slice(0, 6).map((l) => (
              <div
                key={l.id}
                className="text-[11px] bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
              >
                <div className="truncate">
                  <span className="font-bold uppercase text-santra-600 mr-1.5">{l.language}</span>
                  <span className="text-slate-800">{l.transcript}</span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                  {l.intent}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

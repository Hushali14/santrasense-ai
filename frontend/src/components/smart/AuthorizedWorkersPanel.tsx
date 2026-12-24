import { useEffect, useState } from "react";
import { ShieldCheck, ShieldAlert, UserPlus, Trash2, Camera, Power, BellOff, BellRing } from "lucide-react";
import { api, assetUrl } from "../../api";
import { UI_TEXT } from "../../i18n/translations";
import type { AuthorizedWorker, CameraEvent, Lang, Zone } from "../../types";

interface Props {
  lang: Lang;
  zones: Zone[];
  onRefreshAll: () => Promise<void>;
}

export function AuthorizedWorkersPanel({ lang, zones, onRefreshAll }: Props) {
  const t = UI_TEXT[lang];
  const [workers, setWorkers] = useState<AuthorizedWorker[]>([]);
  const [events, setEvents] = useState<CameraEvent[]>([]);

  // Enroll form
  const [name, setName] = useState("");
  const [role, setRole] = useState("Farm Worker");
  const [zoneAccess, setZoneAccess] = useState("ALL");
  const [phone, setPhone] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [enrolling, setEnrolling] = useState(false);

  // Camera test check
  const [camZone, setCamZone] = useState("Z-A1");
  const [camLoading, setCamLoading] = useState(false);
  const [lastEvent, setLastEvent] = useState<CameraEvent | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    try {
      const res = await api.getWorkers();
      setWorkers(res.workers);
      setEvents(res.events);
    } catch {
      // keep existing UI
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectPhoto = (file: File | null) => {
    setPhotoFile(file);
    if (!file) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!name.trim() || !photoFile) {
      setError("Please enter the worker's name and upload a photo.");
      return;
    }
    setEnrolling(true);
    try {
      const res = await api.addWorker({
        name: name.trim(),
        role: role.trim() || "Farm Worker",
        zone_access: zoneAccess,
        phone: phone.trim(),
        file: photoFile,
      });
      setMessage(`Enrolled ${res.worker.name} (${res.worker.worker_id}) — camera alerts will be suppressed for them.`);
      setName("");
      setPhone("");
      setPhotoFile(null);
      setPhotoPreview("");
      await Promise.all([loadData(), onRefreshAll()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enroll worker.");
    } finally {
      setEnrolling(false);
    }
  };

  const handleToggle = async (workerId: string) => {
    try {
      await api.toggleWorker(workerId);
      await Promise.all([loadData(), onRefreshAll()]);
    } catch {
      setError("Could not update worker status.");
    }
  };

  const handleDelete = async (workerId: string) => {
    try {
      await api.deleteWorker(workerId);
      await Promise.all([loadData(), onRefreshAll()]);
    } catch {
      setError("Could not remove worker.");
    }
  };

  const handleCameraCheck = async (file: File | null) => {
    if (!file) return;
    setCamLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await api.analyzeCameraFrame(camZone, file);
      setLastEvent(res.event);
      setMessage(
        res.notification_suppressed
          ? `Authorized worker (${res.event.matched_worker_name}) recognized — NO alert sent.`
          : `Unknown person detected in ${camZone} — alert sent to dashboard!`
      );
      await Promise.all([loadData(), onRefreshAll()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Camera check failed.");
    } finally {
      setCamLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-4">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" /> {t.securityTitle}
        </h3>
        <p className="text-[11px] text-slate-500 mt-0.5">{t.securitySub}</p>
      </div>

      {message && (
        <div className="text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-3 py-2">
          {message}
        </div>
      )}
      {error && (
        <div className="text-xs font-semibold bg-red-50 border border-red-200 text-red-700 rounded-xl px-3 py-2">
          {error}
        </div>
      )}

      {/* Upload Authorized Worker Form */}
      <form onSubmit={handleEnroll} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <UserPlus className="w-3.5 h-3.5 text-santra-600" /> Register Authorized Person
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name (e.g. Suresh Verma)"
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
          />
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role (e.g. Irrigation Helper)"
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
          />
          <select
            value={zoneAccess}
            onChange={(e) => setZoneAccess(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
          >
            <option value="ALL">All Zones (Full Orchard)</option>
            {zones.map((z) => (
              <option key={z.zone_id} value={z.zone_id}>
                {z.zone_id} · {z.name}
              </option>
            ))}
          </select>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (optional)"
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer">
            <Camera className="w-4 h-4 text-santra-600" />
            {photoFile ? "Change Photo" : "Upload Worker Photo"}
            <input
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => handleSelectPhoto(e.target.files?.[0] ?? null)}
            />
          </label>
          {photoPreview && (
            <img
              src={photoPreview}
              alt="Worker preview"
              className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500"
            />
          )}
          <button
            type="submit"
            disabled={enrolling}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
          >
            <UserPlus className="w-3.5 h-3.5" /> {enrolling ? "Saving..." : "Save Authorized Person"}
          </button>
        </div>
      </form>

      {/* Field Camera Check */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-orchard-800" /> Test Field Camera Recognition
          </div>
          <select
            value={camZone}
            onChange={(e) => setCamZone(e.target.value)}
            className="text-[11px] font-bold border border-slate-200 rounded-lg px-2 py-1 bg-white"
          >
            {zones.map((z) => (
              <option key={z.zone_id} value={z.zone_id}>
                {z.zone_id}
              </option>
            ))}
          </select>
        </div>

        <p className="text-[11px] text-slate-500">
          Upload an authorized worker photo (same photo, or filename containing their name like <code>ramesh</code>) to verify alert suppression. Upload any other photo (or <code>unknown</code>) to trigger a security alert.
        </p>

        <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-orchard-950 hover:bg-orchard-800 text-white text-xs font-bold cursor-pointer transition">
          <Camera className="w-4 h-4" />
          {camLoading ? "Checking camera frame..." : "Upload / Capture Field Camera Frame"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            disabled={camLoading}
            onChange={(e) => void handleCameraCheck(e.target.files?.[0] ?? null)}
          />
        </label>

        {lastEvent && (
          <div
            className={`rounded-xl border p-2.5 space-y-2 ${
              lastEvent.person_status === "authorized"
                ? "bg-emerald-50 border-emerald-300"
                : "bg-red-50 border-red-300"
            }`}
          >
            <img
              src={assetUrl(lastEvent.snapshot_url)}
              alt="Camera check snapshot"
              className="w-full h-44 object-cover rounded-lg border border-slate-200"
            />
            <div className="flex items-center justify-between text-xs font-bold">
              <span
                className={`inline-flex items-center gap-1 ${
                  lastEvent.person_status === "authorized" ? "text-emerald-800" : "text-red-700"
                }`}
              >
                {lastEvent.person_status === "authorized" ? (
                  <>
                    <BellOff className="w-4 h-4" /> Authorized: {lastEvent.matched_worker_name} (No Alert)
                  </>
                ) : (
                  <>
                    <BellRing className="w-4 h-4" /> Unknown Person (Alert Sent!)
                  </>
                )}
              </span>
              <span className="text-[10px] text-slate-600">
                {Math.round(lastEvent.confidence * 100)}% conf.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Authorized Workers Directory */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700">
          Authorized Workers ({workers.filter((w) => w.active).length} active / {workers.length} total)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {workers.map((w) => (
            <div
              key={w.worker_id}
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${
                w.active ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200 opacity-65"
              }`}
            >
              <img
                src={assetUrl(w.photo_url)}
                alt={w.name}
                className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-900 truncate">{w.name}</div>
                <div className="text-[10px] text-slate-500 truncate">
                  {w.role} · Zone {w.zone_access}
                </div>
                <div className="text-[10px] font-semibold mt-0.5">
                  {w.active ? (
                    <span className="text-emerald-700">Alerts Suppressed</span>
                  ) : (
                    <span className="text-slate-500">Paused</span>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => void handleToggle(w.worker_id)}
                  title={w.active ? "Pause worker" : "Activate worker"}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => void handleDelete(w.worker_id)}
                  title="Delete worker"
                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Camera Events */}
      {events.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Recent Camera Events</div>
          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
            {events.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className={`text-[11px] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 border ${
                  ev.person_status === "authorized"
                    ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                    : "bg-red-50/70 border-red-200 text-red-900"
                }`}
              >
                <div className="truncate flex items-center gap-1.5">
                  {ev.person_status === "authorized" ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-red-600" />
                  )}
                  <span className="truncate">{ev.note}</span>
                </div>
                <span className="shrink-0 text-[10px] opacity-75">{ev.zone_id}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

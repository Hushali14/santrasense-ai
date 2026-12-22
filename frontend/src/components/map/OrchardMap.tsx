import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Play, RotateCcw, Crosshair } from "lucide-react";
import type { Mission, TreeNode, Zone } from "../../types";

interface Props {
  center: [number, number];
  zones: Zone[];
  trees: TreeNode[];
  selectedZoneId: string;
  activeMission: Mission | null;
  onSelectZone: (zoneId: string) => void;
}

const STATUS_STYLE: Record<Zone["status"], { color: string; fill: string }> = {
  healthy: { color: "#10b981", fill: "#10b981" },
  watch: { color: "#f59e0b", fill: "#f59e0b" },
  critical: { color: "#ef4444", fill: "#ef4444" },
};

export function OrchardMap({
  center,
  zones,
  trees,
  selectedZoneId,
  activeMission,
  onSelectZone,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const droneMarkerRef = useRef<L.Marker | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const [isFlying, setIsFlying] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom: 17,
      scrollWheelZoom: true,
    });

    // Satellite base layer for authentic Nagpur orange orchard view
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri &mdash; Katol, Nagpur Demo Digital Twin",
        maxZoom: 20,
      }
    ).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      if (animTimerRef.current) window.clearInterval(animTimerRef.current);
      map.remove();
      mapRef.current = null;
    };
  }, [center]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    zones.forEach((z) => {
      const style = STATUS_STYLE[z.status];
      const isSelected = z.zone_id === selectedZoneId;
      const poly = L.polygon(z.polygon, {
        color: isSelected ? "#ffffff" : style.color,
        weight: isSelected ? 3.5 : 2,
        fillColor: style.fill,
        fillOpacity: isSelected ? 0.34 : 0.22,
      });

      poly.on("click", () => onSelectZone(z.zone_id));
      poly.bindTooltip(
        `<div style="font-size:12px"><strong>${z.zone_id}</strong> (${z.health_score}/100)<br/>${z.dominant_issue}</div>`,
        { sticky: true }
      );
      poly.addTo(group);

      const labelIcon = L.divIcon({
        className: "",
        html: `<div style="background:rgba(15,23,42,0.82);color:#fff;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:1px solid ${style.color};">${z.zone_id} · ${z.health_score}%</div>`,
        iconSize: [74, 22],
        iconAnchor: [37, 11],
      });
      L.marker(z.center, { icon: labelIcon, interactive: false }).addTo(group);
    });

    trees.forEach((t) => {
      const style = STATUS_STYLE[t.status];
      const marker = L.circleMarker([t.lat, t.lng], {
        radius: t.status === "critical" ? 6.5 : 4.5,
        color: "#ffffff",
        weight: 1.2,
        fillColor: style.fill,
        fillOpacity: 0.92,
      });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;">
          <strong>${t.tree_id}</strong> (${t.zone_id})<br/>
          Issue: <b>${t.issue}</b><br/>
          Health: ${t.health_score}/100 · Conf: ${Math.round(t.confidence * 100)}%<br/>
          Ripe: ${t.ripe_count} · Unripe: ${t.unripe_count}
        </div>`
      );
      marker.addTo(group);
    });

    if (activeMission && activeMission.waypoints.length > 1) {
      L.polyline(activeMission.waypoints, {
        color: "#fb923c",
        weight: 3,
        dashArray: "7 6",
        opacity: 0.95,
      }).addTo(group);

      activeMission.spray_polygons.forEach((sp) => {
        L.polygon(sp.polygon, {
          color: "#f97316",
          weight: 2.5,
          fillOpacity: 0.14,
          dashArray: "4 4",
        }).addTo(group);
      });
    }
  }, [zones, trees, selectedZoneId, activeMission, onSelectZone]);

  const stopFlight = () => {
    if (animTimerRef.current) {
      window.clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    setIsFlying(false);
  };

  const startFlight = () => {
    const map = mapRef.current;
    if (!map || !activeMission || activeMission.waypoints.length < 2) return;
    stopFlight();

    const pts = activeMission.waypoints;
    const icon = L.divIcon({
      className: "",
      html: `<div class="drone-marker">✦</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    if (!droneMarkerRef.current) {
      droneMarkerRef.current = L.marker(pts[0], { icon }).addTo(map);
    } else {
      droneMarkerRef.current.setLatLng(pts[0]);
    }

    let seg = 0;
    let t = 0;
    setIsFlying(true);

    animTimerRef.current = window.setInterval(() => {
      if (seg >= pts.length - 1) {
        stopFlight();
        return;
      }
      t += 0.18;
      if (t >= 1) {
        t = 0;
        seg += 1;
        if (seg >= pts.length - 1) {
          droneMarkerRef.current?.setLatLng(pts[pts.length - 1]);
          stopFlight();
          return;
        }
      }
      const [lat1, lng1] = pts[seg];
      const [lat2, lng2] = pts[seg + 1];
      droneMarkerRef.current?.setLatLng([lat1 + (lat2 - lat1) * t, lng1 + (lng2 - lng1) * t]);
    }, 85);
  };

  useEffect(() => {
    if (activeMission?.status === "approved_dispatched") {
      startFlight();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMission?.mission_id, activeMission?.status]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Crosshair className="w-4 h-4 text-santra-600" />
            Orchard Satellite GIS — Katol, Nagpur (20 Acres)
          </h2>
          <p className="text-xs text-slate-500">
            Click any zone or tree pin to inspect · Coordinates: 21.2725° N, 78.5872° E
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Healthy
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Watch
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-red-500" /> Critical
          </span>
          {activeMission && (
            <button
              onClick={isFlying ? stopFlight : startFlight}
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-santra-600 hover:bg-santra-700 text-white font-semibold transition"
            >
              {isFlying ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" /> Stop Flight
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Simulate Drone
                </>
              )}
            </button>
          )}
        </div>
      </div>
      <div ref={containerRef} className="h-[410px] w-full" />
    </div>
  );
}

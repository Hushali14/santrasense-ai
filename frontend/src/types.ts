export type Lang = "en" | "mr" | "hi";

export interface Zone {
  zone_id: string;
  name: string;
  block_label: string;
  area_acres: number;
  tree_count: number;
  status: "healthy" | "watch" | "critical";
  health_score: number;
  dominant_issue: string;
  confidence: number;
  moisture_pct: number;
  ripe_fruit_pct: number;
  unripe_fruit_pct: number;
  polygon: [number, number][];
  center: [number, number];
  recommended_action_en: string;
  recommended_action_mr: string;
  recommended_action_hi: string;
  last_inspected: string;
}

export interface TreeNode {
  tree_id: string;
  zone_id: string;
  lat: number;
  lng: number;
  status: "healthy" | "watch" | "critical";
  health_score: number;
  issue: string;
  confidence: number;
  ripe_count: number;
  unripe_count: number;
}

export interface SensorReading {
  id?: number;
  recorded_at: string;
  zone_id: string;
  moisture_pct: number;
  canopy_temp_c: number;
  humidity_pct: number;
  wind_speed_kmh: number;
  scenario: string;
}

export interface AlertItem {
  id: number;
  created_at: string;
  zone_id: string;
  severity: "critical" | "warning" | "info";
  category: string;
  title: string;
  message_en: string;
  message_mr: string;
  message_hi: string;
  confidence: number;
  status: string;
}

export interface AnalysisResult {
  zone_id: string;
  detected_issue: string;
  category: string;
  severity: "low" | "medium" | "high";
  confidence: number;
  needs_manual_scouting: boolean;
  fruit_counts: {
    harvest_ready: number;
    unripe: number;
  };
  annotated_image_url: string;
  recommendation_en: string;
  recommendation_mr: string;
  recommendation_hi: string;
  model_source: string;
  response_time_ms: number;
}

export interface Mission {
  mission_id: string;
  created_at: string;
  status: "pending_approval" | "approved_dispatched" | "rejected" | "manual_scouting_requested";
  target_zones: string[];
  total_orchard_acres: number;
  targeted_spray_acres: number;
  chemical_saved_pct: number;
  water_saved_liters: number;
  cost_saved_inr: number;
  estimated_flight_min: number;
  wind_speed_kmh: number;
  safety_check: "PASS" | "BLOCKED_HIGH_WIND";
  spray_polygons: { zone_id: string; name: string; issue: string; polygon: [number, number][] }[];
  waypoints: [number, number][];
  approved_by?: string | null;
  decision_note?: string | null;
  decided_at?: string | null;
}

export interface MetricsSummary {
  total_acres: number;
  total_zones: number;
  critical_zones: number;
  watch_zones: number;
  avg_health_score: number;
  open_alerts: number;
  pending_missions: number;
  sample_ripe_fruits: number;
  sample_unripe_fruits: number;
  harvest_ready_pct: number;
  current_wind_kmh: number;
  wind_safe_to_spray: boolean;
  projected_chemical_saved_pct: number;
  projected_water_saved_l: number;
  projected_cost_saved_inr: number;
  scouting_time_reduction_pct: number;
  area_coverage_acres_per_hr: number;
}

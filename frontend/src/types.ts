export type Lang = "en" | "mr" | "hi";

export interface OrganicTreatment {
  name: string;
  type: "Organic" | "Bio-Control" | "Cultural" | "Mineral" | string;
  dosage: string;
  timing: string;
  steps_en: string;
  steps_mr: string;
  steps_hi: string;
}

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
  stage?: "preventive" | "early_care" | "moderate" | "urgent" | string;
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
  early_care_en?: string;
  early_care_mr?: string;
  early_care_hi?: string;
  organic_treatments?: OrganicTreatment[];
  safety_disclaimer_en?: string;
  safety_disclaimer_mr?: string;
  safety_disclaimer_hi?: string;
  model_source: string;
  response_time_ms: number;
}

export interface OrganicGuideItem {
  issue: string;
  category: string;
  stage: string;
  severity: string;
  rec_en: string;
  rec_mr: string;
  rec_hi: string;
  early_care_en: string;
  early_care_mr: string;
  early_care_hi: string;
  organic_treatments: OrganicTreatment[];
}

export interface DailyCheck {
  id: number;
  check_date: string;
  recorded_at: string;
  zone_id: string;
  leaf_condition: "green" | "yellow" | "spotted";
  fruit_drop: "none" | "low" | "medium" | "high";
  soil_feel: "moist" | "normal" | "dry";
  health_score: number;
  status: "healthy" | "watch" | "critical";
  suggested_issue: string;
  organic_tip_en: string;
  organic_tip_mr: string;
  organic_tip_hi: string;
  note: string;
}

export interface DailyCheckResponse {
  check: DailyCheck;
  organic_treatments: OrganicTreatment[];
  early_care_en: string;
  early_care_mr: string;
  early_care_hi: string;
}

export interface RealtimeStatus {
  updated_at: string;
  sensor: SensorReading;
  wind_safe_to_spray: boolean;
  wind_safety_limit_kmh: number;
  today_checks: number;
  streak_days: number;
  open_alerts: number;
  critical_zones: number;
  total_ai_scans: number;
  active_devices_on?: number;
  authorized_workers_count?: number;
  unknown_person_events?: number;
}

export interface OrchardDevice {
  device_id: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  device_type: "pump" | "motor" | "valve" | "light" | string;
  zone_id: string;
  status: "ON" | "OFF";
  last_updated: string;
  updated_by: string;
}

export interface VoiceCommandLog {
  id: number;
  created_at: string;
  language: Lang;
  transcript: string;
  intent: string;
  device_id: string | null;
  new_state: string | null;
  response_en: string;
  response_mr: string;
  response_hi: string;
  confidence: number;
}

export interface VoiceCommandResponse {
  result: {
    intent: string;
    action: string;
    device_id: string | null;
    new_state: string | null;
    confidence: number;
    response_en: string;
    response_mr: string;
    response_hi: string;
  };
  log: VoiceCommandLog;
  devices: OrchardDevice[];
}

export interface AuthorizedWorker {
  worker_id: string;
  name: string;
  role: string;
  zone_access: string;
  phone: string;
  photo_url: string;
  active: boolean;
  added_at: string;
}

export interface CameraEvent {
  id: number;
  created_at: string;
  zone_id: string;
  filename: string;
  snapshot_url: string;
  person_status: "authorized" | "unknown";
  matched_worker_id: string | null;
  matched_worker_name: string | null;
  confidence: number;
  notification_sent: number;
  note: string;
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

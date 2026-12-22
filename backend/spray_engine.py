"""Precision spray polygon & drone lawnmower waypoint generator."""

from __future__ import annotations

WIND_SAFETY_LIMIT_KMH = 15.0
BLANKET_WATER_L_PER_ACRE = 180.0   # Conventional tractor/hand sprayer baseline
DRONE_WATER_L_PER_ACRE = 12.0      # Precision ULV drone spraying (ICAR demo range)
CHEMICAL_COST_INR_PER_ACRE = 950.0 # Illustrative Vidarbha citrus pesticide round


def _generate_lawnmower_waypoints(polygon: list[list[float]], passes: int = 4) -> list[list[float]]:
    lats = [p[0] for p in polygon]
    lngs = [p[1] for p in polygon]
    lat_min, lat_max = min(lats), max(lats)
    lng_min, lng_max = min(lngs), max(lngs)

    pad_lat = (lat_max - lat_min) * 0.12
    pad_lng = (lng_max - lng_min) * 0.10
    pts: list[list[float]] = []
    for i in range(passes):
        frac = i / max(passes - 1, 1)
        lat = (lat_max - pad_lat) - frac * ((lat_max - pad_lat) - (lat_min + pad_lat))
        west = round(lng_min + pad_lng, 6)
        east = round(lng_max - pad_lng, 6)
        if i % 2 == 0:
            pts.append([round(lat, 6), west])
            pts.append([round(lat, 6), east])
        else:
            pts.append([round(lat, 6), east])
            pts.append([round(lat, 6), west])
    return pts


def build_precision_mission(
    target_zones: list[dict],
    total_orchard_acres: float,
    wind_speed_kmh: float,
    launch_point: tuple[float, float] = (21.2741, 78.5849),
) -> dict:
    spray_acres = sum(float(z["area_acres"]) for z in target_zones)
    # Apply precision nozzle duty factor (~0.80 of targeted zone gets active spray)
    effective_sprayed_acres = round(spray_acres * 0.85, 2)

    blanket_chemical_units = total_orchard_acres
    targeted_chemical_units = effective_sprayed_acres
    chemical_saved_pct = round(
        max(0.0, (1.0 - (targeted_chemical_units / max(blanket_chemical_units, 1.0))) * 100.0),
        1,
    )

    blanket_water = total_orchard_acres * BLANKET_WATER_L_PER_ACRE
    targeted_water = effective_sprayed_acres * DRONE_WATER_L_PER_ACRE
    water_saved_liters = round(max(0.0, blanket_water - targeted_water))

    cost_saved_inr = round(max(0.0, (blanket_chemical_units - targeted_chemical_units) * CHEMICAL_COST_INR_PER_ACRE))
    estimated_flight_min = max(6, round(effective_sprayed_acres * 3.2 + len(target_zones) * 2))

    safety_check = "PASS" if wind_speed_kmh <= WIND_SAFETY_LIMIT_KMH else "BLOCKED_HIGH_WIND"

    waypoints: list[list[float]] = [[round(launch_point[0], 6), round(launch_point[1], 6)]]
    spray_polygons: list[dict] = []
    for z in target_zones:
        poly = z["polygon"]
        spray_polygons.append(
            {
                "zone_id": z["zone_id"],
                "name": z["name"],
                "issue": z["dominant_issue"],
                "polygon": poly,
            }
        )
        waypoints.extend(_generate_lawnmower_waypoints(poly, passes=4))
    waypoints.append([round(launch_point[0], 6), round(launch_point[1], 6)])

    return {
        "target_zones": [z["zone_id"] for z in target_zones],
        "total_orchard_acres": round(total_orchard_acres, 1),
        "targeted_spray_acres": round(spray_acres, 1),
        "chemical_saved_pct": chemical_saved_pct,
        "water_saved_liters": int(water_saved_liters),
        "cost_saved_inr": int(cost_saved_inr),
        "estimated_flight_min": int(estimated_flight_min),
        "wind_speed_kmh": round(wind_speed_kmh, 1),
        "safety_check": safety_check,
        "spray_polygons": spray_polygons,
        "waypoints": waypoints,
    }

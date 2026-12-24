"""SantraSense AI — Multilingual Voice Command Intent Engine (EN / HI / MR)."""

from __future__ import annotations

import re
from typing import Any


ON_KEYWORDS = (
    "turn on", "switch on", "start", "enable", "open", "on", "activate", "run",
    "चालू", "शुरू", "सुरू", "ऑन", "खोल", "उघड", "चला", "लावा",
    "chalu", "shuru", "suru", "kholo", "ugdha",
)

OFF_KEYWORDS = (
    "turn off", "switch off", "stop", "shut", "disable", "close", "off", "halt", "kill",
    "बंद", "बन्द", "थांबव", "रोक", "ऑफ",
    "band", "banda", "thambva", "rok", "roko",
)

EMERGENCY_STOP_KEYWORDS = (
    "stop all", "emergency stop", "all off", "everything off",
    "सब बंद", "सर्व बंद", "आपातकाल", "तात्काळ बंद", "sagla band", "sab band",
)

WATER_PUMP_KEYWORDS = (
    "water pump", "borewell", "submersible", "pump",
    "पानी का पंप", "पानी पंप", "पाण्याचा पंप", "पाणी पंप", "पंप", "बोरवेल",
    "pani pump", "panyacha pump",
)

MOTOR_KEYWORDS = (
    "irrigation motor", "irrigation", "drip motor", "motor",
    "सिंचाई मोटर", "सिंचाई", "सिंचन मोटर", "सिंचन", "मोटर",
    "sinchan", "sinchai",
)

VALVE_KEYWORDS = (
    "drip valve", "valve", "zone a2", "a2 drip", "drip",
    "ठिबक", "ड्रिप", "वाल्व", "व्हॉल्व्ह",
)

LIGHT_KEYWORDS = (
    "perimeter light", "farm light", "lights", "light",
    "लाइट", "बत्ती", "दिवा", "प्रकाश", "batti", "diva",
)

STATUS_WIND_KEYWORDS = ("wind", "spray safe", "safe to spray", "हवा", "वारा", "फवारणी", "छिड़काव")
STATUS_MOISTURE_KEYWORDS = ("moisture", "soil", "ओलावा", "नमी", "माती", "मिट्टी")
STATUS_GENERAL_KEYWORDS = ("status", "report", "summary", "how is", "स्थिती", "स्थिति", "रिपोर्ट")


def _contains_any(text: str, keywords: tuple[str, ...]) -> bool:
    for kw in keywords:
        if kw in text:
            return True
    return False


def parse_voice_command(
    transcript: str,
    lang: str = "en",
    *,
    wind_kmh: float = 8.8,
    wind_limit_kmh: float = 15.0,
    moisture_pct: float = 44.5,
    devices: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Parse a natural EN / HI / MR voice transcript into an executable orchard action."""
    raw = (transcript or "").strip()
    norm = re.sub(r"[।,.!?;:\"'()\-]+", " ", raw.lower())
    norm = re.sub(r"\s+", " ", norm).strip()

    if not norm:
        return {
            "intent": "EMPTY",
            "action": "UNKNOWN",
            "device_id": None,
            "new_state": None,
            "confidence": 0.0,
            "response_en": "I did not catch that command. Try saying: Turn on the water pump.",
            "response_mr": "आदेश समजला नाही. कृपया म्हणा: पाण्याचा पंप सुरू करा.",
            "response_hi": "आदेश समझ नहीं आया। कृपया बोलें: पानी का पंप चालू करो।",
        }

    # 1. Emergency stop all
    if _contains_any(norm, EMERGENCY_STOP_KEYWORDS):
        return {
            "intent": "EMERGENCY_STOP_ALL",
            "action": "STOP_ALL",
            "device_id": None,
            "new_state": "OFF",
            "confidence": 0.96,
            "response_en": "Emergency stop executed. All pumps, motors, and valves are now OFF.",
            "response_mr": "तात्काळ थांबवले. सर्व पंप, मोटर आणि व्हॉल्व्ह बंद केले आहेत.",
            "response_hi": "इमरजेंसी स्टॉप पूरा हुआ। सभी पंप, मोटर और वाल्व बंद कर दिए गए हैं।",
        }

    has_on = _contains_any(norm, ON_KEYWORDS)
    has_off = _contains_any(norm, OFF_KEYWORDS)
    # Prefer OFF if both words appear in ambiguous phrasing like "stop ... running"
    desired_state = "OFF" if has_off else ("ON" if has_on else None)

    # 2. Device target detection
    device_id = None
    name_en = name_mr = name_hi = ""
    if _contains_any(norm, MOTOR_KEYWORDS):
        device_id = "irrigation_motor"
        name_en, name_mr, name_hi = "Irrigation Motor", "सिंचन मोटर", "सिंचाई मोटर"
    elif _contains_any(norm, WATER_PUMP_KEYWORDS):
        device_id = "water_pump"
        name_en, name_mr, name_hi = "Water Pump", "पाण्याचा पंप", "पानी का पंप"
    elif _contains_any(norm, VALVE_KEYWORDS):
        device_id = "drip_z_a2"
        name_en, name_mr, name_hi = "Zone A2 Drip Valve", "झोन A2 ठिबक व्हॉल्व्ह", "ज़ोन A2 ड्रिप वाल्व"
    elif _contains_any(norm, LIGHT_KEYWORDS):
        device_id = "orchard_lights"
        name_en, name_mr, name_hi = "Orchard Perimeter Lights", "बाग सुरक्षा दिवे", "बाग की लाइट्स"

    if device_id and desired_state:
        verb_en = "turned ON" if desired_state == "ON" else "stopped (turned OFF)"
        verb_mr = "सुरू केला आहे" if desired_state == "ON" else "बंद केला आहे"
        verb_hi = "चालू कर दी गई है" if desired_state == "ON" else "बंद कर दी गई है"
        intent = f"{device_id.upper()}_{desired_state}"
        return {
            "intent": intent,
            "action": desired_state,
            "device_id": device_id,
            "new_state": desired_state,
            "confidence": 0.94,
            "response_en": f"{name_en} has been {verb_en}.",
            "response_mr": f"{name_mr} {verb_mr}.",
            "response_hi": f"{name_hi} {verb_hi}",
        }

    # 3. Advisory / status queries
    if _contains_any(norm, STATUS_WIND_KEYWORDS):
        safe = wind_kmh <= wind_limit_kmh
        return {
            "intent": "QUERY_WIND_SAFETY",
            "action": "QUERY",
            "device_id": None,
            "new_state": None,
            "confidence": 0.91,
            "response_en": (
                f"Wind speed is {wind_kmh} km/h. Spraying is {'SAFE' if safe else 'LOCKED (exceeds ' + str(wind_limit_kmh) + ' km/h limit)'}."
            ),
            "response_mr": (
                f"वारा {wind_kmh} किमी/तास आहे. फवारणीसाठी स्थिती {'सुरक्षित आहे' if safe else 'लॉक आहे (मर्यादा ' + str(wind_limit_kmh) + ' किमी/तास)'}."
            ),
            "response_hi": (
                f"हवा की गति {wind_kmh} किमी/घंटा है। छिड़काव के लिए स्थिति {'सुरक्षित है' if safe else 'लॉक है (सीमा ' + str(wind_limit_kmh) + ' किमी/घंटा)'}।"
            ),
        }

    if _contains_any(norm, STATUS_MOISTURE_KEYWORDS):
        return {
            "intent": "QUERY_MOISTURE",
            "action": "QUERY",
            "device_id": None,
            "new_state": None,
            "confidence": 0.90,
            "response_en": f"Latest orchard soil moisture is {moisture_pct}%.",
            "response_mr": f"सध्याचा जमिनीतील ओलावा {moisture_pct}% आहे.",
            "response_hi": f"मिट्टी की ताज़ा नमी {moisture_pct}% है।",
        }

    if _contains_any(norm, STATUS_GENERAL_KEYWORDS) and devices:
        on_list = [d["name_en"] for d in devices if d.get("status") == "ON"]
        summary_en = ", ".join(on_list) if on_list else "all devices are currently OFF"
        return {
            "intent": "QUERY_DEVICE_STATUS",
            "action": "QUERY",
            "device_id": None,
            "new_state": None,
            "confidence": 0.89,
            "response_en": f"Orchard status: {summary_en}. Wind is {wind_kmh} km/h.",
            "response_mr": f"बाग स्थिती: सध्या {len(on_list)} उपकरणे सुरू आहेत. वारा {wind_kmh} किमी/तास आहे.",
            "response_hi": f"बाग स्थिति: अभी {len(on_list)} उपकरण चालू हैं। हवा {wind_kmh} किमी/घंटा है।",
        }

    return {
        "intent": "UNKNOWN",
        "action": "UNKNOWN",
        "device_id": None,
        "new_state": None,
        "confidence": 0.35,
        "response_en": "Command not recognized. Try: 'Turn on the water pump', 'Stop the irrigation motor', or 'Check wind safety'.",
        "response_mr": "आदेश ओळखता आला नाही. प्रयत्न करा: 'पाण्याचा पंप सुरू करा' किंवा 'सिंचन मोटर बंद करा'.",
        "response_hi": "आदेश समझ नहीं आया। प्रयास करें: 'पानी का पंप चालू करो' या 'सिंचाई मोटर बंद करो'।",
    }

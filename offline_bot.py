"""Keyword-based fallback used when the AI API is not configured or fails.
The UI labels these answers as rule-based, not AI."""
from __future__ import annotations

from . import aqi as A
from .advisory import advise

TOPICS = [
    (("pm2.5", "pm2_5", "pm 2.5", "pm25"), "PM2.5 means particles 2.5 micrometres or smaller. They can travel deep into the lungs. Sources include vehicle exhaust, burning of waste and fuels, and industry."),
    (("pm10", "pm 10", "dust"), "PM10 means particles 10 micrometres or smaller, such as road and construction dust. They irritate the nose, throat and lungs."),
    (("no2", "nitrogen"), "Nitrogen dioxide (NO2) comes mainly from fuel burning, especially traffic. It can irritate airways and worsen asthma."),
    (("so2", "sulphur", "sulfur"), "Sulphur dioxide (SO2) comes mainly from burning coal and oil and from some industry. It can tighten the airways."),
    (("carbon monoxide",), "Carbon monoxide (CO) comes from incomplete burning. It reduces how much oxygen your blood carries. Never run engines or burn fuel in closed spaces."),
    (("ozone",), "Ground-level ozone forms when other pollutants react in sunlight. It often peaks in the afternoon and irritates the lungs."),
    (("mask", "n95", "respirator"), "A well-fitted N95/FFP2 respirator filters fine particles much better than cloth or surgical masks. It does not remove gases such as ozone or NO2."),
    (("purifier", "indoor"), "Indoors, keep windows closed during outdoor peaks, avoid smoke sources, and consider a HEPA purifier sized for the room."),
]
EMERGENCY = ("chest pain", "can't breathe", "cannot breathe", "difficulty breathing", "breathless", "blue lips", "fainted")


def _words(text: str) -> set:
    return set("".join(ch if ch.isalnum() else " " for ch in text).split())


def answer(question: str, snapshot: dict | None, place: str) -> str:
    q = question.lower()
    words = _words(q)
    if any(k in q for k in EMERGENCY):
        return ("Breathing trouble or chest pain can be an emergency. Contact emergency services now "
                "(112 in India) or get medical help. Do not wait for air quality to improve.")
    parts = [text for keys, text in TOPICS if any(k in q for k in keys)]
    if "co" in words and not any("Carbon monoxide" in p for p in parts):
        parts.append(TOPICS[4][1])
    if "o3" in words and not any("ozone" in p for p in parts):
        parts.append(TOPICS[5][1])
    if ("what" in words and "aqi" in words) or "categories" in words or "scale" in words:
        scale = "; ".join(f"{c['label']} {c['min']}-{c['max']}" for c in A.CATEGORIES)
        parts.append("AQI is one number summarising air pollution; higher is worse. India's CPCB scale: " + scale + ".")
    wants_now = words & {"today", "now", "current", "safe", "outside", "outdoor", "outdoors", "run", "running",
                         "jog", "walk", "exercise", "child", "children", "kids", "elderly", "precautions", "asthma"}
    if wants_now or not parts:
        if snapshot:
            adv = advise(snapshot["aqi"], snapshot["dominant"])
            who = "general"
            if words & {"child", "children", "kids"}:
                who = "children"
            elif words & {"elderly", "grandparents", "senior"}:
                who = "elderly"
            elif "asthma" in words:
                who = "respiratory"
            group = next(g for g in adv["groups"] if g["key"] == who)
            parts.append(f"In {place}, the modelled AQI is {snapshot['aqi']} ({snapshot['category']['label']}). "
                         f"{group['label']}: {group['advice']} {adv['measures'][0]}")
        else:
            parts.append("I could not get current air data, so I cannot judge conditions right now. "
                         "Ask me about AQI, a pollutant, masks or indoor air.")
    return "\n\n".join(parts)

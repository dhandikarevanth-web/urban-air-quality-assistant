"""Rule-based, deterministic health guidance. General information, not medical advice."""
from __future__ import annotations

from . import aqi as A

LEVEL = {c["key"]: i for i, c in enumerate(A.CATEGORIES)}  # 0 good .. 5 severe

GROUPS = {
    "general": ("General public", 0),
    "children": ("Children", 1),
    "elderly": ("Older adults", 1),
    "respiratory": ("Asthma or lung disease", 1),
    "heart": ("Heart disease", 1),
    "pregnant": ("Pregnant people", 1),
    "outdoor_worker": ("Outdoor workers", 1),
}

# index = effective risk level 0..5
GROUP_TEXT = [
    "Normal activities are fine.",
    "Normal activities are fine. Watch for coughing or discomfort if you are very sensitive.",
    "Reduce long or hard outdoor effort. Take breaks and notice symptoms.",
    "Limit time outdoors. Move exercise indoors.",
    "Avoid outdoor exertion. Stay indoors in cleaner air where possible.",
    "Stay indoors and keep activity light. Seek medical help for breathing trouble or chest pain.",
]
GROUP_EXTRA = {
    "children": "Schools and parents: shift outdoor play to indoor activity when risk is high.",
    "elderly": "Check in on older people who live alone on bad air days.",
    "respiratory": "Keep reliever medicine with you and follow your doctor's action plan.",
    "heart": "Chest pain, palpitations or unusual breathlessness need prompt medical attention.",
    "pregnant": "Ask your maternity care provider for advice during long pollution episodes.",
    "outdoor_worker": "Employers: rotate shifts, give indoor breaks and provide well-fitted respirators.",
}

# activity -> (label, extra strictness)
ACTIVITIES = {
    "walking": ("Walking", 0),
    "running": ("Running / hard exercise", 1),
    "cycling": ("Cycling", 1),
    "outdoor_play": ("Children's outdoor play", 1),
    "commute": ("Daily commute", -1),
}


def _status(risk: int) -> str:
    return "ok" if risk <= 1 else "caution" if risk <= 2 else "limit" if risk == 3 else "avoid"


def advise(aqi_value: int, dominant: str | None, groups: list[str] | None = None) -> dict:
    cat = A.category_for(aqi_value)
    level = LEVEL[cat["key"]]
    selected = [g for g in (groups or []) if g in GROUPS] or list(GROUPS)

    group_cards = []
    for key in selected:
        label, bump = GROUPS[key]
        risk = min(5, level + bump) if level >= 2 else level
        text = GROUP_TEXT[risk]
        if level >= 2 and key in GROUP_EXTRA:
            text += " " + GROUP_EXTRA[key]
        group_cards.append({"key": key, "label": label, "status": _status(risk), "advice": text})

    sensitive = any(GROUPS[g][1] for g in (groups or []) if g in GROUPS)
    activities = []
    for key, (label, extra) in ACTIVITIES.items():
        risk = max(0, min(5, level + (extra if level >= 2 else 0) + (1 if sensitive and level >= 2 else 0)))
        activities.append({"key": key, "label": label, "status": _status(risk)})

    measures = []
    if level <= 1:
        measures.append("No mask is needed for most people. A good time to ventilate your home.")
    if level >= 2:
        measures.append("Prefer routes away from heavy traffic, construction and smoke.")
        measures.append("Do not burn waste, leaves or incense heavily; avoid indoor smoking.")
    if level >= 3:
        measures.append("Outdoors for long periods, wear a well-fitted N95/FFP2 respirator. "
                        "Cloth and surgical masks filter fine particles much less well.")
        measures.append("Keep windows closed during peaks and ventilate when outdoor air improves.")
        measures.append("A correctly sized HEPA purifier can reduce indoor particle levels.")
    if level >= 4:
        measures.append("Postpone non-essential outdoor events.")
    if level >= 2 and dominant == "o3":
        measures.append("Ozone is the main pollutant: it often peaks in the afternoon, and particle masks do not remove it.")
    if level >= 2 and dominant in ("no2", "co", "so2"):
        measures.append("A gas is the main pollutant: N95 masks do not filter gases, so reduce time near its sources.")

    return {"aqi": aqi_value, "category": cat, "dominant": dominant, "groups": group_cards,
            "activities": activities, "measures": measures,
            "disclaimer": "General guidance, not medical advice. Follow your doctor and local authorities."}

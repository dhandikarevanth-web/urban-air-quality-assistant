"""Route geometry and pollution-exposure scoring. Pure Python."""
from __future__ import annotations

from math import asin, cos, radians, sin, sqrt

# Typical breathing rate in m3 per hour. Rough planning values (assumption).
VENTILATION = {"foot": 1.5, "bike": 2.4, "car": 0.7}


def haversine_km(a, b) -> float:
    """a, b = (lat, lon)."""
    lat1, lon1, lat2, lon2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(h))


def sample_points(coords: list, count: int = 8) -> list:
    """`count` points at the middle of equal-length pieces of a [(lat, lon)] line."""
    if len(coords) < 2:
        return list(coords)
    lengths = [haversine_km(coords[i], coords[i + 1]) for i in range(len(coords) - 1)]
    total = sum(lengths)
    if total == 0:
        return [coords[0]]
    targets = [total * (k + 0.5) / count for k in range(count)]
    out, travelled, t = [], 0.0, 0
    for i, length in enumerate(lengths):
        while t < count and targets[t] <= travelled + length:
            f = (targets[t] - travelled) / length if length else 0
            a, b = coords[i], coords[i + 1]
            out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
            t += 1
        travelled += length
    while len(out) < count:
        out.append(coords[-1])
    return out


def reports_near(coords: list, reports: list, radius_km: float = 0.3) -> list:
    """Reports within radius of the route line (checked against densified points)."""
    dense = sample_points(coords, 250)
    return [r for r in reports
            if any(haversine_km((r["lat"], r["lon"]), p) <= radius_km for p in dense)]


def inhaled_dose(pm25: float, minutes: float, mode: str) -> float:
    """Estimated inhaled PM2.5 in micrograms = concentration x breathing rate x time."""
    return pm25 * VENTILATION[mode] * minutes / 60


def rank(routes: list) -> dict:
    """Sort by dose (then duration) and explain the result honestly."""
    scored = [r for r in routes if r["dose_ug"] is not None]
    if not scored:
        return {"recommended": None, "note": "No pollution data for these routes, so none is recommended."}
    best = min(scored, key=lambda r: (r["dose_ug"], r["duration_min"]))
    if len(routes) == 1:
        note = "Only one route was found, so there is nothing to compare."
    else:
        means = [r["mean_pm25"] for r in scored]
        spread = max(means) - min(means)
        if spread <= 0.05 * max(means):
            note = ("The data cannot tell these routes apart by air concentration (the model grid is coarse). "
                    "The difference in estimated exposure comes from travel time.")
        else:
            note = "Based on modelled PM2.5 along each route and travel time."
        doses = [r["dose_ug"] for r in scored]
        if max(doses) - min(doses) <= 0.05 * max(doses):
            note += " The routes are within 5% of each other, so treat them as roughly equal."
    return {"recommended": best["id"], "note": note}


def detour_points(start, end, fraction: float = 0.18) -> list:
    """Two via points offset either side of the midpoint, used to find alternatives."""
    mid = ((start[0] + end[0]) / 2, (start[1] + end[1]) / 2)
    k = max(cos(radians(mid[0])), 0.2)
    dy, dx = end[0] - start[0], (end[1] - start[1]) * k
    return [(mid[0] + s * dx * fraction, mid[1] - s * dy * fraction / k) for s in (1, -1)]

"""India National AQI (CPCB) calculation. Pure Python, no dependencies.

Notes
- Sub-index = linear interpolation between CPCB breakpoints.
- PM2.5, PM10, NO2, SO2 use a 24 h trailing mean; CO and O3 an 8 h trailing mean.
- An AQI is reported only with >= 3 pollutants, one of them PM2.5 or PM10.
- CPCB leaves the "Severe" band open-ended. The last concentration in each row
  is this project's assumption, used to scale 401-500. Values are capped at 500.
- Input concentrations are ug/m3. CO is converted to mg/m3 for its breakpoints.
"""
from __future__ import annotations

INDEX_POINTS = [0, 50, 100, 200, 300, 400, 500]

BREAKPOINTS = {
    "pm2_5": [0, 30, 60, 90, 120, 250, 380],
    "pm10": [0, 50, 100, 250, 350, 430, 510],
    "no2": [0, 40, 80, 180, 280, 400, 520],
    "so2": [0, 40, 80, 380, 800, 1600, 2100],
    "co": [0, 1.0, 2.0, 10, 17, 34, 51],  # mg/m3
    "o3": [0, 50, 100, 168, 208, 748, 939],
}

WINDOW_HOURS = {"pm2_5": 24, "pm10": 24, "no2": 24, "so2": 24, "co": 8, "o3": 8}
MIN_VALID_HOURS = {24: 16, 8: 6}

POLLUTANTS = {
    "pm2_5": {"label": "PM2.5", "name": "Fine particles"},
    "pm10": {"label": "PM10", "name": "Coarse particles"},
    "no2": {"label": "NO2", "name": "Nitrogen dioxide"},
    "so2": {"label": "SO2", "name": "Sulphur dioxide"},
    "co": {"label": "CO", "name": "Carbon monoxide"},
    "o3": {"label": "O3", "name": "Ozone"},
}

CATEGORIES = [
    {"key": "good", "label": "Good", "min": 0, "max": 50, "color": "#15803d",
     "meaning": "Air is clean. Minimal health impact."},
    {"key": "satisfactory", "label": "Satisfactory", "min": 51, "max": 100, "color": "#65a30d",
     "meaning": "Acceptable. Very sensitive people may feel minor breathing discomfort."},
    {"key": "moderate", "label": "Moderate", "min": 101, "max": 200, "color": "#eab308",
     "meaning": "People with asthma, lung or heart disease, children and older adults may feel discomfort."},
    {"key": "poor", "label": "Poor", "min": 201, "max": 300, "color": "#f97316",
     "meaning": "Many people may feel breathing discomfort with long exposure."},
    {"key": "very_poor", "label": "Very Poor", "min": 301, "max": 400, "color": "#dc2626",
     "meaning": "Long exposure can cause respiratory illness, especially with lung or heart disease."},
    {"key": "severe", "label": "Severe", "min": 401, "max": 500, "color": "#7f1d1d",
     "meaning": "Can affect healthy people and seriously affect those with existing disease."},
]


def category_for(aqi: int | None) -> dict | None:
    if aqi is None:
        return None
    for cat in CATEGORIES:
        if aqi <= cat["max"]:
            return cat
    return CATEGORIES[-1]


def sub_index(pollutant: str, concentration: float | None) -> int | None:
    """Concentration in ug/m3 (already averaged) -> sub-index 0..500."""
    if concentration is None or concentration < 0:
        return None
    value = concentration / 1000 if pollutant == "co" else concentration
    points = BREAKPOINTS[pollutant]
    for i in range(1, len(points)):
        if value <= points[i]:
            lo_c, hi_c = points[i - 1], points[i]
            lo_i, hi_i = INDEX_POINTS[i - 1], INDEX_POINTS[i]
            return round(lo_i + (hi_i - lo_i) * (value - lo_c) / (hi_c - lo_c))
    return 500


def mean(values) -> float | None:
    valid = [v for v in values if v is not None]
    return sum(valid) / len(valid) if valid else None


def rolling_mean(series: list, end: int, window: int, min_valid: int) -> float | None:
    if end < 0 or end >= len(series):
        return None
    chunk = [v for v in series[max(0, end - window + 1): end + 1] if v is not None]
    return sum(chunk) / len(chunk) if len(chunk) >= min_valid else None


def from_averages(averages: dict) -> dict:
    """Combine averaged concentrations into an overall AQI."""
    subs = {p: sub_index(p, averages.get(p)) for p in BREAKPOINTS}
    valid = {p: v for p, v in subs.items() if v is not None}
    if len(valid) < 3 or not ({"pm2_5", "pm10"} & set(valid)):
        return {"aqi": None, "category": None, "dominant": None, "sub_indices": subs}
    dominant = max(valid, key=valid.get)
    return {
        "aqi": valid[dominant],
        "category": category_for(valid[dominant]),
        "dominant": dominant,
        "sub_indices": subs,
    }


def aqi_at(hourly: dict, index: int) -> dict:
    """AQI for one hour of a {pollutant: [hourly values]} series."""
    averages = {}
    for p, window in WINDOW_HOURS.items():
        averages[p] = rolling_mean(hourly.get(p, []), index, window, MIN_VALID_HOURS[window])
    result = from_averages(averages)
    result["averages"] = averages
    return result

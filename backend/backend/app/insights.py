"""Turns an hourly series into snapshots, forecasts, alerts and statistics.

A "series" is: {"times": [unix seconds], "utc_offset": seconds,
                "pm2_5": [...], "pm10": [...], "no2": [...], "so2": [...],
                "co": [...], "o3": [...]}
"""
from __future__ import annotations

from bisect import bisect_right
from datetime import datetime, timedelta, timezone

from . import aqi as A


def iso(ts: int, offset: int) -> str:
    return datetime.fromtimestamp(ts, timezone(timedelta(seconds=offset))).isoformat()


def local_day(ts: int, offset: int):
    return datetime.fromtimestamp(ts, timezone(timedelta(seconds=offset))).date()


def current_index(series: dict, now: float) -> int:
    """Index of the latest hour that is not in the future (-1 if none)."""
    return bisect_right(series["times"], now) - 1


def point(series: dict, i: int) -> dict:
    result = A.aqi_at(series, i)
    return {
        "time": iso(series["times"][i], series["utc_offset"]),
        "aqi": result["aqi"],
        "category": result["category"]["label"] if result["category"] else None,
        "color": result["category"]["color"] if result["category"] else None,
        "dominant": result["dominant"],
        **{p: series[p][i] for p in A.POLLUTANTS},
    }


def snapshot(series: dict, now: float) -> dict | None:
    """Current reading. Returns None if there is no recent data (never invent it)."""
    i = current_index(series, now)
    if i < 0 or now - series["times"][i] > 3 * 3600:
        return None
    result = A.aqi_at(series, i)
    if result["aqi"] is None:
        return None
    pollutants = []
    for key, meta in A.POLLUTANTS.items():
        sub = result["sub_indices"][key]
        cat = A.category_for(sub)
        avg = result["averages"][key]
        pollutants.append({
            "key": key, **meta, "unit": "µg/m³",
            "value": series[key][i],
            "average": None if avg is None else round(avg, 1),
            "window_hours": A.WINDOW_HOURS[key],
            "sub_index": sub,
            "category": cat["label"] if cat else None,
            "color": cat["color"] if cat else None,
        })
    return {
        "time": iso(series["times"][i], series["utc_offset"]),
        "aqi": result["aqi"],
        "category": result["category"],
        "dominant": result["dominant"],
        "pollutants": pollutants,
    }


def find_spikes(series: dict, start: int, end: int) -> list:
    """Hours where PM rises sharply against the value 3 hours earlier.
    Consecutive hours are merged into one event (the largest rise)."""
    events, last_hour = [], {}
    rules = {"pm2_5": 15, "pm10": 30}  # minimum absolute rise, ug/m3
    for i in range(max(start, 3), min(end, len(series["times"]))):
        for p, min_rise in rules.items():
            now_v, before = series[p][i], series[p][i - 3]
            if now_v is None or before is None or before <= 0:
                continue
            rise = now_v - before
            if rise >= min_rise and rise / before >= 0.30:
                event = {"time": iso(series["times"][i], series["utc_offset"]),
                         "pollutant": A.POLLUTANTS[p]["label"], "from": round(before, 1),
                         "to": round(now_v, 1), "percent": round(100 * rise / before)}
                prev = last_hour.get(p)
                if prev and i - prev[0] <= 1:
                    if event["percent"] > events[prev[1]]["percent"]:
                        events[prev[1]] = event
                    last_hour[p] = (i, prev[1])
                else:
                    events.append(event)
                    last_hour[p] = (i, len(events) - 1)
    return sorted(events, key=lambda e: e["time"])


def forecast(series: dict, now: float, hours: int = 24) -> dict:
    i = current_index(series, now)
    end = min(len(series["times"]), i + 1 + hours)
    ahead = [point(series, k) for k in range(i + 1, end)] if i >= 0 else []
    history = [point(series, k) for k in range(max(0, i - 71), i + 1)] if i >= 0 else []
    valid = [x for x in ahead if x["aqi"] is not None]
    return {
        "hours": ahead,
        "history": history,
        "peak": max(valid, key=lambda x: x["aqi"], default=None),
        "best": min(valid, key=lambda x: x["aqi"], default=None),
        "spikes": find_spikes(series, i + 1, end) if i >= 0 else [],
    }


def alerts(series: dict, now: float) -> dict:
    snap = snapshot(series, now)
    if snap is None:
        return {"alerts": [], "daily": None}
    i = current_index(series, now)
    items = []
    value, label = snap["aqi"], snap["category"]["label"]
    stamp = snap["time"]
    if value > 100:
        level = "danger" if value > 300 else "warning" if value > 200 else "caution"
        items.append({"id": f"level-{label}", "level": level, "time": stamp,
                      "title": f"{label} air quality (AQI {value})",
                      "message": snap["category"]["meaning"]})
    for spike in find_spikes(series, i - 2, i + 1):
        items.append({"id": f"spike-{spike['pollutant']}", "level": "warning", "time": spike["time"],
                      "title": f"Sudden {spike['pollutant']} increase",
                      "message": f"Up {spike['percent']}% in 3 hours "
                                 f"({spike['from']} to {spike['to']} µg/m³, modelled)."})
    outlook = forecast(series, now)
    peak = outlook["peak"]
    if peak and peak["aqi"] > max(100, value) and peak["category"] != label:
        items.append({"id": f"forecast-{peak['category']}", "level": "info", "time": peak["time"],
                      "title": f"Forecast: may reach {peak['category']}",
                      "message": f"Forecast AQI peaks near {peak['aqi']} in the next 24 hours."})
    today = local_day(series["times"][i], series["utc_offset"])
    daily = {"date": today.isoformat(), "current_aqi": value, "current_category": label,
             "peak": peak, "best": outlook["best"]}
    return {"alerts": items, "daily": daily}


def _day_rows(series: dict, now: float) -> list:
    """One row per completed local day."""
    offset = series["utc_offset"]
    today = local_day(int(now), offset)
    groups: dict = {}
    for i, ts in enumerate(series["times"]):
        day = local_day(ts, offset)
        if day < today:
            groups.setdefault(day, []).append(i)
    rows = []
    for day, idx in sorted(groups.items()):
        if len(idx) < 16:
            continue
        averages = {}
        for p, window in A.WINDOW_HOURS.items():
            if window == 24:
                values = [series[p][i] for i in idx]
                enough = sum(v is not None for v in values) >= 16
                averages[p] = A.mean(values) if enough else None
            else:  # daily maximum of the 8 h rolling mean
                rolled = [A.rolling_mean(series[p], i, 8, 6) for i in idx]
                averages[p] = max((v for v in rolled if v is not None), default=None)
        rows.append({"date": day, "averages": averages, "aqi": A.from_averages(averages)["aqi"]})
    return rows


def _summarise(label: str, rows: list, expected: int) -> dict:
    mean_aqi = A.mean([r["aqi"] for r in rows])
    value = None if mean_aqi is None else round(mean_aqi)
    cat = A.category_for(value)
    out = {"label": label, "aqi": value, "days": len(rows), "partial": len(rows) < expected,
           "category": cat["label"] if cat else None, "color": cat["color"] if cat else None}
    for p in A.POLLUTANTS:
        v = A.mean([r["averages"][p] for r in rows])
        out[p] = None if v is None else round(v, 1)
    return out


def statistics(series: dict, now: float, period: str) -> dict:
    rows = _day_rows(series, now)
    if period == "daily":
        buckets = [_summarise(r["date"].strftime("%d %b"), [r], 1) for r in rows[-14:]]
        used = rows[-14:]
    else:
        groups: dict = {}
        for r in rows:
            d = r["date"]
            key = d - timedelta(days=d.weekday()) if period == "weekly" else d.replace(day=1)
            groups.setdefault(key, []).append(r)
        keys = sorted(groups)[-12:] if period == "weekly" else sorted(groups)
        buckets, used = [], []
        for key in keys:
            if period == "weekly":
                buckets.append(_summarise("Wk " + key.strftime("%d %b"), groups[key], 7))
            else:
                next_month = (key.replace(day=28) + timedelta(days=4)).replace(day=1)
                buckets.append(_summarise(key.strftime("%b %Y"), groups[key], (next_month - key).days))
            used += groups[key]
    scored = [r for r in used if r["aqi"] is not None]
    distribution = [{"label": c["label"], "color": c["color"],
                     "days": sum(A.category_for(r["aqi"])["key"] == c["key"] for r in scored)}
                    for c in A.CATEGORIES]
    summary = None
    if scored:
        worst = max(scored, key=lambda r: r["aqi"])
        best = min(scored, key=lambda r: r["aqi"])
        summary = {"average": round(A.mean([r["aqi"] for r in scored])), "days": len(scored),
                   "worst": {"date": worst["date"].isoformat(), "aqi": worst["aqi"]},
                   "best": {"date": best["date"].isoformat(), "aqi": best["aqi"]},
                   "unhealthy_days": sum(r["aqi"] > 200 for r in scored)}
    return {"period": period, "buckets": buckets, "distribution": distribution, "summary": summary}

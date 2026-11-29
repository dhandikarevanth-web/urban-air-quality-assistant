"""All calls to external APIs. Responses are cached to respect free-tier limits."""
from __future__ import annotations

import asyncio
import logging
import os
import time

import httpx

from . import aqi as A
from .config import settings

log = logging.getLogger("uaqa")

# Set AIR_URL on the host to route requests through a relay without editing code.
AIR_URL = os.getenv("AIR_URL", "").strip() or "https://air-quality-api.open-meteo.com/v1/air-quality"
VARIABLES = {"pm2_5": "pm2_5", "pm10": "pm10", "no2": "nitrogen_dioxide",
             "so2": "sulphur_dioxide", "co": "carbon_monoxide", "o3": "ozone"}
SOURCE = {"name": "CAMS data via Open-Meteo", "type": "modelled",
          "note": "Modelled estimate from the Copernicus Atmosphere Monitoring Service, "
                  "not a ground-station measurement. Nearby places may share the same values.",
          "url": "https://open-meteo.com/en/docs/air-quality-api"}


class UpstreamError(Exception):
    pass


def describe_failure(exc: Exception):
    """Return (log text, user message). The log never includes keys or query strings."""
    message = "An external data service is unavailable. Please try again shortly."
    response = getattr(exc, "response", None)
    if response is None:
        return f"{type(exc).__name__}: {exc}"[:300], message
    host = response.request.url.host
    try:
        reason = str(response.json().get("reason", ""))
    except (ValueError, AttributeError):
        reason = response.text
    if response.status_code == 429:
        message = f"The data provider ({host}) is limiting requests (error 429). Please try again later."
    else:
        message = f"The data provider ({host}) returned error {response.status_code}. Please try again later."
    return f"{host} returned HTTP {response.status_code}: {reason[:200]}", message


_cache: dict = {}
MAX_CACHE = 500


async def _cached(key, ttl: int, loader, max_stale: int = 0):
    """Return (value, fetched_at, stale). Stale data is only served if the
    upstream fails, is clearly flagged, and is never older than max_stale."""
    now = time.time()
    hit = _cache.get(key)
    if hit and now - hit[1] < ttl:
        return hit[0], hit[1], False
    try:
        value = await loader()
    except (httpx.HTTPError, ValueError, KeyError, UpstreamError) as exc:
        detail, message = describe_failure(exc)
        log.warning("Upstream failure: %s", detail)
        if hit and now - hit[1] < max_stale:
            return hit[0], hit[1], True
        raise UpstreamError(message) from exc
    if len(_cache) >= MAX_CACHE:
        _cache.pop(min(_cache, key=lambda k: _cache[k][1]))
    _cache[key] = (value, now, False)
    return value, now, False


async def _get_json(url: str, params: dict | None = None):
    headers = {"User-Agent": settings.user_agent}
    async with httpx.AsyncClient(timeout=20, headers=headers) as client:
        response = await client.get(url, params=params)
        response.raise_for_status()
        return response.json()


async def air_series(points: list, past_days: int = 3, forecast_days: int = 3):
    """Hourly series for a list of (lat, lon). Returns (series_list, fetched_at, stale)."""
    rounded = tuple((round(a, 3), round(b, 3)) for a, b in points)

    async def load():
        params = {
            "latitude": ",".join(str(p[0]) for p in rounded),
            "longitude": ",".join(str(p[1]) for p in rounded),
            "hourly": ",".join(VARIABLES.values()),
            "past_days": past_days, "forecast_days": forecast_days,
            "timezone": "auto", "timeformat": "unixtime",
        }
        data = await _get_json(AIR_URL, params)
        items = data if isinstance(data, list) else [data]
        if len(items) != len(rounded):
            raise ValueError("Unexpected number of locations")
        result = []
        for item in items:
            hourly = item["hourly"]
            series = {"times": hourly["time"], "utc_offset": item.get("utc_offset_seconds", 0),
                      "grid": (item.get("latitude"), item.get("longitude"))}
            for key, name in VARIABLES.items():
                series[key] = hourly[name]
            result.append(series)
        return result

    assert set(VARIABLES) == set(A.POLLUTANTS)
    return await _cached(("air", rounded, past_days, forecast_days), 600, load, max_stale=3 * 3600)


# Nominatim allows at most 1 request per second and forbids autocomplete.
_geo_lock = asyncio.Lock()
_geo_last = 0.0


async def geocode(query: str):
    async def load():
        global _geo_last
        async with _geo_lock:
            wait = 1.1 - (time.time() - _geo_last)
            if wait > 0:
                await asyncio.sleep(wait)
            _geo_last = time.time()
            data = await _get_json(settings.geocoder_url,
                                   {"q": query, "format": "jsonv2", "limit": 5})
        return [{"name": d["display_name"], "lat": float(d["lat"]), "lon": float(d["lon"])} for d in data]

    value, _, _ = await _cached(("geo", query.strip().lower()), 86400, load)
    return value


async def osrm_routes(mode: str, points: list, alternatives: bool):
    """points = [(lat, lon)]. FOSSGIS servers offer car, bike and foot profiles."""
    path = ";".join(f"{lon:.5f},{lat:.5f}" for lat, lon in points)
    url = f"{settings.routing_url}/routed-{mode}/route/v1/driving/{path}"

    async def load():
        data = await _get_json(url, {"overview": "full", "geometries": "geojson",
                                     "alternatives": "true" if alternatives else "false"})
        if data.get("code") != "Ok":
            raise UpstreamError("No route found")
        return [{"coords": [(c[1], c[0]) for c in r["geometry"]["coordinates"]],
                 "distance_km": r["distance"] / 1000, "duration_min": r["duration"] / 60}
                for r in data["routes"]]

    value, _, _ = await _cached(("route", mode, path, alternatives), 1800, load)
    return value


async def ask_claude(system: str, messages: list) -> str:
    async with httpx.AsyncClient(timeout=45) as client:
        response = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": settings.anthropic_api_key, "anthropic-version": "2023-06-01"},
            json={"model": settings.anthropic_model, "max_tokens": 1500,
                  "system": system, "messages": messages},
        )
        response.raise_for_status()
        blocks = response.json().get("content", [])
    text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()
    if not text:
        raise UpstreamError("Empty AI response")
    return text

import io
import time

import pytest

from app import aqi as A
from app import insights, offline_bot, routes_logic
from app.advisory import advise


def make_series(hours=24 * 100, pm25=50.0, now=None):
    now = now or time.time()
    start = int(now // 3600) * 3600 - (hours - 48) * 3600
    return {"times": [start + i * 3600 for i in range(hours)], "utc_offset": 19800,
            "pm2_5": [pm25] * hours, "pm10": [80.0] * hours, "no2": [30.0] * hours,
            "so2": [10.0] * hours, "co": [800.0] * hours, "o3": [40.0] * hours}


@pytest.mark.parametrize("pollutant,conc,expected", [
    ("pm2_5", 0, 0), ("pm2_5", 30, 50), ("pm2_5", 60, 100), ("pm2_5", 90, 200),
    ("pm2_5", 120, 300), ("pm2_5", 250, 400), ("pm2_5", 9999, 500),
    ("pm10", 250, 200), ("co", 2000, 100), ("o3", 168, 200), ("so2", 380, 200)])
def test_sub_index_breakpoints(pollutant, conc, expected):
    assert A.sub_index(pollutant, conc) == expected


def test_category_edges():
    labels = [A.category_for(v)["label"] for v in (50, 51, 101, 201, 301, 401, 500)]
    assert labels == ["Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe", "Severe"]


def test_aqi_requires_three_pollutants_and_pm():
    assert A.from_averages({"pm2_5": 50, "no2": 20})["aqi"] is None
    assert A.from_averages({"no2": 20, "so2": 5, "o3": 10})["aqi"] is None
    assert A.from_averages({"pm2_5": 90, "no2": 20, "o3": 10})["dominant"] == "pm2_5"


def test_missing_or_old_data_gives_no_reading():
    now = time.time()
    series = make_series(now=now)
    for p in A.POLLUTANTS:
        series[p] = [None] * len(series["times"])
    assert insights.snapshot(series, now) is None
    assert insights.snapshot(make_series(now=now), now + 90 * 86400) is None


def test_snapshot_forecast_and_alerts():
    now = time.time()
    series = make_series(pm25=100.0, now=now)
    snap = insights.snapshot(series, now)
    assert snap["category"]["label"] == "Poor" and len(snap["pollutants"]) == 6
    assert len(insights.forecast(series, now)["hours"]) == 24
    assert any(a["id"] == "level-Poor" for a in insights.alerts(series, now)["alerts"])


def test_spike_detected_once():
    series = make_series(now=time.time())
    series["pm2_5"][100:103] = [90.0, 95.0, 92.0]
    spikes = insights.find_spikes(series, 90, 110)
    assert len(spikes) == 1 and spikes[0]["pollutant"] == "PM2.5"


@pytest.mark.parametrize("period,minimum", [("daily", 14), ("weekly", 12), ("monthly", 3)])
def test_statistics(period, minimum):
    now = time.time()
    result = insights.statistics(make_series(now=now), now, period)
    assert len(result["buckets"]) >= minimum and result["summary"]["average"] > 0


def test_advice_gets_stricter():
    def status(value):
        return advise(value, "pm2_5", ["children"])["groups"][0]["status"]
    assert [status(30), status(150), status(350)] == ["ok", "limit", "avoid"]


def test_route_helpers():
    line = [(28.60, 77.20), (28.60, 77.30)]
    points = routes_logic.sample_points(line)
    assert len(points) == 8 and all(77.20 < p[1] < 77.30 for p in points)
    assert routes_logic.reports_near(line, [{"lat": 28.601, "lon": 77.25}])
    assert not routes_logic.reports_near(line, [{"lat": 28.65, "lon": 77.25}])
    a = {"id": 0, "mean_pm25": 50, "dose_ug": 20, "duration_min": 30}
    b = {"id": 1, "mean_pm25": 50, "dose_ug": 15, "duration_min": 24}
    result = routes_logic.rank([a, b])
    assert result["recommended"] == 1 and "cannot tell" in result["note"]


def test_offline_bot():
    assert "112" in offline_bot.answer("I have chest pain", None, "Delhi")
    assert "could not get current" in offline_bot.answer("Is it safe to run now?", None, "Delhi")
    assert "CPCB" in offline_bot.answer("What is AQI?", None, "Delhi")


def test_photo_is_validated_and_exif_removed(tmp_path, monkeypatch):
    from PIL import Image
    from app import reports
    monkeypatch.setattr(reports, "photo_dir", lambda: tmp_path)
    source, exif = io.BytesIO(), Image.Exif()
    exif[0x010F] = "SecretCamera"
    Image.new("RGB", (50, 50), "green").save(source, "JPEG", exif=exif)
    saved = tmp_path / reports.save_photo(source.getvalue())
    assert not dict(Image.open(saved).getexif())
    with pytest.raises(ValueError):
        reports.save_photo(b"<script>not an image</script>")

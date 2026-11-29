import os
from dataclasses import dataclass
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:
    pass

BASE = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Settings:
    anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "").strip()
    anthropic_model: str = os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5")
    admin_token: str = os.getenv("ADMIN_TOKEN", "").strip()
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    # Put a real contact here; OpenStreetMap services require an identifiable app.
    user_agent: str = os.getenv("APP_USER_AGENT", "UrbanAirQualityAssistant/1.0 (student hackathon project)")
    geocoder_url: str = os.getenv("GEOCODER_URL", "https://nominatim.openstreetmap.org/search")
    routing_url: str = os.getenv("ROUTING_URL", "https://routing.openstreetmap.de")
    data_dir: Path = Path(os.getenv("DATA_DIR", str(BASE / "data")))


settings = Settings()

# name, latitude, longitude (approximate neighbourhood centres)
CITIES = {
    "delhi": {"name": "Delhi", "center": (28.6139, 77.2090), "areas": [
        ("Connaught Place", 28.6315, 77.2167), ("Anand Vihar", 28.6469, 77.3160),
        ("Dwarka", 28.5921, 77.0460), ("Rohini", 28.7383, 77.0822),
        ("Okhla", 28.5355, 77.2720), ("Narela", 28.8527, 77.0929),
        ("Noida Sector 62", 28.6270, 77.3650), ("Gurugram", 28.4595, 77.0266)]},
    "mumbai": {"name": "Mumbai", "center": (19.0760, 72.8777), "areas": [
        ("Colaba", 18.9067, 72.8147), ("Bandra", 19.0596, 72.8295), ("Andheri", 19.1136, 72.8697),
        ("Borivali", 19.2307, 72.8567), ("Chembur", 19.0522, 72.9005), ("Navi Mumbai", 19.0330, 73.0297),
        ("Thane", 19.2183, 72.9781)]},
    "bengaluru": {"name": "Bengaluru", "center": (12.9716, 77.5946), "areas": [
        ("MG Road", 12.9756, 77.6068), ("Peenya", 13.0285, 77.5197), ("Whitefield", 12.9698, 77.7500),
        ("Electronic City", 12.8452, 77.6602), ("Hebbal", 13.0358, 77.5970), ("Jayanagar", 12.9308, 77.5838)]},
    "hyderabad": {"name": "Hyderabad", "center": (17.3850, 78.4867), "areas": [
        ("Charminar", 17.3616, 78.4747), ("HITEC City", 17.4435, 78.3772), ("Secunderabad", 17.4399, 78.4983),
        ("Patancheru", 17.5287, 78.2667), ("LB Nagar", 17.3457, 78.5522)]},
    "chennai": {"name": "Chennai", "center": (13.0827, 80.2707), "areas": [
        ("T. Nagar", 13.0418, 80.2341), ("Manali", 13.1667, 80.2667), ("Velachery", 12.9815, 80.2180),
        ("Ambattur", 13.1143, 80.1548), ("Adyar", 13.0012, 80.2565)]},
    "kolkata": {"name": "Kolkata", "center": (22.5726, 88.3639), "areas": [
        ("Park Street", 22.5550, 88.3500), ("Salt Lake", 22.5867, 88.4171), ("Howrah", 22.5958, 88.2636),
        ("Jadavpur", 22.4990, 88.3712), ("Dum Dum", 22.6203, 88.4200)]},
    "pune": {"name": "Pune", "center": (18.5204, 73.8567), "areas": [
        ("Shivajinagar", 18.5308, 73.8475), ("Hinjawadi", 18.5913, 73.7389), ("Hadapsar", 18.5089, 73.9260),
        ("Pimpri", 18.6298, 73.7997), ("Kothrud", 18.5074, 73.8077)]},
}

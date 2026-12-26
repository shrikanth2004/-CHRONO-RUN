from datetime import date

ENVIRONMENTS = [
    {
        "id": "forest",
        "name": "Emerald Forest",
        "description": "Sun-dappled pine canopies, mist-covered hills, and mossy ruins.",
        "accent": "#34d399",
    },
    {
        "id": "desert",
        "name": "Sunlit Desert",
        "description": "Golden dunes, ancient sandstone arches, and scorching mirages.",
        "accent": "#fbbf24",
    },
    {
        "id": "night_city",
        "name": "Neon Night City",
        "description": "Cyberpunk skyline, glowing holo-towers, and synthwave streets.",
        "accent": "#38bdf8",
    },
]

ENVIRONMENT_IDS = {env["id"] for env in ENVIRONMENTS}

CHARACTERS = [
    {
        "id": "volt_runner",
        "name": "Volt Dino",
        "title": "Cyber Sprinter",
        "price": 0,
        "description": "Sleek bio-cybernetic runner built for pure endless momentum.",
        "base_color": "#22d3ee",
        "secondary_color": "#0f172a",
        "visor_color": "#fde047",
    },
    {
        "id": "kage_fox",
        "name": "Kage Fox",
        "title": "Shadow Dash",
        "price": 150,
        "description": "Agile neon-scarf fox with razor-sharp reflexes.",
        "base_color": "#fb7185",
        "secondary_color": "#1e1b4b",
        "visor_color": "#38bdf8",
    },
    {
        "id": "astro_rex",
        "name": "Astro Rex",
        "title": "Orbital Jumper",
        "price": 350,
        "description": "Deep-space explorer dino equipped with plasma thrusters.",
        "base_color": "#a78bfa",
        "secondary_color": "#1e293b",
        "visor_color": "#34d399",
    },
    {
        "id": "mecha_falcon",
        "name": "Mecha Falcon",
        "title": "Apex Aero",
        "price": 600,
        "description": "Gold-trimmed aerodynamic android built for supersonic speeds.",
        "base_color": "#fbbf24",
        "secondary_color": "#090d16",
        "visor_color": "#f43f5e",
    },
]

CHARACTER_MAP = {c["id"]: c for c in CHARACTERS}

CUSTOM_PALETTES = [
    {"id": "classic", "name": "Original Core", "price": 0, "primary": None, "trail": "#38bdf8"},
    {"id": "solar_gold", "name": "Solar Flare", "price": 60, "primary": "#f59e0b", "trail": "#fde047"},
    {"id": "neon_rose", "name": "Hyper Magenta", "price": 80, "primary": "#ec4899", "trail": "#f472b6"},
    {"id": "emerald_pulse", "name": "Emerald Pulse", "price": 80, "primary": "#10b981", "trail": "#6ee7b7"},
    {"id": "cosmic_violet", "name": "Void Violet", "price": 120, "primary": "#8b5cf6", "trail": "#c4b5fd"},
]

PALETTE_MAP = {p["id"]: p for p in CUSTOM_PALETTES}

ACHIEVEMENTS = [
    {
        "id": "first_run",
        "name": "First Stride",
        "description": "Complete your very first run.",
        "reward_coins": 25,
        "metric": "total_games",
        "target": 1,
    },
    {
        "id": "score_1000",
        "name": "Millennium Dash",
        "description": "Reach a score of 1,000 in a single run.",
        "reward_coins": 50,
        "metric": "high_score",
        "target": 1000,
    },
    {
        "id": "score_3000",
        "name": "Chrono Legend",
        "description": "Reach a score of 3,000 in a single run.",
        "reward_coins": 120,
        "metric": "high_score",
        "target": 3000,
    },
    {
        "id": "coins_100",
        "name": "Coin Hoarder",
        "description": "Collect 100 lifetime coins during runs.",
        "reward_coins": 40,
        "metric": "lifetime_coins_earned",
        "target": 100,
    },
    {
        "id": "coins_500",
        "name": "Treasure Hunter",
        "description": "Collect 500 lifetime coins during runs.",
        "reward_coins": 100,
        "metric": "lifetime_coins_earned",
        "target": 500,
    },
    {
        "id": "distance_1500",
        "name": "Marathoner",
        "description": "Travel 1,500m in a single run.",
        "reward_coins": 75,
        "metric": "best_distance",
        "target": 1500,
    },
    {
        "id": "collector_all",
        "name": "Squad Goals",
        "description": "Unlock all 4 playable characters.",
        "reward_coins": 150,
        "metric": "unlocked_characters_count",
        "target": 4,
    },
    {
        "id": "streak_3",
        "name": "Dedicated Runner",
        "description": "Reach a 3-day login streak.",
        "reward_coins": 80,
        "metric": "login_streak",
        "target": 3,
    },
]

ACHIEVEMENT_MAP = {a["id"]: a for a in ACHIEVEMENTS}

DAILY_CHALLENGE_POOL = [
    {
        "id": "daily_coins_25",
        "title": "Gold Rush",
        "description": "Collect 25 coins across runs today.",
        "metric": "coins_today",
        "target": 25,
        "reward_coins": 45,
    },
    {
        "id": "daily_runs_3",
        "title": "Warm-Up Circuit",
        "description": "Complete 3 runs today.",
        "metric": "games_today",
        "target": 3,
        "reward_coins": 40,
    },
    {
        "id": "daily_score_900",
        "title": "High Velocity",
        "description": "Score at least 900 in a single run today.",
        "metric": "best_score_today",
        "target": 900,
        "reward_coins": 60,
    },
    {
        "id": "daily_dist_1000",
        "title": "Long Haul",
        "description": "Travel 1,000m total today.",
        "metric": "distance_today",
        "target": 1000,
        "reward_coins": 55,
    },
    {
        "id": "daily_score_1500",
        "title": "Hyperdrive",
        "description": "Score at least 1,500 in a single run today.",
        "metric": "best_score_today",
        "target": 1500,
        "reward_coins": 85,
    },
    {
        "id": "daily_coins_50",
        "title": "Vault Breaker",
        "description": "Collect 50 coins across runs today.",
        "metric": "coins_today",
        "target": 50,
        "reward_coins": 75,
    },
]


def get_daily_challenges_for_date(target_date: date) -> list[dict]:
    """Return 3 deterministic daily challenges for a given UTC date."""
    seed = target_date.toordinal()
    pool_len = len(DAILY_CHALLENGE_POOL)
    indices = []
    # Pick 3 distinct challenges using simple deterministic stride
    offset = seed % pool_len
    for step in range(3):
        idx = (offset + step * 2) % pool_len
        while idx in indices:
            idx = (idx + 1) % pool_len
        indices.append(idx)
    return [DAILY_CHALLENGE_POOL[i] for i in indices]

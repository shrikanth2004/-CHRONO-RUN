import time
import pytest
from app import create_app
from extensions import db
from models import User


@pytest.fixture
def app():
    test_app = create_app("testing")
    with test_app.app_context():
        db.create_all()
        yield test_app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def test_index_and_health(client):
    res_page = client.get("/")
    assert res_page.status_code == 200
    assert b"CHRONO RUN" in res_page.data

    res_health = client.get("/api/health")
    assert res_health.status_code == 200
    assert res_health.get_json()["status"] == "ok"


def test_guest_bootstrap_and_upgrade_register_login(client, app, monkeypatch):
    boot = client.get("/api/auth/me")
    assert boot.status_code == 200
    data = boot.get_json()
    assert data["user"]["is_guest"] is True
    assert "volt_runner" in data["user"]["unlocked_characters"]
    assert len(data["daily_challenges"]) == 3
    assert len(data["achievements"]) == 8

    # Play a quick verified run as guest (simulate 5.5s elapsed wall time)
    now = time.time()
    monkeypatch.setattr("services.anticheat.time.time", lambda: now)
    start = client.post("/api/game/start").get_json()

    monkeypatch.setattr("services.anticheat.time.time", lambda: now + 5.5)
    finish = client.post(
        "/api/game/finish",
        json={
            **start,
            "score": 180,
            "distance": 120,
            "coins_collected": 8,
            "duration_ms": 5000,
            "max_speed": 480,
            "environment": "forest",
            "character_id": "volt_runner",
        },
    )
    assert finish.status_code == 200
    fin_data = finish.get_json()
    assert fin_data["user"]["high_score"] == 180
    # 8 run coins + 25 first_run achievement bonus
    assert fin_data["user"]["total_coins"] == 33

    # Register and upgrade the guest account
    reg = client.post(
        "/api/auth/register",
        json={"username": "ChronoAce", "password": "securepassword123", "upgrade_guest": True},
    )
    assert reg.status_code == 201
    reg_data = reg.get_json()
    assert reg_data["user"]["username"] == "ChronoAce"
    assert reg_data["user"]["is_guest"] is False
    assert reg_data["user"]["total_coins"] == 33
    assert reg_data["user"]["high_score"] == 180

    # Verify password is hashed in DB
    with app.app_context():
        u = User.query.filter_by(username="ChronoAce").first()
        assert u is not None
        assert u.password_hash != "securepassword123"
        assert u.check_password("securepassword123")

    # Logout switches back to a new guest; logging in restores ChronoAce
    out = client.post("/api/auth/logout")
    assert out.status_code == 200
    assert out.get_json()["user"]["is_guest"] is True

    login = client.post(
        "/api/auth/login",
        json={"username": "ChronoAce", "password": "securepassword123"},
    )
    assert login.status_code == 200
    assert login.get_json()["user"]["username"] == "ChronoAce"
    assert login.get_json()["user"]["high_score"] == 180


def test_anticheat_rejects_tampered_and_duplicate_runs(client, monkeypatch):
    client.get("/api/auth/me")
    now = time.time()
    monkeypatch.setattr("services.anticheat.time.time", lambda: now)
    token = client.post("/api/game/start").get_json()

    # Tampered signature
    bad_sig = client.post(
        "/api/game/finish",
        json={
            **token,
            "signature": "0" * 64,
            "score": 100,
            "distance": 50,
            "coins_collected": 3,
            "duration_ms": 1000,
            "max_speed": 450,
        },
    )
    assert bad_sig.status_code == 400

    # Implausible wall-time duration (claiming 20s run right after start)
    fake_time = client.post(
        "/api/game/finish",
        json={
            **token,
            "score": 300,
            "distance": 150,
            "coins_collected": 5,
            "duration_ms": 20000,
            "max_speed": 480,
        },
    )
    assert fake_time.status_code == 400

    # Implausible score/distance for 1-second run
    cheated = client.post(
        "/api/game/finish",
        json={
            **token,
            "score": 999999,
            "distance": 50000,
            "coins_collected": 500,
            "duration_ms": 1000,
            "max_speed": 500,
        },
    )
    assert cheated.status_code == 400

    # Legit submission after 6s wall time succeeds once, duplicate fails with 409
    monkeypatch.setattr("services.anticheat.time.time", lambda: now + 6.2)
    legit_payload = {
        **token,
        "score": 250,
        "distance": 140,
        "coins_collected": 5,
        "duration_ms": 6000,
        "max_speed": 500,
    }
    first = client.post("/api/game/finish", json=legit_payload)
    assert first.status_code == 200

    dup = client.post("/api/game/finish", json=legit_payload)
    assert dup.status_code == 409


def test_shop_unlocks_customization_and_leaderboards(client, app, monkeypatch):
    client.get("/api/auth/me")
    client.post(
        "/api/auth/register",
        json={"username": "ShopTester", "password": "password123"},
    )

    # Grant coins via DB for shop test
    with app.app_context():
        u = User.query.filter_by(username="ShopTester").first()
        u.total_coins = 300
        db.session.commit()

    # Unlock kage_fox (150 coins)
    unlock = client.post("/api/shop/unlock-character", json={"character_id": "kage_fox"})
    assert unlock.status_code == 200
    assert unlock.get_json()["user"]["total_coins"] == 150
    assert unlock.get_json()["user"]["selected_character"] == "kage_fox"

    # Too expensive character fails
    fail_unlock = client.post("/api/shop/unlock-character", json={"character_id": "mecha_falcon"})
    assert fail_unlock.status_code == 400

    # Switch environment
    env_res = client.post("/api/shop/customize", json={"environment": "night_city"})
    assert env_res.status_code == 200
    assert env_res.get_json()["user"]["selected_environment"] == "night_city"

    # Submit a run (simulate 10.2s elapsed wall time) and verify all 3 leaderboard periods
    now = time.time()
    monkeypatch.setattr("services.anticheat.time.time", lambda: now)
    token = client.post("/api/game/start").get_json()
    monkeypatch.setattr("services.anticheat.time.time", lambda: now + 10.2)
    run_res = client.post(
        "/api/game/finish",
        json={
            **token,
            "score": 600,
            "distance": 320,
            "coins_collected": 12,
            "duration_ms": 10000,
            "max_speed": 610,
            "environment": "night_city",
            "character_id": "kage_fox",
        },
    )
    assert run_res.status_code == 200

    for period in ("global", "weekly", "daily"):
        lb = client.get(f"/api/leaderboard?period={period}")
        assert lb.status_code == 200
        lb_data = lb.get_json()
        assert len(lb_data["entries"]) == 1
        assert lb_data["entries"][0]["username"] == "ShopTester"
        assert lb_data["entries"][0]["score"] == 600
        assert lb_data["my_rank"]["rank"] == 1

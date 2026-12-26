from flask import Blueprint, current_app, jsonify, request
from extensions import db
from game_catalog import CHARACTER_MAP, ENVIRONMENT_IDS
from models import GameRun
from routes.auth import get_current_user
from services.anticheat import issue_run_token, verify_run_submission
from services.progression import (
    apply_run_progression,
    get_achievements_status,
    get_or_create_daily_challenges,
)

game_bp = Blueprint("game", __name__, url_prefix="/api/game")


@game_bp.post("/start")
def start_run():
    user = get_current_user(create_guest_if_missing=True)
    token_data = issue_run_token(user.id, current_app.config["RUN_TOKEN_SECRET"])
    return jsonify(token_data), 200


@game_bp.post("/finish")
def finish_run():
    user = get_current_user(create_guest_if_missing=True)
    data = request.get_json(silent=True) or {}

    try:
        run_id = str(data.get("run_id") or "")
        issued_at_ms = int(data.get("issued_at_ms"))
        signature = str(data.get("signature") or "")
        score = int(data.get("score", 0))
        distance = int(data.get("distance", 0))
        coins_collected = int(data.get("coins_collected", 0))
        duration_ms = int(data.get("duration_ms", 0))
        max_speed = float(data.get("max_speed", 420.0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric run payload."}), 400

    environment = str(data.get("environment") or user.selected_environment)
    character_id = str(data.get("character_id") or user.selected_character)
    if environment not in ENVIRONMENT_IDS:
        environment = "forest"
    if character_id not in CHARACTER_MAP:
        character_id = user.selected_character

    # Prevent duplicate submission of the same run_id
    if GameRun.query.filter_by(run_id=run_id).first() is not None:
        return jsonify({"error": "Run already recorded."}), 409

    ok, reason = verify_run_submission(
        user_id=user.id,
        secret=current_app.config["RUN_TOKEN_SECRET"],
        run_id=run_id,
        issued_at_ms=issued_at_ms,
        signature=signature,
        score=score,
        distance=distance,
        coins_collected=coins_collected,
        duration_ms=duration_ms,
        max_speed=max_speed,
    )
    if not ok:
        return jsonify({"error": "Run validation failed", "reason": reason}), 400

    run = GameRun(
        user_id=user.id,
        run_id=run_id,
        score=score,
        distance=distance,
        coins_collected=coins_collected,
        duration_ms=duration_ms,
        environment=environment,
        character_id=character_id,
        max_speed=max_speed,
        verified=True,
    )
    db.session.add(run)

    progression = apply_run_progression(
        user,
        score=score,
        distance=distance,
        coins_collected=coins_collected,
    )
    db.session.commit()

    return (
        jsonify(
            {
                "user": user.to_profile_dict(),
                "progression": progression,
                "daily_challenges": get_or_create_daily_challenges(user),
                "achievements": get_achievements_status(user),
            }
        ),
        200,
    )

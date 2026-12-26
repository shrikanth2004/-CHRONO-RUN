from flask import Blueprint, jsonify, request
from extensions import db
from game_catalog import CHARACTER_MAP, ENVIRONMENT_IDS, PALETTE_MAP
from models import UnlockedCharacter, UnlockedPalette
from routes.auth import get_current_user
from services.progression import evaluate_achievements, get_achievements_status

shop_bp = Blueprint("shop", __name__, url_prefix="/api/shop")


@shop_bp.post("/unlock-character")
def unlock_character():
    user = get_current_user(create_guest_if_missing=True)
    data = request.get_json(silent=True) or {}
    character_id = str(data.get("character_id") or "")

    char_def = CHARACTER_MAP.get(character_id)
    if not char_def:
        return jsonify({"error": "Unknown character."}), 404

    owned = {uc.character_id for uc in user.unlocked_characters}
    if character_id in owned:
        user.selected_character = character_id
        db.session.commit()
        return jsonify({"user": user.to_profile_dict(), "already_owned": True}), 200

    price = char_def["price"]
    if user.total_coins < price:
        return jsonify({"error": f"Not enough coins. Need {price} coins."}), 400

    user.total_coins -= price
    db.session.add(UnlockedCharacter(user_id=user.id, character_id=character_id))
    user.selected_character = character_id
    db.session.flush()

    newly_unlocked_achievements = evaluate_achievements(user)
    db.session.commit()

    return (
        jsonify(
            {
                "user": user.to_profile_dict(),
                "newly_unlocked_achievements": newly_unlocked_achievements,
                "achievements": get_achievements_status(user),
            }
        ),
        200,
    )


@shop_bp.post("/unlock-palette")
def unlock_palette():
    user = get_current_user(create_guest_if_missing=True)
    data = request.get_json(silent=True) or {}
    palette_id = str(data.get("palette_id") or "")

    pal_def = PALETTE_MAP.get(palette_id)
    if not pal_def:
        return jsonify({"error": "Unknown palette."}), 404

    owned = {up.palette_id for up in user.unlocked_palettes}
    if palette_id in owned:
        user.selected_palette = palette_id
        db.session.commit()
        return jsonify({"user": user.to_profile_dict(), "already_owned": True}), 200

    price = pal_def["price"]
    if user.total_coins < price:
        return jsonify({"error": f"Not enough coins. Need {price} coins."}), 400

    user.total_coins -= price
    db.session.add(UnlockedPalette(user_id=user.id, palette_id=palette_id))
    user.selected_palette = palette_id
    db.session.commit()

    return jsonify({"user": user.to_profile_dict()}), 200


@shop_bp.post("/customize")
def update_customization():
    user = get_current_user(create_guest_if_missing=True)
    data = request.get_json(silent=True) or {}

    if "character_id" in data:
        char_id = str(data["character_id"])
        owned_chars = {uc.character_id for uc in user.unlocked_characters}
        if char_id not in owned_chars:
            return jsonify({"error": "Character is not unlocked yet."}), 403
        user.selected_character = char_id

    if "palette_id" in data:
        pal_id = str(data["palette_id"])
        owned_pals = {up.palette_id for up in user.unlocked_palettes}
        if pal_id not in owned_pals:
            return jsonify({"error": "Palette is not unlocked yet."}), 403
        user.selected_palette = pal_id

    if "environment" in data:
        env_id = str(data["environment"])
        if env_id not in ENVIRONMENT_IDS:
            return jsonify({"error": "Invalid environment."}), 400
        user.selected_environment = env_id

    db.session.commit()
    return jsonify({"user": user.to_profile_dict()}), 200

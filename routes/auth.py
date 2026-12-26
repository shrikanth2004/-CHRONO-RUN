import re
import secrets
from flask import Blueprint, jsonify, request, session
from extensions import db
from game_catalog import CHARACTERS, CUSTOM_PALETTES, ENVIRONMENTS
from models import User
from services.progression import (
    ensure_starter_unlocks,
    evaluate_achievements,
    get_achievements_status,
    get_or_create_daily_challenges,
    update_login_streak,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,24}$")


def _create_guest_user() -> User:
    """Create a persistent DB-backed guest player so no progress relies on localStorage."""
    suffix = secrets.token_hex(3).upper()
    username = f"Runner_{suffix}"
    while User.query.filter_by(username=username).first() is not None:
        suffix = secrets.token_hex(3).upper()
        username = f"Runner_{suffix}"

    user = User(
        username=username,
        is_guest=True,
        guest_token=secrets.token_urlsafe(24),
    )
    db.session.add(user)
    db.session.flush()
    ensure_starter_unlocks(user)
    get_or_create_daily_challenges(user)
    db.session.commit()
    return user


def get_current_user(create_guest_if_missing: bool = False) -> User | None:
    user_id = session.get("user_id")
    user = db.session.get(User, user_id) if user_id else None
    if user is None:
        guest_token = request.headers.get("X-Guest-Token")
        if guest_token:
            user = User.query.filter_by(guest_token=guest_token, is_guest=True).first()
            if user:
                session["user_id"] = user.id
                session.permanent = True
    if user is None and create_guest_if_missing:
        user = _create_guest_user()
        session["user_id"] = user.id
        session.permanent = True
    return user


def _build_bootstrap_payload(user: User) -> dict:
    streak_changed = update_login_streak(user)
    ensure_starter_unlocks(user)
    evaluate_achievements(user)
    daily_challenges = get_or_create_daily_challenges(user)
    if streak_changed or db.session.new or db.session.dirty:
        db.session.commit()

    return {
        "user": user.to_profile_dict(),
        "guest_token": user.guest_token if user.is_guest else None,
        "daily_challenges": daily_challenges,
        "achievements": get_achievements_status(user),
        "catalog": {
            "characters": CHARACTERS,
            "palettes": CUSTOM_PALETTES,
            "environments": ENVIRONMENTS,
        },
    }


@auth_bp.get("/me")
def get_me():
    user = get_current_user(create_guest_if_missing=True)
    return jsonify(_build_bootstrap_payload(user)), 200


@auth_bp.post("/guest")
def ensure_guest():
    user = get_current_user(create_guest_if_missing=True)
    return jsonify(_build_bootstrap_payload(user)), 200


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""
    upgrade_guest = bool(data.get("upgrade_guest", True))

    if not USERNAME_RE.match(username):
        return (
            jsonify(
                {
                    "error": "Username must be 3-24 characters using letters, numbers, or underscores."
                }
            ),
            400,
        )
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400

    existing = User.query.filter(db.func.lower(User.username) == username.lower()).first()
    if existing:
        return jsonify({"error": "That username is already taken."}), 409

    current_user = get_current_user(create_guest_if_missing=False)
    if current_user and current_user.is_guest and upgrade_guest:
        # Promote current guest session to a registered account, keeping all progress
        current_user.username = username
        current_user.set_password(password)
        current_user.is_guest = False
        current_user.guest_token = None
        user = current_user
    else:
        user = User(username=username, is_guest=False)
        user.set_password(password)
        db.session.add(user)
        db.session.flush()
        ensure_starter_unlocks(user)
        get_or_create_daily_challenges(user)

    db.session.commit()
    session["user_id"] = user.id
    session.permanent = True
    return jsonify(_build_bootstrap_payload(user)), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    user = User.query.filter(
        db.func.lower(User.username) == username.lower(),
        User.is_guest.is_(False),
    ).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid username or password."}), 401

    session["user_id"] = user.id
    session.permanent = True
    return jsonify(_build_bootstrap_payload(user)), 200


@auth_bp.post("/logout")
def logout():
    session.pop("user_id", None)
    guest_user = _create_guest_user()
    session["user_id"] = guest_user.id
    session.permanent = True
    return jsonify(_build_bootstrap_payload(guest_user)), 200

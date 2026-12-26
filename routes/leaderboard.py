from datetime import datetime, timedelta, timezone
from flask import Blueprint, jsonify, request
from sqlalchemy import desc, func
from extensions import db
from models import GameRun, User
from routes.auth import get_current_user

leaderboard_bp = Blueprint("leaderboard", __name__, url_prefix="/api/leaderboard")


@leaderboard_bp.get("")
def get_leaderboard():
    period = (request.args.get("period") or "global").lower()
    if period not in {"global", "weekly", "daily"}:
        period = "global"

    try:
        limit = min(max(int(request.args.get("limit", 25)), 1), 100)
    except ValueError:
        limit = 25

    current_user = get_current_user(create_guest_if_missing=False)
    now = datetime.now(timezone.utc)

    if period == "global":
        top_users = (
            User.query.filter(User.high_score > 0)
            .order_by(desc(User.high_score), desc(User.best_distance), User.id.asc())
            .limit(limit)
            .all()
        )
        entries = [
            {
                "rank": idx + 1,
                "user_id": u.id,
                "username": u.username,
                "score": u.high_score,
                "distance": u.best_distance,
                "character_id": u.selected_character,
                "is_guest": u.is_guest,
                "is_self": current_user is not None and u.id == current_user.id,
            }
            for idx, u in enumerate(top_users)
        ]

        my_rank = None
        if current_user and current_user.high_score > 0:
            higher_count = User.query.filter(User.high_score > current_user.high_score).count()
            my_rank = {
                "rank": higher_count + 1,
                "username": current_user.username,
                "score": current_user.high_score,
                "distance": current_user.best_distance,
            }
    else:
        if period == "daily":
            since = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
        else:
            since = now - timedelta(days=7)

        subq = (
            db.session.query(
                GameRun.user_id.label("user_id"),
                func.max(GameRun.score).label("best_score"),
                func.max(GameRun.distance).label("best_distance"),
            )
            .filter(GameRun.verified.is_(True), GameRun.created_at >= since)
            .group_by(GameRun.user_id)
            .subquery()
        )

        rows = (
            db.session.query(User, subq.c.best_score, subq.c.best_distance)
            .join(subq, User.id == subq.c.user_id)
            .order_by(desc(subq.c.best_score), desc(subq.c.best_distance), User.id.asc())
            .limit(limit)
            .all()
        )

        entries = [
            {
                "rank": idx + 1,
                "user_id": u.id,
                "username": u.username,
                "score": int(best_score),
                "distance": int(best_distance),
                "character_id": u.selected_character,
                "is_guest": u.is_guest,
                "is_self": current_user is not None and u.id == current_user.id,
            }
            for idx, (u, best_score, best_distance) in enumerate(rows)
        ]

        my_rank = None
        if current_user:
            my_best = (
                db.session.query(
                    func.max(GameRun.score), func.max(GameRun.distance)
                )
                .filter(
                    GameRun.user_id == current_user.id,
                    GameRun.verified.is_(True),
                    GameRun.created_at >= since,
                )
                .first()
            )
            if my_best and my_best[0] is not None:
                my_score = int(my_best[0])
                higher_count = (
                    db.session.query(func.count())
                    .select_from(subq)
                    .filter(subq.c.best_score > my_score)
                    .scalar()
                )
                my_rank = {
                    "rank": int(higher_count or 0) + 1,
                    "username": current_user.username,
                    "score": my_score,
                    "distance": int(my_best[1] or 0),
                }

    return jsonify({"period": period, "entries": entries, "my_rank": my_rank}), 200

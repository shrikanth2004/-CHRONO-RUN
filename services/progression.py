from datetime import date, datetime, timedelta, timezone
from extensions import db
from game_catalog import ACHIEVEMENTS, get_daily_challenges_for_date
from models import (
    DailyChallengeProgress,
    UnlockedCharacter,
    UnlockedPalette,
    User,
    UserAchievement,
)


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def ensure_starter_unlocks(user: User) -> None:
    """Guarantee every user owns the starter character and default color palette."""
    has_char = any(uc.character_id == "volt_runner" for uc in user.unlocked_characters)
    if not has_char:
        db.session.add(UnlockedCharacter(user_id=user.id, character_id="volt_runner"))

    has_palette = any(up.palette_id == "classic" for up in user.unlocked_palettes)
    if not has_palette:
        db.session.add(UnlockedPalette(user_id=user.id, palette_id="classic"))


def update_login_streak(user: User) -> bool:
    """Update daily login streak based on UTC date. Returns True if streak changed."""
    today = utc_today()
    last = user.last_login_date
    if last == today:
        return False
    if last == today - timedelta(days=1):
        user.login_streak = (user.login_streak or 0) + 1
    else:
        user.login_streak = 1
    user.last_login_date = today
    return True


def get_or_create_daily_challenges(user: User, target_date: date | None = None) -> list[dict]:
    """Ensure today's 3 daily challenge rows exist for the user and return serialized state."""
    today = target_date or utc_today()
    templates = get_daily_challenges_for_date(today)

    existing_rows = {
        row.challenge_id: row
        for row in DailyChallengeProgress.query.filter_by(
            user_id=user.id, challenge_date=today
        ).all()
    }

    created = False
    for tpl in templates:
        if tpl["id"] not in existing_rows:
            row = DailyChallengeProgress(
                user_id=user.id,
                challenge_date=today,
                challenge_id=tpl["id"],
                progress=0,
                target=tpl["target"],
                completed=False,
                reward_claimed=False,
            )
            db.session.add(row)
            existing_rows[tpl["id"]] = row
            created = True

    if created:
        db.session.flush()

    result = []
    for tpl in templates:
        row = existing_rows[tpl["id"]]
        result.append(
            {
                "id": tpl["id"],
                "title": tpl["title"],
                "description": tpl["description"],
                "metric": tpl["metric"],
                "target": tpl["target"],
                "progress": min(row.progress, tpl["target"]),
                "completed": row.completed,
                "reward_coins": tpl["reward_coins"],
            }
        )
    return result


def evaluate_achievements(user: User) -> list[dict]:
    """Unlock any newly satisfied achievements and credit their coin rewards."""
    owned_ids = {ua.achievement_id for ua in user.achievements}
    unlocked_chars_count = len({uc.character_id for uc in user.unlocked_characters})

    metrics = {
        "total_games": user.total_games,
        "high_score": user.high_score,
        "lifetime_coins_earned": user.lifetime_coins_earned,
        "best_distance": user.best_distance,
        "unlocked_characters_count": unlocked_chars_count,
        "login_streak": user.login_streak,
    }

    newly_unlocked = []
    for ach in ACHIEVEMENTS:
        if ach["id"] in owned_ids:
            continue
        current_val = metrics.get(ach["metric"], 0)
        if current_val >= ach["target"]:
            db.session.add(UserAchievement(user_id=user.id, achievement_id=ach["id"]))
            user.total_coins += ach["reward_coins"]
            newly_unlocked.append(ach)

    return newly_unlocked


def get_achievements_status(user: User) -> list[dict]:
    """Return all achievements with unlocked state and progress."""
    owned = {ua.achievement_id: ua.unlocked_at for ua in user.achievements}
    unlocked_chars_count = len({uc.character_id for uc in user.unlocked_characters})

    metrics = {
        "total_games": user.total_games,
        "high_score": user.high_score,
        "lifetime_coins_earned": user.lifetime_coins_earned,
        "best_distance": user.best_distance,
        "unlocked_characters_count": unlocked_chars_count,
        "login_streak": user.login_streak,
    }

    items = []
    for ach in ACHIEVEMENTS:
        current_val = metrics.get(ach["metric"], 0)
        is_unlocked = ach["id"] in owned
        items.append(
            {
                **ach,
                "unlocked": is_unlocked,
                "progress": min(current_val, ach["target"]),
                "unlocked_at": owned[ach["id"]].isoformat() if is_unlocked else None,
            }
        )
    return items


def apply_run_progression(
    user: User,
    *,
    score: int,
    distance: int,
    coins_collected: int,
) -> dict:
    """Update player stats, daily challenges, and achievements after a verified run."""
    today = utc_today()
    update_login_streak(user)

    is_new_best = score > user.high_score
    user.total_games += 1
    user.total_coins += coins_collected
    user.lifetime_coins_earned += coins_collected
    if score > user.high_score:
        user.high_score = score
    if distance > user.best_distance:
        user.best_distance = distance

    # Ensure daily challenges exist and update progress
    get_or_create_daily_challenges(user, today)
    templates = {tpl["id"]: tpl for tpl in get_daily_challenges_for_date(today)}
    rows = DailyChallengeProgress.query.filter_by(user_id=user.id, challenge_date=today).all()

    completed_challenges = []
    bonus_coins = 0

    for row in rows:
        tpl = templates.get(row.challenge_id)
        if not tpl:
            continue
        metric = tpl["metric"]
        if metric == "coins_today":
            row.progress += coins_collected
        elif metric == "games_today":
            row.progress += 1
        elif metric == "distance_today":
            row.progress += distance
        elif metric == "best_score_today":
            row.progress = max(row.progress, score)

        if not row.completed and row.progress >= row.target:
            row.completed = True
            if not row.reward_claimed:
                row.reward_claimed = True
                user.total_coins += tpl["reward_coins"]
                bonus_coins += tpl["reward_coins"]
            completed_challenges.append(tpl)

    newly_unlocked_achievements = evaluate_achievements(user)
    for ach in newly_unlocked_achievements:
        bonus_coins += ach["reward_coins"]

    return {
        "is_new_best": is_new_best,
        "completed_daily_challenges": completed_challenges,
        "newly_unlocked_achievements": newly_unlocked_achievements,
        "bonus_coins": bonus_coins,
    }

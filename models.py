from datetime import date, datetime, timezone
from werkzeug.security import check_password_hash, generate_password_hash
from extensions import db


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(32), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=True)  # Nullable for guest accounts
    is_guest = db.Column(db.Boolean, default=False, nullable=False)
    guest_token = db.Column(db.String(64), unique=True, nullable=True, index=True)

    total_coins = db.Column(db.Integer, default=0, nullable=False)
    lifetime_coins_earned = db.Column(db.Integer, default=0, nullable=False)
    high_score = db.Column(db.Integer, default=0, nullable=False, index=True)
    best_distance = db.Column(db.Integer, default=0, nullable=False)
    total_games = db.Column(db.Integer, default=0, nullable=False)

    selected_character = db.Column(db.String(32), default="volt_runner", nullable=False)
    selected_palette = db.Column(db.String(32), default="classic", nullable=False)
    selected_environment = db.Column(db.String(32), default="forest", nullable=False)

    login_streak = db.Column(db.Integer, default=1, nullable=False)
    last_login_date = db.Column(db.Date, default=lambda: datetime.now(timezone.utc).date(), nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    unlocked_characters = db.relationship(
        "UnlockedCharacter", back_populates="user", cascade="all, delete-orphan"
    )
    unlocked_palettes = db.relationship(
        "UnlockedPalette", back_populates="user", cascade="all, delete-orphan"
    )
    achievements = db.relationship(
        "UserAchievement", back_populates="user", cascade="all, delete-orphan"
    )
    daily_challenges = db.relationship(
        "DailyChallengeProgress", back_populates="user", cascade="all, delete-orphan"
    )
    game_runs = db.relationship(
        "GameRun", back_populates="user", cascade="all, delete-orphan"
    )

    def set_password(self, raw_password: str) -> None:
        self.password_hash = generate_password_hash(raw_password, method="pbkdf2:sha256")

    def check_password(self, raw_password: str) -> bool:
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, raw_password)

    def to_profile_dict(self) -> dict:
        return {
            "id": self.id,
            "username": self.username,
            "is_guest": self.is_guest,
            "total_coins": self.total_coins,
            "lifetime_coins_earned": self.lifetime_coins_earned,
            "high_score": self.high_score,
            "best_distance": self.best_distance,
            "total_games": self.total_games,
            "selected_character": self.selected_character,
            "selected_palette": self.selected_palette,
            "selected_environment": self.selected_environment,
            "login_streak": self.login_streak,
            "unlocked_characters": [uc.character_id for uc in self.unlocked_characters],
            "unlocked_palettes": [up.palette_id for up in self.unlocked_palettes],
        }


class UnlockedCharacter(db.Model):
    __tablename__ = "unlocked_characters"
    __table_args__ = (db.UniqueConstraint("user_id", "character_id", name="uq_user_character"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    character_id = db.Column(db.String(32), nullable=False)
    unlocked_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    user = db.relationship("User", back_populates="unlocked_characters")


class UnlockedPalette(db.Model):
    __tablename__ = "unlocked_palettes"
    __table_args__ = (db.UniqueConstraint("user_id", "palette_id", name="uq_user_palette"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    palette_id = db.Column(db.String(32), nullable=False)
    unlocked_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    user = db.relationship("User", back_populates="unlocked_palettes")


class UserAchievement(db.Model):
    __tablename__ = "user_achievements"
    __table_args__ = (db.UniqueConstraint("user_id", "achievement_id", name="uq_user_achievement"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    achievement_id = db.Column(db.String(48), nullable=False)
    unlocked_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    user = db.relationship("User", back_populates="achievements")


class DailyChallengeProgress(db.Model):
    __tablename__ = "daily_challenge_progress"
    __table_args__ = (
        db.UniqueConstraint("user_id", "challenge_date", "challenge_id", name="uq_user_daily_challenge"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    challenge_date = db.Column(db.Date, default=lambda: date.today(), nullable=False, index=True)
    challenge_id = db.Column(db.String(48), nullable=False)
    progress = db.Column(db.Integer, default=0, nullable=False)
    target = db.Column(db.Integer, nullable=False)
    completed = db.Column(db.Boolean, default=False, nullable=False)
    reward_claimed = db.Column(db.Boolean, default=False, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = db.relationship("User", back_populates="daily_challenges")


class GameRun(db.Model):
    __tablename__ = "game_runs"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    run_id = db.Column(db.String(64), unique=True, nullable=False, index=True)
    score = db.Column(db.Integer, nullable=False, index=True)
    distance = db.Column(db.Integer, nullable=False)
    coins_collected = db.Column(db.Integer, nullable=False)
    duration_ms = db.Column(db.Integer, nullable=False)
    environment = db.Column(db.String(32), nullable=False)
    character_id = db.Column(db.String(32), nullable=False)
    max_speed = db.Column(db.Float, nullable=False)
    verified = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user = db.relationship("User", back_populates="game_runs")

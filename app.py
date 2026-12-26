import os
from dotenv import load_dotenv

load_dotenv()

from flask import Flask, jsonify, render_template
from sqlalchemy import text

from config import CONFIG_MAP
from extensions import cors, db, migrate
from routes.auth import auth_bp
from routes.game import game_bp
from routes.leaderboard import leaderboard_bp
from routes.shop import shop_bp


BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def create_app(config_name: str | None = None) -> Flask:
    default_env = "production" if os.environ.get("VERCEL") else "development"
    env_name = config_name or os.environ.get("FLASK_ENV", default_env)
    cfg_class = CONFIG_MAP.get(env_name, CONFIG_MAP["development"])

    app = Flask(
        __name__,
        template_folder=os.path.join(BASE_DIR, "templates"),
        static_folder=os.path.join(BASE_DIR, "static"),
    )
    app.config.from_object(cfg_class)

    missing_env = []
    if env_name == "production" and not os.environ.get("DATABASE_URL"):
        missing_env.append("DATABASE_URL")
    if env_name == "production" and not os.environ.get("SECRET_KEY"):
        missing_env.append("SECRET_KEY")

    db.init_app(app)
    migrate.init_app(app, db)

    cors_origins = app.config.get("CORS_ORIGINS", ["*"])
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": cors_origins}},
        supports_credentials=True,
    )

    # Ensure models are imported so Flask-Migrate detects them
    import models  # noqa: F401

    app.register_blueprint(auth_bp)
    app.register_blueprint(game_bp)
    app.register_blueprint(shop_bp)
    app.register_blueprint(leaderboard_bp)

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/health")
    def health():
        if missing_env:
            return (
                jsonify(
                    {
                        "status": "error",
                        "missing_env": missing_env,
                        "database": "not_configured",
                    }
                ),
                500,
            )
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok", "database": "connected"}), 200
        except Exception as exc:
            return jsonify({"status": "error", "database": str(exc)}), 500

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)

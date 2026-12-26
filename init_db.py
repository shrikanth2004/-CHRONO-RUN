"""Database initialization and migration helper script."""
import os
from flask_migrate import upgrade
from sqlalchemy import text
from app import create_app
from extensions import db


def init_database() -> None:
    app = create_app()
    with app.app_context():
        db.session.execute(text("SELECT 1"))
        migrations_dir = os.path.join(os.path.dirname(__file__), "migrations")
        if os.path.isdir(migrations_dir):
            upgrade()
            print("Database migrated via Flask-Migrate upgrade().")
        else:
            db.create_all()
            print("Database tables created via db.create_all().")


if __name__ == "__main__":
    init_database()

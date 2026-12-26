# CHRONO RUN — Endless Runner Game

A modern Chrome Dino-inspired endless runner built with **HTML5 Canvas**, **CSS3**, **Vanilla JavaScript**, and **Python Flask + PostgreSQL**.

## Features

- **Core Gameplay**: Auto-running character, jump (`Space` / tap), slide & fast-fall (`Down Arrow` / swipe down), pause (`P`), restart (`Enter`), progressive speed scaling, randomized obstacles (`rock`, `box`, `spikes`, `bird`), spinning coins, and particle effects.
- **3 Parallax Environments**: Emerald Forest, Sunlit Desert, and Neon Night City.
- **4 Unlockable Characters + Color Customization**: `Volt Dino`, `Kage Fox`, `Astro Rex`, `Mecha Falcon`, plus 5 unlockable core/trail color palettes.
- **Power-Ups**: Shield (absorbs 1 hit), Coin Magnet (pulls nearby coins), and Speed Boost (1.45x turbo + obstacle smash).
- **Progression & Quests**: Daily login streaks, 3 rotating daily challenges, and 8 achievements with coin rewards—all persisted in PostgreSQL.
- **Accounts & Guest Play**: Instant persistent guest sessions with seamless one-click upgrade to a registered account (`pbkdf2:sha256` password hashing).
- **Leaderboards & Anti-Cheat**: Global, Weekly, and Daily leaderboards backed by HMAC-signed run tokens and server-side physics plausibility checks.
- **Procedural Audio**: Web Audio API synthesized sound effects and dynamic synth background music with separate SFX/Music mute controls.
- **Desktop & Mobile Ready**: Portrait and landscape responsive canvas with `touch-action: none` to prevent accidental page scrolling while playing.

## Project Structure

```text
chromedynogame/
├── app.py                  # Flask application factory & WSGI entrypoint
├── config.py               # Environment-driven configuration & DB pooling
├── extensions.py           # SQLAlchemy, Flask-Migrate, CORS instances
├── models.py               # PostgreSQL / SQLAlchemy models
├── game_catalog.py         # Environments, characters, palettes, achievements, challenges
├── init_db.py              # Database connection & migration helper
├── routes/
│   ├── auth.py             # Guest sessions, register, login, logout, bootstrap
│   ├── game.py             # Run start/finish & progression updates
│   ├── shop.py             # Character/palette unlocks & customization
│   └── leaderboard.py      # Global, weekly, daily leaderboards
├── services/
│   ├── anticheat.py        # HMAC run tokens & physics validation
│   └── progression.py      # Streaks, daily challenges, achievements
├── migrations/             # Flask-Migrate Alembic migration scripts
├── templates/index.html    # Game shell
├── static/css/style.css    # Responsive styles
├── static/js/              # Modular JS (engine, renderer, audio, api, ui, main)
└── tests/test_app.py       # Pytest API & anti-cheat test suite
```

## Local Development Setup

1. **Create and activate a virtual environment**:
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   # macOS/Linux:
   source .venv/bin/activate
   ```

2. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your values (for local quick testing you can keep SQLite, or point `DATABASE_URL` directly to Neon/Supabase PostgreSQL):
   ```bash
   cp .env.example .env
   ```

4. **Initialize / Migrate the database**:
   ```bash
   flask --app app db upgrade
   # or:
   python init_db.py
   ```

5. **Run the server**:
   ```bash
   python app.py
   ```
   Open `http://localhost:5000`.

6. **Run tests**:
   ```bash
   pytest -v
   ```

## Hosted PostgreSQL & Deployment (Vercel / Render + Neon / Supabase)

### Option A: Deploy on Vercel (with Neon or Supabase PostgreSQL)

1. **Create a PostgreSQL database** on [Neon](https://neon.tech) or [Supabase](https://supabase.com) (or add **Neon Postgres** directly from the Vercel Marketplace Storage tab) and copy the connection string:
   ```text
   postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
   ```
2. **Initialize the database tables** once from your machine (pointing `DATABASE_URL` to your Neon/Supabase URI):
   ```powershell
   $env:DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require"
   .venv\Scripts\python.exe init_db.py
   ```
3. **Add Environment Variables in Vercel** (*Project Settings → Environment Variables*):
   - `FLASK_ENV=production`
   - `DATABASE_URL=<your-postgresql-connection-string>`
   - `SECRET_KEY=<long-random-string>`
   - `RUN_TOKEN_SECRET=<another-long-random-string>`
   - `SESSION_COOKIE_SECURE=true`
4. **Deploy**:
   - Push this repo to GitHub/GitLab/Bitbucket and import it in [Vercel](https://vercel.com/new) (or run `vercel --prod` with Vercel CLI).
   - [vercel.json](vercel.json) and [api/index.py](api/index.py) route `/static/*` directly via Vercel CDN and all pages/APIs to the Flask WSGI app, using `NullPool` automatically for serverless PostgreSQL safety.

### Option B: Deploy on Render / Railway

1. **Set production environment variables**:
   - `FLASK_ENV=production`
   - `DATABASE_URL=<your-postgresql-connection-string>`
   - `SECRET_KEY=<long-random-string>`
   - `RUN_TOKEN_SECRET=<another-long-random-string>`
   - `SESSION_COOKIE_SECURE=true`
   - `CORS_ORIGINS=*` (or your separate frontend domain if hosted apart, with `SESSION_COOKIE_SAMESITE=None` for cross-origin cookies)
2. **Deploy**:
   - `Procfile` and `render.yaml` are included out of the box.
   - Startup automatically runs `flask --app app db upgrade` before launching `gunicorn app:app`.

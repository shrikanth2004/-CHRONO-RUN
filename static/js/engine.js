import { GAME_CONFIG } from "./config.js";

export class ChronoEngine {
  constructor(soundManager, callbacks = {}) {
    this.sound = soundManager;
    this.callbacks = callbacks;
    this.viewWidth = GAME_CONFIG.WIDTH;
    this.viewHeight = GAME_CONFIG.HEIGHT;
    this.groundY = GAME_CONFIG.GROUND_Y;
    this.reset("forest");
  }

  setViewport(viewWidth, viewHeight) {
    const newW = Math.max(480, Math.round(viewWidth));
    const newH = Math.max(420, Math.round(viewHeight));
    const newGroundY = Math.round(newH - 78);
    const dy = newGroundY - this.groundY;

    this.viewWidth = newW;
    this.viewHeight = newH;
    this.groundY = newGroundY;

    if (this.player) {
      this.player.x = newW < 700 ? 78 : GAME_CONFIG.PLAYER_X;
      if (this.player.grounded) {
        this.player.y = this.groundY - this.player.height;
      } else {
        this.player.y += dy;
      }
    }
    if (dy !== 0) {
      for (const o of this.obstacles || []) o.y += dy;
      for (const c of this.coins || []) c.y += dy;
      for (const p of this.pickups || []) p.y += dy;
      for (const pt of this.particles || []) pt.y += dy;
    }
  }

  reset(environment = "forest") {
    this.state = "idle"; // idle | running | paused | gameover
    this.environment = environment;

    this.score = 0;
    this.distance = 0;
    this.distancePx = 0;
    this.coinsCollected = 0;
    this.speed = GAME_CONFIG.BASE_SPEED;
    this.maxSpeedReached = GAME_CONFIG.BASE_SPEED;
    this.elapsedMs = 0;
    this.nextMilestone = 500;
    this.worldTime = 0;

    this.player = {
      x: this.viewWidth < 700 ? 78 : GAME_CONFIG.PLAYER_X,
      y: this.groundY - GAME_CONFIG.PLAYER_STAND_H,
      vy: 0,
      width: GAME_CONFIG.PLAYER_STAND_W,
      height: GAME_CONFIG.PLAYER_STAND_H,
      grounded: true,
      sliding: false,
      slideTimerMs: 0,
      fastFalling: false,
      jumpBufferMs: 0,
      invulnMs: 0,
      squashX: 1,
      squashY: 1,
      runCycle: 0,
      trail: [],
    };

    this.powerups = {
      shield: 0,
      magnet: 0,
      boost: 0,
    };

    this.obstacles = [];
    this.coins = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];

    this.spawnTimer = 0.9;
    this.coinTimer = 1.1;
    this.powerupTimer = 7.5;
    this.shakeMs = 0;
  }

  start(environment) {
    this.reset(environment || this.environment);
    this.state = "running";
    this.sound.unlock();
    this.sound.startMusic();
  }

  pause() {
    if (this.state !== "running") return;
    this.state = "paused";
    this.sound.stopMusic();
  }

  resume() {
    if (this.state !== "paused") return;
    this.state = "running";
    this.sound.startMusic();
  }

  togglePause() {
    if (this.state === "running") {
      this.pause();
      return true;
    }
    if (this.state === "paused") {
      this.resume();
      return false;
    }
    return false;
  }

  jump() {
    if (this.state !== "running") return false;
    const p = this.player;
    if (!p.grounded) {
      // Buffer jump input just before landing so consecutive jumps feel effortless
      p.jumpBufferMs = GAME_CONFIG.JUMP_BUFFER_MS;
      return false;
    }

    if (p.sliding) {
      this._endSlide();
    }
    p.vy = GAME_CONFIG.JUMP_VELOCITY;
    p.grounded = false;
    p.fastFalling = false;
    p.jumpBufferMs = 0;
    p.squashX = 0.84;
    p.squashY = 1.18;
    this._emitDust(p.x + p.width * 0.4, this.groundY, 8);
    this.sound.playJump();
    return true;
  }

  slide() {
    if (this.state !== "running") return false;
    const p = this.player;
    if (!p.grounded) {
      // Fast-fall mid-air, then auto-slide upon landing
      p.fastFalling = true;
      p.vy = Math.max(p.vy, 480);
      return true;
    }
    if (p.sliding) {
      p.slideTimerMs = GAME_CONFIG.SLIDE_DURATION_MS;
      return false;
    }
    p.sliding = true;
    p.slideTimerMs = GAME_CONFIG.SLIDE_DURATION_MS;
    p.width = GAME_CONFIG.PLAYER_SLIDE_W;
    p.height = GAME_CONFIG.PLAYER_SLIDE_H;
    p.y = this.groundY - p.height;
    p.squashX = 1.15;
    p.squashY = 0.82;
    this._emitDust(p.x + 12, this.groundY, 6);
    this.sound.playSlide();
    return true;
  }

  _endSlide() {
    const p = this.player;
    if (!p.sliding) return;
    p.sliding = false;
    p.slideTimerMs = 0;
    p.width = GAME_CONFIG.PLAYER_STAND_W;
    p.height = GAME_CONFIG.PLAYER_STAND_H;
    p.y = this.groundY - p.height;
  }

  update(dtSeconds) {
    this.worldTime += dtSeconds;

    if (this.shakeMs > 0) {
      this.shakeMs = Math.max(0, this.shakeMs - dtSeconds * 1000);
    }

    if (this.state !== "running") {
      // Gentle idle animation
      if (this.state === "idle") {
        this.player.runCycle += dtSeconds * 8;
      }
      this._updateParticles(dtSeconds);
      return;
    }

    const dt = Math.min(dtSeconds, 0.05);
    const dtMs = dt * 1000;
    this.elapsedMs += dtMs;

    // Power-up timers
    for (const key of ["shield", "magnet", "boost"]) {
      if (this.powerups[key] > 0) {
        this.powerups[key] = Math.max(0, this.powerups[key] - dtMs);
      }
    }

    // Speed progression
    const baseTargetSpeed = Math.min(
      GAME_CONFIG.MAX_SPEED,
      GAME_CONFIG.BASE_SPEED + this.score * GAME_CONFIG.SPEED_RAMP_PER_SCORE
    );
    const boostMult = this.powerups.boost > 0 ? GAME_CONFIG.BOOST_MULTIPLIER : 1.0;
    this.speed = baseTargetSpeed * boostMult;
    if (this.speed > this.maxSpeedReached) {
      this.maxSpeedReached = this.speed;
    }
    this.sound.setTempoFactor(1 + (this.speed - GAME_CONFIG.BASE_SPEED) / 1600);

    // Distance & score accumulation
    const deltaPx = this.speed * dt;
    this.distancePx += deltaPx;
    this.distance = Math.floor(this.distancePx / GAME_CONFIG.PIXELS_PER_METER);
    const scoreRate = this.powerups.boost > 0 ? 45 : 30;
    this.score = Math.max(
      this.score,
      Math.floor((this.elapsedMs / 1000) * scoreRate + this.coinsCollected * 15 + this.distance * 0.4)
    );

    if (this.score >= this.nextMilestone) {
      this._addFloatingText(this.player.x + 20, this.player.y - 24, `${this.nextMilestone} PTS!`, "#38bdf8");
      this.sound.playMilestone();
      this.nextMilestone += 500;
    }

    this._updatePlayer(dt, dtMs);
    this._updateSpawners(dt);
    this._updateObstacles(dt, deltaPx);
    this._updateCoins(dt, deltaPx);
    this._updatePickups(dt, deltaPx);
    this._updateParticles(dt);
    this._checkCollisions();
  }

  _updatePlayer(dt, dtMs) {
    const p = this.player;
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    if (p.invulnMs > 0) {
      p.invulnMs = Math.max(0, p.invulnMs - dtMs);
    }

    if (p.jumpBufferMs > 0) {
      p.jumpBufferMs = Math.max(0, p.jumpBufferMs - dtMs);
    }

    if (p.sliding) {
      p.slideTimerMs -= dtMs;
      if (p.slideTimerMs <= 0) {
        this._endSlide();
      }
    }

    if (!p.grounded) {
      const grav = p.fastFalling
        ? GAME_CONFIG.FAST_FALL_GRAVITY
        : GAME_CONFIG.GRAVITY * (p.vy > 0 ? GAME_CONFIG.FALL_GRAVITY_MULT : 1.0);
      p.vy += grav * dt;
      p.y += p.vy * dt;

      const groundTop = this.groundY - p.height;
      if (p.y >= groundTop) {
        p.y = groundTop;
        p.vy = 0;
        p.grounded = true;
        p.squashX = 1.18;
        p.squashY = 0.84;
        this._emitDust(p.x + p.width * 0.5, this.groundY, 6);
        if (p.fastFalling) {
          p.fastFalling = false;
          this.slide();
        } else if (p.jumpBufferMs > 0) {
          this.jump();
        }
      }
    } else {
      p.runCycle += dt * (this.speed / 32);
      if (Math.random() < dt * (this.powerups.boost > 0 ? 28 : 10)) {
        this._emitDust(p.x + 8, this.groundY - 2, 1);
      }
    }

    // Motion trail positions
    p.trail.unshift({ x: p.x + p.width * 0.35, y: p.y + p.height * 0.5, alpha: 0.55 });
    if (p.trail.length > 10) {
      p.trail.pop();
    }
    for (const pt of p.trail) {
      pt.x -= this.speed * dt * 0.45;
      pt.alpha *= 0.86;
    }

    if (this.powerups.boost > 0 && Math.random() < dt * 35) {
      this.particles.push({
        x: p.x + Math.random() * 14,
        y: p.y + Math.random() * p.height,
        vx: -this.speed * 0.55,
        vy: (Math.random() - 0.5) * 30,
        size: 3 + Math.random() * 3,
        life: 0.25,
        maxLife: 0.25,
        color: "#fde047",
        type: "streak",
      });
    }
  }

  _updateSpawners(dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnObstacle();
      const speedFactor = Math.max(0.58, GAME_CONFIG.BASE_SPEED / this.speed);
      this.spawnTimer = (1.04 + Math.random() * 0.72) * speedFactor;
    }

    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this._spawnCoinPattern();
      this.coinTimer = 1.15 + Math.random() * 1.1;
    }

    this.powerupTimer -= dt;
    if (this.powerupTimer <= 0) {
      this._spawnPowerup();
      this.powerupTimer = 9.5 + Math.random() * 6.5;
    }
  }

  _spawnObstacle() {
    const roll = Math.random();
    const spawnX = this.viewWidth + 50;
    let obs;

    if (roll < 0.28) {
      // Rock
      const size = 38 + Math.random() * 14;
      obs = {
        type: "rock",
        x: spawnX,
        y: this.groundY - size,
        width: size + 8,
        height: size,
      };
    } else if (roll < 0.52) {
      // Crate / Box (occasionally stacked/wide)
      const tall = Math.random() < 0.35 && this.score > 250;
      const w = tall ? 46 : 44;
      const h = tall ? 62 : 44;
      obs = {
        type: "box",
        x: spawnX,
        y: this.groundY - h,
        width: w,
        height: h,
      };
    } else if (roll < 0.76) {
      // Spikes (low wide hazard)
      const count = this.score > 450 && Math.random() < 0.45 ? 3 : 2;
      const w = count * 22;
      obs = {
        type: "spikes",
        count,
        x: spawnX,
        y: this.groundY - 30,
        width: w,
        height: 30,
      };
    } else {
      // Bird (low or slide-under height)
      const highBird = Math.random() < 0.62;
      const y = highBird
        ? this.groundY - 76 // forces slide or very crisp jump
        : this.groundY - 46; // jump over
      obs = {
        type: "bird",
        x: spawnX,
        y,
        width: 48,
        height: 34,
        wingPhase: Math.random() * Math.PI * 2,
        speedOffset: 40 + Math.random() * 45,
      };
    }

    this.obstacles.push(obs);
  }

  _spawnCoinPattern() {
    const startX = this.viewWidth + 60;
    const pattern = Math.random();
    if (pattern < 0.45) {
      // Ground or low hover row
      const y = this.groundY - 28;
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        this.coins.push({ x: startX + i * 38, y, radius: 13, spin: i * 0.6, collected: false });
      }
    } else if (pattern < 0.8) {
      // Jump arc
      const count = 5;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const arc = Math.sin(t * Math.PI) * 95;
        this.coins.push({
          x: startX + i * 36,
          y: this.groundY - 34 - arc,
          radius: 13,
          spin: i * 0.5,
          collected: false,
        });
      }
    } else {
      // Elevated bonus line
      const y = this.groundY - 115;
      for (let i = 0; i < 4; i++) {
        this.coins.push({ x: startX + i * 38, y, radius: 13, spin: i * 0.7, collected: false });
      }
    }
  }

  _spawnPowerup() {
    const types = ["shield", "magnet", "boost"];
    const type = types[Math.floor(Math.random() * types.length)];
    const y = this.groundY - (Math.random() < 0.5 ? 46 : 112);
    this.pickups.push({
      type,
      x: this.viewWidth + 60,
      y,
      radius: 17,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
    });
  }

  _updateObstacles(dt, deltaPx) {
    for (const obs of this.obstacles) {
      const extra = obs.type === "bird" ? (obs.speedOffset || 0) * dt : 0;
      obs.x -= deltaPx + extra;
      if (obs.type === "bird") {
        obs.wingPhase += dt * 13;
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x + o.width > -80);
  }

  _updateCoins(dt, deltaPx) {
    const pCenterX = this.player.x + this.player.width * 0.5;
    const pCenterY = this.player.y + this.player.height * 0.5;
    const magnetActive = this.powerups.magnet > 0;

    for (const c of this.coins) {
      c.spin += dt * 6;
      if (magnetActive) {
        const dx = pCenterX - c.x;
        const dy = pCenterY - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 280 && dist > 1) {
          const pull = 680 * dt;
          c.x += (dx / dist) * pull;
          c.y += (dy / dist) * pull;
          continue;
        }
      }
      c.x -= deltaPx;
    }
    this.coins = this.coins.filter((c) => !c.collected && c.x > -60);
  }

  _updatePickups(dt, deltaPx) {
    for (const pk of this.pickups) {
      pk.x -= deltaPx;
      pk.bobPhase += dt * 4.5;
    }
    this.pickups = this.pickups.filter((p) => !p.collected && p.x > -60);
  }

  _updateParticles(dt) {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) {
        pt.vy += pt.gravity * dt;
      }
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y += ft.vy * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  _checkCollisions() {
    const p = this.player;
    const pBox = {
      x: p.x + 7,
      y: p.y + 6,
      w: p.width - 14,
      h: p.height - 10,
    };

    // Coins
    for (const c of this.coins) {
      if (c.collected) continue;
      const dx = Math.max(pBox.x - c.x, 0, c.x - (pBox.x + pBox.w));
      const dy = Math.max(pBox.y - c.y, 0, c.y - (pBox.y + pBox.h));
      if (dx * dx + dy * dy <= (c.radius + 4) * (c.radius + 4)) {
        c.collected = true;
        this.coinsCollected += 1;
        this.score += 15;
        this._emitBurst(c.x, c.y, "#fde047", 10);
        this._addFloatingText(c.x, c.y - 12, "+1", "#fde047");
        this.sound.playCoin();
      }
    }

    // Powerups
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      const bobY = pk.y + Math.sin(pk.bobPhase) * 6;
      const dx = Math.max(pBox.x - pk.x, 0, pk.x - (pBox.x + pBox.w));
      const dy = Math.max(pBox.y - bobY, 0, bobY - (pBox.y + pBox.h));
      if (dx * dx + dy * dy <= (pk.radius + 5) * (pk.radius + 5)) {
        pk.collected = true;
        this.powerups[pk.type] = GAME_CONFIG.POWERUP_DURATIONS[pk.type];
        const colorMap = { shield: "#38bdf8", magnet: "#fb7185", boost: "#facc15" };
        const labelMap = { shield: "SHIELD!", magnet: "MAGNET!", boost: "HYPER BOOST!" };
        this._emitBurst(pk.x, bobY, colorMap[pk.type], 16);
        this._addFloatingText(pk.x, bobY - 14, labelMap[pk.type], colorMap[pk.type]);
        this.sound.playPowerup();
      }
    }

    // Obstacles (Speed Boost grants temporary ramming invulnerability!)
    if (p.invulnMs > 0) return;

    for (const obs of this.obstacles) {
      const oBox = {
        x: obs.x + 6,
        y: obs.y + 6,
        w: Math.max(10, obs.width - 12),
        h: Math.max(10, obs.height - 10),
      };

      const overlap =
        pBox.x < oBox.x + oBox.w &&
        pBox.x + pBox.w > oBox.x &&
        pBox.y < oBox.y + oBox.h &&
        pBox.y + pBox.h > oBox.y;

      if (!overlap) continue;

      if (this.powerups.boost > 0) {
        // Smash obstacle cleanly while boosting
        this._emitBurst(obs.x + obs.width / 2, obs.y + obs.height / 2, "#facc15", 16);
        obs.x = -200;
        this.shakeMs = 110;
        continue;
      }

      if (this.powerups.shield > 0) {
        this.powerups.shield = 0;
        p.invulnMs = 1100;
        this.shakeMs = 180;
        this._emitBurst(p.x + p.width / 2, p.y + p.height / 2, "#38bdf8", 22);
        this._addFloatingText(p.x + 15, p.y - 16, "SHIELD SAVED!", "#38bdf8");
        this.sound.playShieldBreak();
        obs.x = -200;
        return;
      }

      // Game Over
      this.state = "gameover";
      this.shakeMs = 300;
      this._emitBurst(p.x + p.width / 2, p.y + p.height / 2, "#f43f5e", 26);
      this.sound.stopMusic();
      this.sound.playGameOver();

      if (typeof this.callbacks.onGameOver === "function") {
        this.callbacks.onGameOver({
          score: this.score,
          distance: this.distance,
          coins_collected: this.coinsCollected,
          duration_ms: Math.round(this.elapsedMs),
          max_speed: Math.round(this.maxSpeedReached),
          environment: this.environment,
        });
      }
      return;
    }
  }

  _emitDust(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 6,
        vx: -60 - Math.random() * 90,
        vy: -20 - Math.random() * 65,
        gravity: 220,
        size: 2.5 + Math.random() * 3.5,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        color: "rgba(226, 232, 240, 0.75)",
        type: "dust",
      });
    }
  }

  _emitBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 90 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        gravity: 420,
        size: 3 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        type: "burst",
      });
    }
  }

  _addFloatingText(x, y, text, color) {
    this.floatingTexts.push({
      x,
      y,
      vy: -54,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }
}

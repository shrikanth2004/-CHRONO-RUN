import { GAME_CONFIG } from "./config.js";

const ENV_THEMES = {
  forest: {
    skyTop: "#0f293a",
    skyMid: "#1b4d4f",
    skyBottom: "#52b788",
    sunColor: "#fef08a",
    farColor: "#143b3e",
    midColor: "#1d5246",
    groundTop: "#34d399",
    groundBody: "#16352d",
    accent: "#6ee7b7",
  },
  desert: {
    skyTop: "#2c1836",
    skyMid: "#9c4221",
    skyBottom: "#f6ad55",
    sunColor: "#fde68a",
    farColor: "#6b2f26",
    midColor: "#9c4e28",
    groundTop: "#fbbf24",
    groundBody: "#643318",
    accent: "#fed7aa",
  },
  night_city: {
    skyTop: "#050816",
    skyMid: "#111b3b",
    skyBottom: "#2b1b54",
    sunColor: "#e2e8f0",
    farColor: "#0c1430",
    midColor: "#151d42",
    groundTop: "#38bdf8",
    groundBody: "#090f24",
    accent: "#c084fc",
  },
};

export class ChronoRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = GAME_CONFIG.WIDTH;
    this.viewHeight = GAME_CONFIG.HEIGHT;
    this.resize();
  }

  resize(engine = null) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    let vw = GAME_CONFIG.WIDTH;
    let vh = GAME_CONFIG.HEIGHT;

    if (rect.width > 0 && rect.height > 0 && rect.width / rect.height < 1.35) {
      // Portrait / tall mobile viewports: zoom in horizontally so runner & obstacles are big and clear
      vw = 560;
      vh = Math.max(440, Math.min(720, Math.round(vw * (rect.height / rect.width))));
    }

    this.viewWidth = vw;
    this.viewHeight = vh;
    this.canvas.width = vw * this.dpr;
    this.canvas.height = vh * this.dpr;

    if (engine) {
      engine.setViewport(vw, vh);
    }
  }

  render(engine, customization) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (engine.shakeMs > 0) {
      const mag = (engine.shakeMs / 300) * 6;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    const theme = ENV_THEMES[engine.environment] || ENV_THEMES.forest;
    this._drawBackground(ctx, engine, theme);
    this._drawGround(ctx, engine, theme);
    this._drawCoins(ctx, engine);
    this._drawPickups(ctx, engine);
    this._drawObstacles(ctx, engine);
    this._drawPlayer(ctx, engine, customization);
    this._drawParticles(ctx, engine);
    this._drawFloatingTexts(ctx, engine);

    ctx.restore();
  }

  _drawBackground(ctx, engine, theme) {
    const W = engine.viewWidth;
    const H = engine.viewHeight;
    const GY = engine.groundY;
    const grad = ctx.createLinearGradient(0, 0, 0, GY);
    grad.addColorStop(0, theme.skyTop);
    grad.addColorStop(0.55, theme.skyMid);
    grad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Sun / Moon glow
    const sunX = W * 0.78;
    const sunY = Math.max(76, GY * (engine.environment === "night_city" ? 0.22 : 0.28));
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 96);
    glow.addColorStop(0, theme.sunColor);
    glow.addColorStop(0.4, "rgba(255,255,255,0.22)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
    ctx.fill();

    const scroll = engine.distancePx;

    if (engine.environment === "night_city") {
      // Twinkling stars
      ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
      for (let i = 0; i < 32; i++) {
        const sx = ((i * 173 + scroll * 0.03) % W + W) % W;
        const sy = 22 + ((i * 97) % Math.max(120, Math.floor(GY * 0.55)));
        const r = i % 4 === 0 ? 1.8 : 1.1;
        ctx.fillRect(W - sx, sy, r, r);
      }
      this._drawCityParallax(ctx, engine, scroll, theme);
    } else if (engine.environment === "desert") {
      this._drawClouds(ctx, engine, scroll * 0.08, "rgba(255, 237, 213, 0.25)");
      this._drawDesertParallax(ctx, engine, scroll, theme);
    } else {
      this._drawClouds(ctx, engine, scroll * 0.09, "rgba(236, 253, 245, 0.22)");
      this._drawForestParallax(ctx, engine, scroll, theme);
    }
  }

  _drawClouds(ctx, engine, offset, color) {
    ctx.fillStyle = color;
    const W = engine.viewWidth;
    for (let i = 0; i < 5; i++) {
      const cx = W - (((offset + i * 240) % (W + 180)) - 90);
      const cy = 54 + (i % 3) * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy - 8, 28, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 22, cy - 5, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawForestParallax(ctx, engine, scroll, theme) {
    const W = engine.viewWidth;
    const GY = engine.groundY;

    // Far mountains
    ctx.fillStyle = theme.farColor;
    const farShift = (scroll * 0.14) % 240;
    ctx.beginPath();
    ctx.moveTo(0, GY);
    for (let x = -240; x <= W + 240; x += 120) {
      const px = x - farShift;
      const peak = (Math.abs(Math.floor((x + farShift) / 120)) % 2 === 0 ? 135 : 95);
      ctx.lineTo(px + 60, GY - peak);
      ctx.lineTo(px + 120, GY - 32);
    }
    ctx.lineTo(W, GY);
    ctx.closePath();
    ctx.fill();

    // Mid-ground pine trees
    ctx.fillStyle = theme.midColor;
    const midShift = (scroll * 0.34) % 90;
    for (let x = -90; x <= W + 90; x += 45) {
      const tx = x - midShift;
      const h = 58 + (Math.abs(Math.round(x)) % 3) * 16;
      ctx.beginPath();
      ctx.moveTo(tx, GY);
      ctx.lineTo(tx + 18, GY - h);
      ctx.lineTo(tx + 36, GY);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawDesertParallax(ctx, engine, scroll, theme) {
    const W = engine.viewWidth;
    const GY = engine.groundY;

    // Far pyramids / mesas
    ctx.fillStyle = theme.farColor;
    const farShift = (scroll * 0.14) % 320;
    for (let x = -320; x <= W + 320; x += 160) {
      const px = x - farShift;
      ctx.beginPath();
      ctx.moveTo(px, GY);
      ctx.lineTo(px + 65, GY - 115);
      ctx.lineTo(px + 130, GY);
      ctx.closePath();
      ctx.fill();
    }

    // Rolling dunes
    ctx.fillStyle = theme.midColor;
    const midShift = (scroll * 0.32) % 240;
    ctx.beginPath();
    ctx.moveTo(0, GY);
    for (let x = -240; x <= W + 240; x += 120) {
      const dx = x - midShift;
      ctx.quadraticCurveTo(dx + 60, GY - 66, dx + 120, GY - 10);
    }
    ctx.lineTo(W, GY);
    ctx.closePath();
    ctx.fill();
  }

  _drawCityParallax(ctx, engine, scroll, theme) {
    const W = engine.viewWidth;
    const GY = engine.groundY;

    // Far skyscrapers
    ctx.fillStyle = theme.farColor;
    const farShift = (scroll * 0.15) % 180;
    for (let i = -2; i < 14; i++) {
      const bx = i * 90 - farShift;
      const bh = 110 + ((i * 37) % 85);
      ctx.fillRect(bx, GY - bh, 74, bh);
    }

    // Mid-ground neon towers
    const midShift = (scroll * 0.36) % 160;
    for (let i = -2; i < 14; i++) {
      const bx = i * 80 - midShift;
      const bh = 68 + ((i * 53) % 78);
      ctx.fillStyle = theme.midColor;
      ctx.fillRect(bx, GY - bh, 62, bh);

      // Lit neon windows
      ctx.fillStyle = i % 2 === 0 ? "rgba(56, 189, 248, 0.55)" : "rgba(232, 121, 249, 0.5)";
      for (let wy = GY - bh + 12; wy < GY - 16; wy += 16) {
        ctx.fillRect(bx + 10, wy, 10, 6);
        ctx.fillRect(bx + 36, wy, 10, 6);
      }
    }
  }

  _drawGround(ctx, engine, theme) {
    const W = engine.viewWidth;
    const H = engine.viewHeight;
    const GY = engine.groundY;

    ctx.fillStyle = theme.groundBody;
    ctx.fillRect(0, GY, W, H - GY);

    // Top glowing strip
    ctx.fillStyle = theme.groundTop;
    ctx.fillRect(0, GY, W, 5);

    // Moving surface markers
    const stripeShift = engine.distancePx % 64;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    for (let x = -64; x < W + 64; x += 64) {
      ctx.fillRect(x - stripeShift, GY + 18, 28, 4);
      ctx.fillRect(x - stripeShift + 36, GY + 38, 16, 3);
    }
  }

  _drawObstacles(ctx, engine) {
    for (const obs of engine.obstacles) {
      if (obs.type === "rock") {
        ctx.save();
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.moveTo(obs.x, obs.y + obs.height);
        ctx.lineTo(obs.x + obs.width * 0.2, obs.y + obs.height * 0.28);
        ctx.lineTo(obs.x + obs.width * 0.55, obs.y);
        ctx.lineTo(obs.x + obs.width * 0.88, obs.y + obs.height * 0.35);
        ctx.lineTo(obs.x + obs.width, obs.y + obs.height);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width * 0.55, obs.y);
        ctx.lineTo(obs.x + obs.width * 0.35, obs.y + obs.height * 0.5);
        ctx.lineTo(obs.x + obs.width * 0.58, obs.y + obs.height * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (obs.type === "box") {
        ctx.save();
        ctx.fillStyle = "#b45309";
        this._roundRect(ctx, obs.x, obs.y, obs.width, obs.height, 6);
        ctx.fill();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(obs.x + 5, obs.y + 5, obs.width - 10, obs.height - 10);
        ctx.beginPath();
        ctx.moveTo(obs.x + 6, obs.y + 6);
        ctx.lineTo(obs.x + obs.width - 6, obs.y + obs.height - 6);
        ctx.stroke();
        ctx.restore();
      } else if (obs.type === "spikes") {
        const count = obs.count || 2;
        const spikeW = obs.width / count;
        ctx.save();
        for (let i = 0; i < count; i++) {
          const sx = obs.x + i * spikeW;
          ctx.fillStyle = "#e11d48";
          ctx.beginPath();
          ctx.moveTo(sx, obs.y + obs.height);
          ctx.lineTo(sx + spikeW * 0.5, obs.y);
          ctx.lineTo(sx + spikeW, obs.y + obs.height);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#fda4af";
          ctx.beginPath();
          ctx.moveTo(sx + spikeW * 0.5, obs.y);
          ctx.lineTo(sx + spikeW * 0.5, obs.y + obs.height);
          ctx.lineTo(sx + spikeW * 0.25, obs.y + obs.height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (obs.type === "bird") {
        ctx.save();
        const cx = obs.x + obs.width / 2;
        const cy = obs.y + obs.height / 2;
        const flap = Math.sin(obs.wingPhase) * 12;

        // Body
        ctx.fillStyle = "#c084fc";
        ctx.beginPath();
        ctx.ellipse(cx, cy, 20, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Wing
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy);
        ctx.lineTo(cx + 8, cy - 14 + flap);
        ctx.lineTo(cx + 14, cy);
        ctx.closePath();
        ctx.fill();

        // Beak + Eye
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy - 2);
        ctx.lineTo(cx - 28, cy + 2);
        ctx.lineTo(cx - 18, cy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(cx - 11, cy - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  _drawCoins(ctx, engine) {
    for (const c of engine.coins) {
      const rx = Math.max(3.5, Math.abs(Math.cos(c.spin)) * c.radius);
      ctx.save();
      ctx.fillStyle = "rgba(250, 204, 21, 0.25)";
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius + 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, rx, c.radius, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (rx > 6) {
        ctx.fillStyle = "#ca8a04";
        ctx.fillRect(c.x - 1.5, c.y - 6, 3, 12);
      }
      ctx.restore();
    }
  }

  _drawPickups(ctx, engine) {
    const colorMap = { shield: "#38bdf8", magnet: "#fb7185", boost: "#facc15" };
    const glyphMap = { shield: "S", magnet: "M", boost: "⚡" };

    for (const pk of engine.pickups) {
      const y = pk.y + Math.sin(pk.bobPhase) * 6;
      const color = colorMap[pk.type];
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.arc(pk.x, y, pk.radius + 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(pk.x, y, pk.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(glyphMap[pk.type], pk.x, y + 1);
      ctx.restore();
    }
  }

  _drawPlayer(ctx, engine, customization) {
    const p = engine.player;
    const charMeta = customization.character || {};
    const palMeta = customization.palette || {};

    const bodyColor = palMeta.primary || charMeta.base_color || "#22d3ee";
    const darkColor = charMeta.secondary_color || "#0f172a";
    const visorColor = charMeta.visor_color || "#fde047";
    const trailColor = palMeta.trail || bodyColor;

    // Trail
    for (const pt of p.trail) {
      ctx.save();
      ctx.globalAlpha = pt.alpha * 0.35;
      ctx.fillStyle = trailColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, p.sliding ? 8 : 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Invulnerability blink
    if (p.invulnMs > 0 && Math.floor(p.invulnMs / 70) % 2 === 0) {
      return;
    }

    ctx.save();
    const cx = p.x + p.width / 2;
    const bottomY = p.y + p.height;
    ctx.translate(cx, bottomY);
    ctx.scale(p.squashX, p.squashY);

    // Active Shield Aura
    if (engine.powerups.shield > 0) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 3;
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.beginPath();
      ctx.arc(0, -p.height / 2, Math.max(p.width, p.height) * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Active Magnet Ring
    if (engine.powerups.magnet > 0) {
      ctx.strokeStyle = "rgba(251, 113, 133, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, -p.height / 2, 42 + Math.sin(engine.worldTime * 8) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const w = p.width;
    const h = p.height;
    const legSwing = p.grounded && !p.sliding ? Math.sin(p.runCycle) * 7 : 0;

    // Legs
    ctx.fillStyle = darkColor;
    if (!p.sliding) {
      this._roundRect(ctx, -11 + legSwing, -14, 9, 14, 4);
      ctx.fill();
      this._roundRect(ctx, 3 - legSwing, -14, 9, 14, 4);
      ctx.fill();
    }

    // Character-specific tail / scarf / jetpack
    if (charMeta.id === "kage_fox") {
      // Flowing scarf
      ctx.fillStyle = visorColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.25, -h * 0.68);
      ctx.quadraticCurveTo(-w * 0.68, -h * 0.82 + Math.sin(engine.worldTime * 16) * 5, -w * 0.85, -h * 0.56);
      ctx.lineTo(-w * 0.25, -h * 0.56);
      ctx.closePath();
      ctx.fill();
    } else if (charMeta.id === "astro_rex") {
      // Thruster pack
      ctx.fillStyle = "#94a3b8";
      this._roundRect(ctx, -w * 0.54, -h * 0.72, 11, h * 0.42, 4);
      ctx.fill();
      if (!p.grounded || engine.powerups.boost > 0) {
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.moveTo(-w * 0.52, -h * 0.3);
        ctx.lineTo(-w * 0.46, -h * 0.08 + Math.random() * 6);
        ctx.lineTo(-w * 0.38, -h * 0.3);
        ctx.closePath();
        ctx.fill();
      }
    } else if (charMeta.id === "mecha_falcon") {
      // Aero wing fin
      ctx.fillStyle = visorColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, -h * 0.62);
      ctx.lineTo(-w * 0.72, -h * 0.88);
      ctx.lineTo(-w * 0.32, -h * 0.36);
      ctx.closePath();
      ctx.fill();
    } else {
      // Volt Dino tail
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-w * 0.35, -h * 0.32);
      ctx.lineTo(-w * 0.7, -h * 0.52);
      ctx.lineTo(-w * 0.3, -h * 0.58);
      ctx.closePath();
      ctx.fill();
    }

    // Main Torso + Head
    ctx.fillStyle = bodyColor;
    this._roundRect(ctx, -w * 0.4, -h + 4, w * 0.82, h - 14, 12);
    ctx.fill();

    // Accent belly / stripe
    ctx.fillStyle = darkColor;
    this._roundRect(ctx, -w * 0.14, -h * 0.55, w * 0.42, h * 0.3, 6);
    ctx.fill();

    // Character ears / crest
    if (charMeta.id === "kage_fox") {
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-8, -h + 6);
      ctx.lineTo(-2, -h - 9);
      ctx.lineTo(5, -h + 6);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -h + 6);
      ctx.lineTo(12, -h - 9);
      ctx.lineTo(17, -h + 6);
      ctx.fill();
    }

    // Glowing Visor / Eyes
    ctx.fillStyle = visorColor;
    this._roundRect(ctx, 2, -h + 10, w * 0.38, p.sliding ? 9 : 12, 5);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(w * 0.24, -h + 12, 4, 4);

    ctx.restore();
  }

  _drawParticles(ctx, engine) {
    for (const pt of engine.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.type === "streak") {
        ctx.fillRect(pt.x, pt.y, 18, 3);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx, engine) {
    for (const ft of engine.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#090d16";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

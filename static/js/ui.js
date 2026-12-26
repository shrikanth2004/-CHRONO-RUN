import { POWERUP_META } from "./config.js";

export class GameUI {
  constructor(handlers) {
    this.handlers = handlers;
    this.activeQuestTab = "daily";
    this.activeLeaderboardPeriod = "global";

    this.el = {
      hdrCoins: document.getElementById("hdrCoins"),
      hdrStreak: document.getElementById("hdrStreak"),
      hdrUsername: document.getElementById("hdrUsername"),
      hudScore: document.getElementById("hudScore"),
      hudDistance: document.getElementById("hudDistance"),
      hudBest: document.getElementById("hudBest"),
      hudRunCoins: document.getElementById("hudRunCoins"),
      powerupBar: document.getElementById("powerupBar"),

      startOverlay: document.getElementById("startOverlay"),
      pauseOverlay: document.getElementById("pauseOverlay"),
      gameOverOverlay: document.getElementById("gameOverOverlay"),
      hudStatsGroup: document.getElementById("hudStatsGroup"),
      btnPause: document.getElementById("btnPause"),
      startRunnerLabel: document.getElementById("startRunnerLabel"),

      newBestBanner: document.getElementById("newBestBanner"),
      goScore: document.getElementById("goScore"),
      goDistance: document.getElementById("goDistance"),
      goCoins: document.getElementById("goCoins"),
      goBest: document.getElementById("goBest"),
      goRewardsFeed: document.getElementById("goRewardsFeed"),

      modalBackdrop: document.getElementById("modalBackdrop"),
      modalShop: document.getElementById("modalShop"),
      modalChallenges: document.getElementById("modalChallenges"),
      modalLeaderboard: document.getElementById("modalLeaderboard"),
      modalAccount: document.getElementById("modalAccount"),

      characterGrid: document.getElementById("characterGrid"),
      paletteRow: document.getElementById("paletteRow"),
      envModalGrid: document.getElementById("envModalGrid"),
      questListContainer: document.getElementById("questListContainer"),
      modalStreakCount: document.getElementById("modalStreakCount"),
      leaderboardBody: document.getElementById("leaderboardBody"),
      myRankBanner: document.getElementById("myRankBanner"),
      profileSummary: document.getElementById("profileSummary"),
      accountModalTitle: document.getElementById("accountModalTitle"),
      guestAuthForms: document.getElementById("guestAuthForms"),
      loggedInActions: document.getElementById("loggedInActions"),
      authRegisterForm: document.getElementById("authRegisterForm"),
      authLoginForm: document.getElementById("authLoginForm"),
      btnContinueAsGuest: document.getElementById("btnContinueAsGuest"),
      toastContainer: document.getElementById("toastContainer"),

      btnToggleMusic: document.getElementById("btnToggleMusic"),
      btnToggleSfx: document.getElementById("btnToggleSfx"),
    };

    this._bindEvents();
  }

  _bindEvents() {
    document.getElementById("btnStartGame").addEventListener("click", () => this.handlers.onStart());
    document.getElementById("btnPlayAgain").addEventListener("click", () => this.handlers.onStart());
    document.getElementById("btnResumeGame").addEventListener("click", () => this.handlers.onResume());
    document.getElementById("btnRestartFromPause").addEventListener("click", () => this.handlers.onStart());
    document.getElementById("btnQuitToTitle").addEventListener("click", () => this.handlers.onQuitToTitle());
    document.getElementById("btnBackToHome").addEventListener("click", () => this.handlers.onQuitToTitle());
    document.getElementById("btnPause").addEventListener("click", () => this.handlers.onTogglePause());

    this.el.btnToggleMusic.addEventListener("click", () => this.handlers.onToggleMusic());
    this.el.btnToggleSfx.addEventListener("click", () => this.handlers.onToggleSfx());

    document.getElementById("btnOpenShop").addEventListener("click", () => this.openModal("shop"));
    document.getElementById("btnGoShop").addEventListener("click", () => this.openModal("shop"));
    document.getElementById("btnOpenChallenges").addEventListener("click", () => this.openModal("challenges"));
    document.getElementById("btnGoQuests").addEventListener("click", () => this.openModal("challenges"));
    document.getElementById("btnOpenLeaderboard").addEventListener("click", () => this.openModal("leaderboard"));
    document.getElementById("btnGoLeaderboard").addEventListener("click", () => this.openModal("leaderboard"));
    document.getElementById("btnOpenAccount").addEventListener("click", () => this.openModal("account"));

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => this.closeModals());
    });
    this.el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === this.el.modalBackdrop) this.closeModals();
    });

    document.querySelectorAll("#envQuickSelect .env-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        this.handlers.onSelectEnvironment(chip.dataset.env);
      });
    });

    document.querySelectorAll("[data-quest-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeQuestTab = btn.dataset.questTab;
        document.querySelectorAll("[data-quest-tab]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        this.handlers.onRefreshQuests();
      });
    });

    document.querySelectorAll("[data-lb-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeLeaderboardPeriod = btn.dataset.lbPeriod;
        document.querySelectorAll("[data-lb-period]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        this.handlers.onLoadLeaderboard(this.activeLeaderboardPeriod);
      });
    });

    document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-auth-tab]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        const mode = btn.dataset.authTab;
        this.el.authRegisterForm.classList.toggle("hidden", mode !== "register");
        this.el.authLoginForm.classList.toggle("hidden", mode !== "login");
      });
    });

    this.el.authRegisterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      this.handlers.onRegister(fd.get("username"), fd.get("password"));
    });

    this.el.authLoginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      this.handlers.onLogin(fd.get("username"), fd.get("password"));
    });

    document.getElementById("btnLogout").addEventListener("click", () => this.handlers.onLogout());
    this.el.btnContinueAsGuest.addEventListener("click", () => this.closeModals());
  }

  isModalOpen() {
    return !this.el.modalBackdrop.classList.contains("hidden");
  }

  openModal(name) {
    this.el.modalBackdrop.classList.remove("hidden");
    [this.el.modalShop, this.el.modalChallenges, this.el.modalLeaderboard, this.el.modalAccount].forEach(
      (p) => p.classList.add("hidden")
    );

    if (name === "shop") {
      this.el.modalShop.classList.remove("hidden");
      this.handlers.onRefreshShop();
    } else if (name === "challenges") {
      this.el.modalChallenges.classList.remove("hidden");
      this.handlers.onRefreshQuests();
    } else if (name === "leaderboard") {
      this.el.modalLeaderboard.classList.remove("hidden");
      this.handlers.onLoadLeaderboard(this.activeLeaderboardPeriod);
    } else if (name === "account") {
      this.el.modalAccount.classList.remove("hidden");
      this.handlers.onRefreshProfile();
    }
  }

  closeModals() {
    this.el.modalBackdrop.classList.add("hidden");
  }

  updateHeader(user, catalog) {
    if (!user) return;
    this.el.hdrCoins.textContent = user.total_coins.toLocaleString();
    this.el.hdrStreak.textContent = `${user.login_streak}d`;
    this.el.hdrUsername.textContent = user.is_guest ? `${user.username} (Guest)` : user.username;
    this.el.hudBest.textContent = user.high_score.toLocaleString();

    document.querySelectorAll("#envQuickSelect .env-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.env === user.selected_environment);
    });

    if (catalog) {
      const charObj = catalog.characters.find((c) => c.id === user.selected_character);
      const palObj = catalog.palettes.find((p) => p.id === user.selected_palette);
      this.el.startRunnerLabel.textContent = `Runner: ${charObj ? charObj.name : user.selected_character} • ${
        palObj ? palObj.name : "Original"
      }`;
    }
  }

  updateHUD(engine, bestScore) {
    this.el.hudScore.textContent = engine.score.toLocaleString();
    this.el.hudDistance.textContent = `${engine.distance}m`;
    this.el.hudRunCoins.textContent = `+${engine.coinsCollected}`;
    this.el.hudBest.textContent = Math.max(bestScore, engine.score).toLocaleString();

    const badges = [];
    for (const key of ["shield", "magnet", "boost"]) {
      const ms = engine.powerups[key];
      if (ms > 0) {
        const meta = POWERUP_META[key];
        badges.push(
          `<span class="powerup-badge" style="border-color:${meta.color};color:${meta.color}">${meta.icon} ${(
            ms / 1000
          ).toFixed(1)}s</span>`
        );
      }
    }
    this.el.powerupBar.innerHTML = badges.join("");
  }

  setScreenState(state) {
    this.el.startOverlay.classList.toggle("hidden", state !== "idle");
    this.el.pauseOverlay.classList.toggle("hidden", state !== "paused");
    this.el.gameOverOverlay.classList.toggle("hidden", state !== "gameover");
    // Keep start screen clean by showing run HUD & pause button only during/after a run
    const showHud = state === "running" || state === "paused";
    this.el.hudStatsGroup.classList.toggle("hidden", !showHud);
    this.el.btnPause.classList.toggle("hidden", state !== "running");
  }

  showGameOver({ score, distance, coins_collected, high_score, progression }) {
    this.el.goScore.textContent = score.toLocaleString();
    this.el.goDistance.textContent = `${distance}m`;
    this.el.goCoins.textContent = `+${coins_collected}`;
    this.el.goBest.textContent = high_score.toLocaleString();

    const isNewBest = Boolean(progression && progression.is_new_best);
    this.el.newBestBanner.classList.toggle("hidden", !isNewBest);

    const rewardLines = [];
    if (progression) {
      for (const ch of progression.completed_daily_challenges || []) {
        rewardLines.push(`🎯 Daily Quest Complete: ${ch.title} (+${ch.reward_coins} coins)`);
      }
      for (const ach of progression.newly_unlocked_achievements || []) {
        rewardLines.push(`🏅 Achievement Unlocked: ${ach.name} (+${ach.reward_coins} coins)`);
      }
    }

    if (rewardLines.length > 0) {
      this.el.goRewardsFeed.innerHTML = rewardLines.map((l) => `<div>${l}</div>`).join("");
      this.el.goRewardsFeed.classList.remove("hidden");
    } else {
      this.el.goRewardsFeed.classList.add("hidden");
    }
    this.setScreenState("gameover");
  }

  renderShop(user, catalog) {
    if (!user || !catalog) return;
    const ownedChars = new Set(user.unlocked_characters);
    const ownedPals = new Set(user.unlocked_palettes);

    this.el.characterGrid.innerHTML = catalog.characters
      .map((c) => {
        const owned = ownedChars.has(c.id);
        const equipped = user.selected_character === c.id;
        let btnHtml;
        if (equipped) {
          btnHtml = `<button class="secondary-btn" disabled>Equipped ✓</button>`;
        } else if (owned) {
          btnHtml = `<button class="primary-btn" data-equip-char="${c.id}" type="button">Select</button>`;
        } else {
          btnHtml = `<button class="primary-btn" data-unlock-char="${c.id}" type="button">Unlock 🪙 ${c.price}</button>`;
        }

        return `
          <div class="item-card ${equipped ? "selected" : ""}">
            <div class="swatch" style="background:linear-gradient(135deg,${c.base_color},${c.visor_color})"></div>
            <div class="item-title">${c.name}</div>
            <div class="item-desc">${c.description}</div>
            ${btnHtml}
          </div>
        `;
      })
      .join("");

    this.el.characterGrid.querySelectorAll("[data-equip-char]").forEach((btn) => {
      btn.addEventListener("click", () => this.handlers.onEquipCharacter(btn.dataset.equipChar));
    });
    this.el.characterGrid.querySelectorAll("[data-unlock-char]").forEach((btn) => {
      btn.addEventListener("click", () => this.handlers.onUnlockCharacter(btn.dataset.unlockChar));
    });

    this.el.paletteRow.innerHTML = catalog.palettes
      .map((p) => {
        const owned = ownedPals.has(p.id);
        const selected = user.selected_palette === p.id;
        const dotColor = p.primary || p.trail;
        const label = selected ? `${p.name} ✓` : owned ? p.name : `${p.name} (🪙 ${p.price})`;
        return `
          <button class="palette-btn ${selected ? "selected" : ""}" data-palette-id="${p.id}" data-owned="${owned}" type="button">
            <span class="color-dot" style="background:${dotColor}"></span>
            <span>${label}</span>
          </button>
        `;
      })
      .join("");

    this.el.paletteRow.querySelectorAll("[data-palette-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.paletteId;
        if (btn.dataset.owned === "true") {
          this.handlers.onEquipPalette(id);
        } else {
          this.handlers.onUnlockPalette(id);
        }
      });
    });

    this.el.envModalGrid.innerHTML = catalog.environments
      .map((env) => {
        const selected = user.selected_environment === env.id;
        return `
          <button class="env-card-btn ${selected ? "selected" : ""}" data-modal-env="${env.id}" type="button">
            <span class="color-dot" style="background:${env.accent}"></span>
            <span>${env.name}${selected ? " ✓" : ""}</span>
          </button>
        `;
      })
      .join("");

    this.el.envModalGrid.querySelectorAll("[data-modal-env]").forEach((btn) => {
      btn.addEventListener("click", () => this.handlers.onSelectEnvironment(btn.dataset.modalEnv));
    });
  }

  renderQuests(user, dailyChallenges, achievements) {
    if (user) {
      this.el.modalStreakCount.textContent = user.login_streak;
    }

    const items = this.activeQuestTab === "daily" ? dailyChallenges : achievements;
    this.el.questListContainer.innerHTML = (items || [])
      .map((item) => {
        const isDone = Boolean(item.completed || item.unlocked);
        const pct = Math.min(100, Math.round(((item.progress || 0) / item.target) * 100));
        return `
          <div class="quest-row ${isDone ? "done" : ""}">
            <div class="quest-top">
              <strong>${item.title || item.name} ${isDone ? "✅" : ""}</strong>
              <span class="gold">+${item.reward_coins} 🪙</span>
            </div>
            <div class="item-desc">${item.description}</div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="item-desc">${item.progress || 0} / ${item.target}</div>
          </div>
        `;
      })
      .join("");
  }

  renderLeaderboard(data) {
    const entries = data.entries || [];
    if (data.my_rank) {
      this.el.myRankBanner.textContent = `Your Rank: #${data.my_rank.rank} • Score: ${data.my_rank.score.toLocaleString()} (${data.my_rank.distance}m)`;
      this.el.myRankBanner.classList.remove("hidden");
    } else {
      this.el.myRankBanner.classList.add("hidden");
    }

    if (entries.length === 0) {
      this.el.leaderboardBody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#94a3b8;">No runs recorded for this period yet. Be the first!</td></tr>`;
      return;
    }

    this.el.leaderboardBody.innerHTML = entries
      .map((row) => {
        const guestBadge = row.is_guest ? `<span class="guest-tag">Guest</span>` : "";
        const rankLabel =
          row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : row.rank === 3 ? "🥉" : `#${row.rank}`;
        return `
          <tr class="${row.is_self ? "self-row" : ""}">
            <td>${rankLabel}</td>
            <td><strong>${this._escapeHtml(row.username)}</strong>${guestBadge}</td>
            <td class="mono">${row.distance}m</td>
            <td><strong class="mono accent">${row.score.toLocaleString()}</strong></td>
          </tr>
        `;
      })
      .join("");
  }

  renderAccount(user) {
    if (!user) return;
    this.el.accountModalTitle.textContent = user.is_guest
      ? "👤 Sign In or Sign Up"
      : "👤 Player Profile";
    this.el.profileSummary.innerHTML = `
      <div><strong>${this._escapeHtml(user.username)}</strong> ${
      user.is_guest ? '<span class="guest-tag">Logged Out (Guest)</span>' : '<span class="guest-tag" style="color:#34d399">Signed In</span>'
    }</div>
      <div style="margin-top:6px;color:#94a3b8;">
        High Score: <strong class="accent">${user.high_score.toLocaleString()}</strong> •
        Best Distance: <strong>${user.best_distance}m</strong> •
        Games: <strong>${user.total_games}</strong> •
        Coins: <strong class="gold">${user.total_coins.toLocaleString()}</strong>
      </div>
    `;
    this.el.guestAuthForms.classList.toggle("hidden", !user.is_guest);
    this.el.loggedInActions.classList.toggle("hidden", user.is_guest);
  }

  resetAuthForms() {
    this.el.authLoginForm.reset();
    this.el.authRegisterForm.reset();
  }

  updateAudioButtons(sound) {
    this.el.btnToggleMusic.classList.toggle("muted", sound.musicMuted);
    this.el.btnToggleMusic.textContent = sound.musicMuted ? "🎵✕" : "🎵";
    this.el.btnToggleSfx.classList.toggle("muted", sound.sfxMuted);
    this.el.btnToggleSfx.textContent = sound.sfxMuted ? "🔇" : "🔊";
  }

  toast(message, isError = false) {
    const node = document.createElement("div");
    node.className = `toast ${isError ? "error" : ""}`;
    node.textContent = message;
    this.el.toastContainer.appendChild(node);
    window.setTimeout(() => node.remove(), 3400);
  }

  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}

import { Api } from "./api.js";
import { SoundManager } from "./audio.js";
import { ChronoEngine } from "./engine.js";
import { ChronoRenderer } from "./renderer.js";
import { GameUI } from "./ui.js";

const state = {
  user: null,
  catalog: null,
  dailyChallenges: [],
  achievements: [],
  activeRunToken: null,
};

const sound = new SoundManager();
const canvas = document.getElementById("gameCanvas");
const renderer = new ChronoRenderer(canvas);

const engine = new ChronoEngine(sound, {
  onGameOver: handleGameOver,
});

const ui = new GameUI({
  onStart: startNewRun,
  onResume: () => {
    engine.resume();
    ui.setScreenState("running");
  },
  onQuitToTitle: () => {
    engine.reset(state.user ? state.user.selected_environment : "forest");
    ui.setScreenState("idle");
  },
  onTogglePause: togglePause,
  onToggleMusic: () => {
    sound.setMusicMuted(!sound.musicMuted);
    if (!sound.musicMuted && engine.state === "running") {
      sound.startMusic();
    }
    ui.updateAudioButtons(sound);
  },
  onToggleSfx: () => {
    sound.setSfxMuted(!sound.sfxMuted);
    ui.updateAudioButtons(sound);
  },
  onSelectEnvironment: async (envId) => {
    engine.environment = envId;
    if (!state.user) return;
    try {
      const res = await Api.customize({ environment: envId });
      state.user = res.user;
      ui.updateHeader(state.user, state.catalog);
      ui.renderShop(state.user, state.catalog);
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onRefreshShop: () => ui.renderShop(state.user, state.catalog),
  onEquipCharacter: async (characterId) => {
    try {
      const res = await Api.customize({ character_id: characterId });
      state.user = res.user;
      ui.updateHeader(state.user, state.catalog);
      ui.renderShop(state.user, state.catalog);
      sound.playUnlock();
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onUnlockCharacter: async (characterId) => {
    try {
      const res = await Api.unlockCharacter(characterId);
      state.user = res.user;
      if (res.achievements) state.achievements = res.achievements;
      ui.updateHeader(state.user, state.catalog);
      ui.renderShop(state.user, state.catalog);
      sound.playUnlock();
      ui.toast("New runner unlocked!");
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onEquipPalette: async (paletteId) => {
    try {
      const res = await Api.customize({ palette_id: paletteId });
      state.user = res.user;
      ui.updateHeader(state.user, state.catalog);
      ui.renderShop(state.user, state.catalog);
      sound.playUnlock();
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onUnlockPalette: async (paletteId) => {
    try {
      const res = await Api.unlockPalette(paletteId);
      state.user = res.user;
      ui.updateHeader(state.user, state.catalog);
      ui.renderShop(state.user, state.catalog);
      sound.playUnlock();
      ui.toast("Trail palette unlocked!");
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onRefreshQuests: () => ui.renderQuests(state.user, state.dailyChallenges, state.achievements),
  onLoadLeaderboard: async (period) => {
    try {
      const data = await Api.getLeaderboard(period);
      ui.renderLeaderboard(data);
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onRefreshProfile: () => ui.renderAccount(state.user),
  onRegister: async (username, password) => {
    try {
      const data = await Api.register(username, password, true);
      applyBootstrap(data);
      ui.renderAccount(state.user);
      ui.toast(`Welcome, ${state.user.username}! Progress synced.`);
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onLogin: async (username, password) => {
    try {
      const data = await Api.login(username, password);
      applyBootstrap(data);
      ui.renderAccount(state.user);
      ui.toast(`Signed in as ${state.user.username}`);
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
  onLogout: async () => {
    try {
      const data = await Api.logout();
      applyBootstrap(data);
      ui.renderAccount(state.user);
      ui.toast("Signed out. Playing as guest.");
    } catch (err) {
      ui.toast(err.message, true);
    }
  },
});

function applyBootstrap(data) {
  state.user = data.user;
  state.catalog = data.catalog;
  state.dailyChallenges = data.daily_challenges || [];
  state.achievements = data.achievements || [];
  if (engine.state === "idle") {
    engine.environment = state.user.selected_environment;
  }
  ui.updateHeader(state.user, state.catalog);
}

async function startNewRun() {
  ui.closeModals();
  const env = state.user ? state.user.selected_environment : engine.environment;
  engine.start(env);
  ui.setScreenState("running");

  try {
    state.activeRunToken = await Api.startRun();
  } catch (err) {
    state.activeRunToken = null;
    ui.toast("Offline mode: run token unavailable.", true);
  }
}

function togglePause() {
  if (engine.state === "running") {
    engine.pause();
    ui.setScreenState("paused");
  } else if (engine.state === "paused") {
    engine.resume();
    ui.setScreenState("running");
  }
}

async function handleGameOver(runMetrics) {
  const token = state.activeRunToken;
  state.activeRunToken = null;

  let progression = null;
  if (token) {
    try {
      const res = await Api.finishRun({
        ...runMetrics,
        ...token,
        character_id: state.user ? state.user.selected_character : "volt_runner",
      });
      state.user = res.user;
      state.dailyChallenges = res.daily_challenges;
      state.achievements = res.achievements;
      progression = res.progression;
      ui.updateHeader(state.user, state.catalog);
    } catch (err) {
      ui.toast(`Could not save run: ${err.message}`, true);
    }
  }

  ui.showGameOver({
    ...runMetrics,
    high_score: state.user ? state.user.high_score : runMetrics.score,
    progression,
  });
}

function getActiveCustomization() {
  if (!state.user || !state.catalog) {
    return { character: null, palette: null };
  }
  const character = state.catalog.characters.find((c) => c.id === state.user.selected_character);
  const palette = state.catalog.palettes.find((p) => p.id === state.user.selected_palette);
  return { character, palette };
}

// Desktop Keyboard Controls
window.addEventListener("keydown", (e) => {
  if (ui.isModalOpen()) {
    if (e.key === "Escape") ui.closeModals();
    return;
  }

  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;

  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    if (engine.state === "idle") {
      startNewRun();
    } else if (engine.state === "running") {
      engine.jump();
    }
  } else if (e.code === "ArrowDown") {
    e.preventDefault();
    if (engine.state === "running") {
      engine.slide();
    }
  } else if (e.key === "p" || e.key === "P") {
    e.preventDefault();
    togglePause();
  } else if (e.code === "Enter") {
    if (engine.state === "gameover" || engine.state === "idle") {
      e.preventDefault();
      startNewRun();
    }
  }
});

// Mobile Touch Controls (Tap = Jump, Swipe Down = Slide) + Scroll Prevention
let touchStartY = null;
let touchHandledSwipe = false;

canvas.addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    if (e.touches.length === 0) return;
    touchStartY = e.touches[0].clientY;
    touchHandledSwipe = false;
  },
  { passive: false }
);

canvas.addEventListener(
  "touchmove",
  (e) => {
    e.preventDefault();
    if (touchStartY === null || touchHandledSwipe || e.touches.length === 0) return;
    const deltaY = e.touches[0].clientY - touchStartY;
    if (deltaY > 26) {
      touchHandledSwipe = true;
      if (engine.state === "running") {
        engine.slide();
      }
    }
  },
  { passive: false }
);

canvas.addEventListener(
  "touchend",
  (e) => {
    e.preventDefault();
    if (!touchHandledSwipe) {
      if (engine.state === "idle") {
        startNewRun();
      } else if (engine.state === "running") {
        engine.jump();
      }
    }
    touchStartY = null;
    touchHandledSwipe = false;
  },
  { passive: false }
);

// Also support mouse click on canvas to jump while running
canvas.addEventListener("mousedown", () => {
  if (engine.state === "running") {
    engine.jump();
  }
});

window.addEventListener("resize", () => renderer.resize());

// Main 60fps loop
let lastFrameTime = performance.now();
function gameLoop(now) {
  const dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  engine.update(dt);
  renderer.render(engine, getActiveCustomization());

  const best = state.user ? state.user.high_score : 0;
  ui.updateHUD(engine, best);
  requestAnimationFrame(gameLoop);
}

async function init() {
  ui.updateAudioButtons(sound);
  try {
    const data = await Api.bootstrap();
    applyBootstrap(data);
  } catch (err) {
    ui.toast("Backend connection failed. Check server status.", true);
  }
  requestAnimationFrame(gameLoop);
}

init();

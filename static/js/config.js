export const API_BASE_URL = (window.CHRONO_CONFIG && window.CHRONO_CONFIG.apiBaseUrl) || "";

export const GAME_CONFIG = {
  WIDTH: 960,
  HEIGHT: 460,
  GROUND_Y: 382,
  PLAYER_X: 128,
  PLAYER_STAND_W: 48,
  PLAYER_STAND_H: 60,
  PLAYER_SLIDE_W: 58,
  PLAYER_SLIDE_H: 32,
  GRAVITY: 3500,
  FALL_GRAVITY_MULT: 1.32,
  JUMP_VELOCITY: -865,
  FAST_FALL_GRAVITY: 6000,
  JUMP_BUFFER_MS: 140,
  BASE_SPEED: 430,
  MAX_SPEED: 1100,
  SPEED_RAMP_PER_SCORE: 0.24,
  BOOST_MULTIPLIER: 1.45,
  SLIDE_DURATION_MS: 620,
  PIXELS_PER_METER: 36,
  POWERUP_DURATIONS: {
    shield: 12000,
    magnet: 8500,
    boost: 5000,
  },
};

export const POWERUP_META = {
  shield: { label: "Shield", color: "#38bdf8", icon: "🛡️" },
  magnet: { label: "Coin Magnet", color: "#f43f5e", icon: "🧲" },
  boost: { label: "Speed Boost", color: "#facc15", icon: "⚡" },
};

import { API_BASE_URL } from "./config.js";

let inMemoryGuestToken = null;

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (inMemoryGuestToken) {
    headers["X-Guest-Token"] = inMemoryGuestToken;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.reason || data.error || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  if (data.guest_token) {
    inMemoryGuestToken = data.guest_token;
  } else if (data.user && !data.user.is_guest) {
    inMemoryGuestToken = null;
  }
  return data;
}

export const Api = {
  bootstrap() {
    return request("/api/auth/me", { method: "GET" });
  },
  register(username, password, upgradeGuest = true) {
    return request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, password, upgrade_guest: upgradeGuest }),
    });
  },
  login(username, password) {
    return request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  logout() {
    inMemoryGuestToken = null;
    return request("/api/auth/logout", { method: "POST" });
  },
  startRun() {
    return request("/api/game/start", { method: "POST" });
  },
  finishRun(payload) {
    return request("/api/game/finish", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  unlockCharacter(characterId) {
    return request("/api/shop/unlock-character", {
      method: "POST",
      body: JSON.stringify({ character_id: characterId }),
    });
  },
  unlockPalette(paletteId) {
    return request("/api/shop/unlock-palette", {
      method: "POST",
      body: JSON.stringify({ palette_id: paletteId }),
    });
  },
  customize(payload) {
    return request("/api/shop/customize", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  getLeaderboard(period = "global", limit = 25) {
    return request(`/api/leaderboard?period=${encodeURIComponent(period)}&limit=${limit}`, {
      method: "GET",
    });
  },
};

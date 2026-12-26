import hashlib
import hmac
import time
import uuid


def issue_run_token(user_id: int, secret: str) -> dict:
    """Issue a signed run token used to validate run completion on the backend."""
    run_id = uuid.uuid4().hex
    issued_at_ms = int(time.time() * 1000)
    payload = f"{run_id}:{user_id}:{issued_at_ms}".encode("utf-8")
    signature = hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    return {
        "run_id": run_id,
        "issued_at_ms": issued_at_ms,
        "signature": signature,
    }


def verify_run_submission(
    *,
    user_id: int,
    secret: str,
    run_id: str,
    issued_at_ms: int,
    signature: str,
    score: int,
    distance: int,
    coins_collected: int,
    duration_ms: int,
    max_speed: float,
) -> tuple[bool, str | None]:
    """Validate HMAC run token and physical plausibility bounds to prevent score/coin spoofing."""
    if not run_id or not signature or not isinstance(issued_at_ms, int):
        return False, "Missing or malformed run token."

    expected_payload = f"{run_id}:{user_id}:{issued_at_ms}".encode("utf-8")
    expected_sig = hmac.new(secret.encode("utf-8"), expected_payload, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_sig, str(signature)):
        return False, "Invalid run signature."

    now_ms = int(time.time() * 1000)
    wall_elapsed_ms = now_ms - issued_at_ms
    if wall_elapsed_ms < 0 or wall_elapsed_ms > 6 * 3600 * 1000:
        return False, "Run token expired or invalid timestamp."

    if any(v < 0 for v in (score, distance, coins_collected, duration_ms)):
        return False, "Negative run metrics are not allowed."

    # Allow slight client-server timer drift (0.75x) and short pause tolerance,
    # while rejecting instant forged long-duration runs.
    if duration_ms > 2000 and wall_elapsed_ms + 1500 < int(duration_ms * 0.75):
        return False, "Run duration exceeds elapsed wall time."

    duration_s = max(duration_ms / 1000.0, 0.2)

    # Plausibility bounds aligned with Chrono Run physics (with generous headroom for speed boosts)
    max_plausible_distance = int(duration_s * 60 + 50)
    max_plausible_coins = int(duration_s * 4.0 + 15)
    max_plausible_score = int(duration_s * 140 + coins_collected * 30 + 120)

    if distance > max_plausible_distance:
        return False, "Distance exceeds physical speed bounds."
    if coins_collected > max_plausible_coins:
        return False, "Coin collection rate exceeds spawn bounds."
    if score > max_plausible_score:
        return False, "Score exceeds maximum achievable rate."
    if max_speed < 250 or max_speed > 2500:
        return False, "Reported speed is out of valid range."

    return True, None

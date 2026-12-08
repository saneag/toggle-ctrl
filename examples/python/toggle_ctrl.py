"""Reads flags with the Python standard library. No SDK needed."""

import json
import os
import time
import urllib.error
import urllib.request

BASE_URL = os.environ["TOGGLE_CTRL_URL"]
SERVER_KEY = os.environ["TOGGLE_CTRL_SERVER_KEY"]
CACHE_SECONDS = 60

_cache = {}
_paused_until = 0.0


def is_enabled(flag, user, default_value):
    """Returns default_value when the flag is unknown or the request fails for any reason."""
    flags = _get_flags(user)
    if flags is None:
        return default_value
    return flags.get(flag, default_value)


def _get_flags(user):
    global _paused_until
    cache_key = json.dumps(user, sort_keys=True)
    cached = _cache.get(cache_key)
    if cached and cached[0] > time.time():
        return cached[1]
    # After a 429, make no requests until Retry-After has passed.
    if time.time() < _paused_until:
        return None

    request = urllib.request.Request(
        f"{BASE_URL}/api/sdk/v1/flags",
        data=json.dumps({"user": user}).encode(),
        headers={"Authorization": f"Bearer {SERVER_KEY}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=2) as response:
            flags = json.load(response)["flags"]
    except urllib.error.HTTPError as error:
        if error.code == 429:
            _paused_until = time.time() + float(error.headers.get("Retry-After", 60))
        return None
    except (urllib.error.URLError, TimeoutError, ValueError):
        return None

    _cache[cache_key] = (time.time() + CACHE_SECONDS, flags)
    return flags

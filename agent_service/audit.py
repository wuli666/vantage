from __future__ import annotations

import json
import os
from datetime import datetime, UTC
from pathlib import Path
from typing import Any
from uuid import uuid4


def _timeline_path() -> Path:
    return Path(
        os.environ.get("BOSS_AGENT_TIMELINE_PATH")
        or Path.cwd() / "data" / "agent-timeline.json"
    )


def _load_timeline() -> dict[str, list[dict[str, Any]]]:
    timeline_path = _timeline_path()
    try:
        return json.loads(timeline_path.read_text("utf8"))
    except Exception:
        return {}


def append_timeline_entry(entry: dict[str, Any]) -> dict[str, Any]:
    timeline_path = _timeline_path()
    timeline_path.parent.mkdir(parents=True, exist_ok=True)

    stored_entry = {
        "id": entry.get("id", str(uuid4())),
        "timestamp": entry.get("timestamp", datetime.now(UTC).isoformat()),
        **entry,
    }

    timeline = _load_timeline()
    job_id = stored_entry.get("jobId", "global")
    entries = timeline.get(job_id, [])
    entries.insert(0, stored_entry)
    timeline[job_id] = entries[:50]

    timeline_path.write_text(f"{json.dumps(timeline, ensure_ascii=False, indent=2)}\n", "utf8")
    return stored_entry

#!/usr/bin/env python3
"""Validate task files in data/tasks/ and compile web/public/tasks.json.

Supports both `.json` task files and `.md` files with JSON/YAML frontmatter.
Zero external dependencies (Python standard library only).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
TASKS_DIR = ROOT / "data" / "tasks"
OUT_PATH = ROOT / "web" / "public" / "tasks.json"

BUDGET_TIERS = {"free", "low", "medium", "high"}
GROUP_FORMATS = {
    "solo_simultaneous",
    "solo_sequential",
    "pairs",
    "teams",
    "live_stage",
}
SCORING_TYPES = {
    "objective_time",
    "objective_measurement",
    "subjective",
    "pass_fail",
}
SOURCE_TYPES = {"show_inspired", "community_original", "classic_party"}


def validate_task(task: dict[str, Any], filename: str) -> list[str]:
    errors: list[str] = []

    def req_str(obj: dict[str, Any], key: str, path: str) -> None:
        val = obj.get(key)
        if not isinstance(val, str) or not val.strip():
            errors.append(f"{filename}: {path}.{key} must be a non-empty string")

    req_str(task, "id", "task")
    req_str(task, "title", "task")
    req_str(task, "objective", "task")

    source = task.get("source")
    if not isinstance(source, dict):
        errors.append(f"{filename}: source must be an object")
    else:
        if source.get("type") not in SOURCE_TYPES:
            errors.append(f"{filename}: source.type must be one of {sorted(SOURCE_TYPES)}")
        req_str(source, "origin", "source")

    constraints = task.get("constraints")
    if not isinstance(constraints, dict):
        errors.append(f"{filename}: constraints must be an object")
    else:
        if constraints.get("budget_tier") not in BUDGET_TIERS:
            errors.append(
                f"{filename}: constraints.budget_tier must be one of {sorted(BUDGET_TIERS)}"
            )
        cost = constraints.get("estimated_cost_gbp")
        if not isinstance(cost, (int, float)) or cost < 0:
            errors.append(f"{filename}: constraints.estimated_cost_gbp must be >= 0")

        gs = constraints.get("group_size")
        if not isinstance(gs, dict):
            errors.append(f"{filename}: constraints.group_size must be an object")
        else:
            mn, mx = gs.get("min"), gs.get("max")
            if not isinstance(mn, int) or mn < 1:
                errors.append(f"{filename}: group_size.min must be an integer >= 1")
            if not isinstance(mx, int) or (isinstance(mn, int) and mx < mn):
                errors.append(f"{filename}: group_size.max must be an integer >= min")
            if gs.get("format") not in GROUP_FORMATS:
                errors.append(
                    f"{filename}: group_size.format must be one of {sorted(GROUP_FORMATS)}"
                )

        mess = constraints.get("mess_level")
        if not isinstance(mess, int) or not (1 <= mess <= 5):
            errors.append(f"{filename}: constraints.mess_level must be 1..5")

        for num_field in ("duration_mins", "prep_time_mins"):
            val = constraints.get(num_field)
            if not isinstance(val, int) or val < 0:
                errors.append(f"{filename}: constraints.{num_field} must be int >= 0")

        if not isinstance(constraints.get("setting"), list) or not constraints["setting"]:
            errors.append(f"{filename}: constraints.setting must be a non-empty list")

        if not isinstance(constraints.get("requires_video"), bool):
            errors.append(f"{filename}: constraints.requires_video must be a boolean")

    props = task.get("props")
    if not isinstance(props, list):
        errors.append(f"{filename}: props must be a list")
    else:
        for i, prop in enumerate(props):
            if not isinstance(prop, dict):
                errors.append(f"{filename}: props[{i}] must be an object")
                continue
            req_str(prop, "item", f"props[{i}]")
            if not isinstance(prop.get("essential"), bool):
                errors.append(f"{filename}: props[{i}].essential must be a boolean")
            subs = prop.get("substitutes", [])
            if not isinstance(subs, list):
                errors.append(f"{filename}: props[{i}].substitutes must be a list")

    judging = task.get("judging")
    if not isinstance(judging, dict):
        errors.append(f"{filename}: judging must be an object")
    else:
        if judging.get("scoring_type") not in SCORING_TYPES:
            errors.append(
                f"{filename}: judging.scoring_type must be one of {sorted(SCORING_TYPES)}"
            )
        req_str(judging, "win_condition", "judging")
        if not isinstance(judging.get("tie_breaker_suitable"), bool):
            errors.append(f"{filename}: judging.tie_breaker_suitable must be a boolean")

    host_notes = task.get("host_notes")
    if not isinstance(host_notes, dict):
        errors.append(f"{filename}: host_notes must be an object")
    else:
        req_str(host_notes, "setup_instructions", "host_notes")

    tags = task.get("tags")
    if not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
        errors.append(f"{filename}: tags must be a list of strings")

    return errors


def main() -> int:
    if not TASKS_DIR.exists():
        print(f"Error: {TASKS_DIR} does not exist.", file=sys.stderr)
        return 1

    tasks: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    all_errors: list[str] = []

    files = sorted(TASKS_DIR.glob("*.json"))
    if not files:
        print(f"Error: No .json task files found in {TASKS_DIR}.", file=sys.stderr)
        return 1

    for path in files:
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            all_errors.append(f"{path.name}: invalid JSON ({exc})")
            continue

        batch = raw if isinstance(raw, list) else [raw]
        for task in batch:
            if not isinstance(task, dict):
                all_errors.append(f"{path.name}: task entry must be a JSON object")
                continue
            errs = validate_task(task, path.name)
            all_errors.extend(errs)
            tid = task.get("id")
            if isinstance(tid, str):
                if tid in seen_ids:
                    all_errors.append(f"{path.name}: duplicate task id '{tid}'")
                seen_ids.add(tid)
            tasks.append(task)

    if all_errors:
        print("Schema validation failed:", file=sys.stderr)
        for err in all_errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    tasks.sort(key=lambda t: (t["constraints"]["estimated_cost_gbp"], t["title"].lower()))
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(
        json.dumps(tasks, separators=(",", ":"), ensure_ascii=False), encoding="utf-8"
    )
    print(f"Validated and compiled {len(tasks)} tasks -> {OUT_PATH.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

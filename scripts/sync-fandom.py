#!/usr/bin/env python3
"""Periodically sync newly aired Taskmaster tasks from the open MediaWiki API
(taskmaster.fandom.com/api.php) into data/tasks/wiki-updates.json.

Zero external dependencies (Python stdlib only). Deduplicates against all
existing tasks in data/tasks/*.json by normalized title.
"""

from __future__ import annotations

import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
TASKS_DIR = ROOT / "data" / "tasks"
OUT_FILE = TASKS_DIR / "wiki-updates.json"
API_URL = "https://taskmaster.fandom.com/api.php"
USER_AGENT = "TaskForgeSync/1.0 (+https://github.com/MaybeItsAdam/taskforge)"

COMMON_PROP_KEYWORDS = [
    "stopwatch", "paper", "pen", "duct tape", "eggs", "blindfold", "water",
    "fruit", "balloons", "mug", "string", "playing cards", "cardboard",
    "paint", "potato", "bucket", "bowl", "plate", "spoon", "scissors",
    "ball", "coins", "gloves", "hat", "shoes", "socks", "chair", "table",
    "pillow", "blankets", "towel", "broom", "mirror", "book", "phone",
    "camera", "candle", "flour", "milk", "bread", "cheese", "teabags",
]


def api_get(params: dict[str, Any]) -> dict[str, Any]:
    query = urllib.parse.urlencode({**params, "format": "json"})
    req = urllib.request.Request(
        f"{API_URL}?{query}",
        headers={"User-Agent": USER_AGENT},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def normalize_title(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", title.lower())


def strip_wikitext(raw: str) -> str:
    text = raw
    # Replace {{link|22|6}} -> Series 22, Ep 6
    text = re.sub(r"\{\{link\|([^|}]+)\|([^|}]+)\}\}", r"Series \1, Ep \2", text, flags=re.I)
    # Replace {{wp|Label|Display}} or {{wp|Label}}
    text = re.sub(r"\{\{wp\|[^|}]+\|([^}]+)\}\}", r"\1", text, flags=re.I)
    text = re.sub(r"\{\{wp\|([^}]+)\}\}", r"\1", text, flags=re.I)
    # Remove remaining templates
    text = re.sub(r"\{\{[^}]*\}\}", "", text)
    # Replace wiki links [[Target|Label]] -> Label, [[Target]] -> Target
    text = re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    # Remove HTML tags & refs
    text = re.sub(r"<ref[^>]*>.*?</ref>", "", text, flags=re.S | re.I)
    text = re.sub(r"<br\s*/?>", " ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    # Remove bold/italic wiki quotes
    text = text.replace("'''", "").replace("''", "")
    return re.sub(r"\s+", " ", text).strip()


def extract_infobox_fields(wikitext: str) -> dict[str, str]:
    m = re.search(r"\{\{Task\b(.*?)\n\}\}", wikitext, flags=re.S | re.I)
    if not m:
        return {}
    body = m.group(1)
    fields: dict[str, str] = {}
    for line in body.splitlines():
        fm = re.match(r"^\s*\|\s*([a-zA-Z0-9_]+)\s*=\s*(.*)$", line)
        if fm:
            fields[fm.group(1).lower()] = fm.group(2).strip()
    return fields


def extract_summary(wikitext: str) -> str:
    m = re.search(r"==\s*Summary\s*==\s*(.*?)(?:\n==|\Z)", wikitext, flags=re.S | re.I)
    if not m:
        return ""
    return strip_wikitext(m.group(1))[:400]


def is_negated_in_brief(prop_name: str, text: str) -> bool:
    lower = text.lower()
    base = re.escape(prop_name.rstrip("s"))
    pattern = (
        rf"\b(?:without|no|not|never|don't|do not|cannot|can't|may not|must not|except)\b"
        rf"(?:\s+\w+){{0,4}}\s+{base}s?\b"
    )
    return bool(re.search(pattern, lower))


def detect_props(text: str, is_prize: bool = False) -> list[dict[str, Any]]:
    if is_prize:
        return []
    lower = text.lower()
    props: list[dict[str, Any]] = []
    for kw in COMMON_PROP_KEYWORDS:
        if re.search(rf"\b{re.escape(kw)}s?\b", lower) and not is_negated_in_brief(kw, text):
            props.append(
                {
                    "item": kw,
                    "qty": None,
                    "essential": True,
                    "substitutes": [],
                }
            )
    if any(k in lower for k in ("your time starts", "fastest", "minutes", "seconds")):
        if not any(p["item"] == "stopwatch" for p in props):
            props.append(
                {
                    "item": "stopwatch",
                    "qty": 1,
                    "essential": True,
                    "substitutes": ["phone timer"],
                }
            )
    return props[:8]


def fetch_recent_series_categories() -> list[str]:
    cats: list[str] = []
    cmcontinue = None
    while True:
        params: dict[str, Any] = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": "Category:Series Tasks",
            "cmlimit": 50,
        }
        if cmcontinue:
            params["cmcontinue"] = cmcontinue
        data = api_get(params)
        for m in data.get("query", {}).get("categorymembers", []):
            title = m.get("title", "")
            # Focus on recent / upcoming UK series (Series 20+) & recent specials
            sm = re.match(r"^Category:Series (\d+) tasks$", title, re.I)
            if sm and int(sm.group(1)) >= 20:
                cats.append(title)
            elif re.match(r"^Category:(CoC IV|CoC V|NYT V|NYT VI|NYT VII)", title, re.I):
                cats.append(title)
        cmcontinue = data.get("continue", {}).get("cmcontinue")
        if not cmcontinue:
            break
    return sorted(set(cats))


def fetch_category_pages(category: str) -> list[str]:
    titles: list[str] = []
    cmcontinue = None
    while True:
        params: dict[str, Any] = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": category,
            "cmnamespace": 0,
            "cmlimit": 50,
        }
        if cmcontinue:
            params["cmcontinue"] = cmcontinue
        data = api_get(params)
        for m in data.get("query", {}).get("categorymembers", []):
            if m.get("title"):
                titles.append(m["title"])
        cmcontinue = data.get("continue", {}).get("cmcontinue")
        if not cmcontinue:
            break
    return titles


def load_existing_titles_and_updates() -> tuple[set[str], list[dict[str, Any]], set[str]]:
    seen_titles: set[str] = set()
    seen_ids: set[str] = set()
    existing_updates: list[dict[str, Any]] = []

    for path in sorted(TASKS_DIR.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        batch = raw if isinstance(raw, list) else [raw]
        for task in batch:
            seen_titles.add(normalize_title(task.get("title", "")))
            if task.get("id"):
                seen_ids.add(task["id"])
        if path == OUT_FILE:
            existing_updates = batch

    return seen_titles, existing_updates, seen_ids


def main() -> int:
    seen_titles, existing_updates, seen_ids = load_existing_titles_and_updates()
    categories = fetch_recent_series_categories()
    print(f"Checking {len(categories)} recent task categories on taskmaster.fandom.com...")

    candidate_pages: list[tuple[str, str]] = []
    for cat in categories:
        series_label = re.sub(r"^Category:|\s+tasks$", "", cat, flags=re.I).strip()
        for page_title in fetch_category_pages(cat):
            if normalize_title(page_title) in seen_titles:
                continue
            candidate_pages.append((page_title, series_label))

    # Deduplicate candidates
    unique_candidates: list[tuple[str, str]] = []
    cand_seen: set[str] = set()
    for pt, sl in candidate_pages:
        norm = normalize_title(pt)
        if norm not in cand_seen:
            cand_seen.add(norm)
            unique_candidates.append((pt, sl))

    print(f"Found {len(unique_candidates)} new candidate task pages.")
    added = 0

    # Fetch wikitext in batches of 20
    for i in range(0, len(unique_candidates), 20):
        chunk = unique_candidates[i : i + 20]
        series_lookup = {pt: sl for pt, sl in chunk}
        data = api_get(
            {
                "action": "query",
                "prop": "revisions",
                "rvprop": "content",
                "rvslots": "main",
                "titles": "|".join(pt for pt, _ in chunk),
            }
        )
        pages = data.get("query", {}).get("pages", {})
        for page_id, page in pages.items():
            title = (page.get("title") or "").strip()
            if not title or normalize_title(title) in seen_titles:
                continue
            revs = page.get("revisions") or []
            if not revs:
                continue
            wikitext = revs[0].get("slots", {}).get("main", {}).get("*", "")
            fields = extract_infobox_fields(wikitext)
            objective = strip_wikitext(fields.get("task", ""))
            if not objective or len(objective) < 10:
                continue

            task_type_raw = fields.get("type", "").lower()
            is_prize = "prize" in task_type_raw
            is_live = "live" in task_type_raw or "studio" in task_type_raw
            is_team = "team" in task_type_raw
            is_tie = "tie" in task_type_raw

            episode_text = strip_wikitext(fields.get("episode", ""))
            series_label = series_lookup.get(title, "Recent Series")
            origin = f"Taskmaster UK · {episode_text or series_label}"

            summary = extract_summary(wikitext)
            props = detect_props(f"{objective} {summary}", is_prize=is_prize)
            budget_tier = "free" if (is_prize or len(props) <= 1) else "low"
            est_cost = 0 if budget_tier == "free" else 3

            if is_team:
                group_size = {"min": 4, "max": 30, "format": "teams"}
            elif is_live or is_prize:
                group_size = {"min": 2, "max": 40, "format": "live_stage"}
            else:
                group_size = {"min": 2, "max": 16, "format": "solo_sequential"}

            tags = ["wiki-sync", "taskmaster-uk"]
            if is_prize:
                tags.append("prize")
            elif is_live:
                tags.append("live")
            else:
                tags.append("filmed")
            if is_tie:
                tags.append("tie-breaker")
            if budget_tier == "free":
                tags.append("zero-cost")

            slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:48]
            task_id = f"wiki-{page_id}-{slug}"
            if task_id in seen_ids:
                continue

            existing_updates.append(
                {
                    "id": task_id,
                    "title": title,
                    "source": {
                        "type": "show_inspired",
                        "origin": origin,
                        "wiki_slug": title.replace(" ", "_"),
                    },
                    "objective": objective,
                    "constraints": {
                        "budget_tier": budget_tier,
                        "estimated_cost_gbp": est_cost,
                        "group_size": group_size,
                        "duration_mins": 5 if (is_live or is_prize) else 15,
                        "prep_time_mins": 0 if (is_live or is_prize) else 3,
                        "mess_level": 1 if (is_prize or is_live) else 2,
                        "setting": ["indoor", "living_room", "hall"],
                        "requires_video": any(
                            k in objective.lower()
                            for k in ("film ", "video", "movie", "trailer")
                        ),
                    },
                    "props": props,
                    "judging": {
                        "scoring_type": "subjective" if is_prize else "objective_time",
                        "win_condition": (
                            "Host awards 1–5 points for best prize."
                            if is_prize
                            else "Fastest, most accurate, or most impressive execution wins."
                        ),
                        "tie_breaker_suitable": is_tie or is_live,
                    },
                    "host_notes": {
                        "setup_instructions": summary
                        or f"Synced from {origin}. Clarify rules before starting.",
                        "common_loopholes": "",
                        "safety_warning": "",
                    },
                    "tags": tags,
                }
            )
            seen_titles.add(normalize_title(title))
            seen_ids.add(task_id)
            added += 1

    if added > 0 or not OUT_FILE.exists():
        OUT_FILE.write_text(
            json.dumps(existing_updates, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
    print(f"Added {added} new tasks -> {OUT_FILE.relative_to(ROOT)} (total synced: {len(existing_updates)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""ETL script to import and enrich tasks from TaskMaster.Info (tmidb.sql.zip).

Usage:
    python3 scripts/import-tmi.py /path/to/unzipped-tmi-dir

Reads the core SQL dumps (shows, seasons, episodes, tasks, task_briefs,
location_spaces), deduplicates adapted remakes (keeping original tasks plus
unique variants), enriches each task with DIY playability metadata (budget,
props, group size, duration, mess level, setting, scoring), and writes
`data/tasks/tmi-archive.json`.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "data" / "tasks" / "tmi-archive.json"

# Abstract / non-physical nouns to exclude from the DIY prop list
NON_PROP_NOUNS = {
    "actions", "activities", "adjectives", "adults", "ages", "air", "alphabet",
    "animals", "answers", "appearances", "arms", "art", "attempts", "audience",
    "babies", "backs", "balls-of-the-feet", "behaviours", "bodies", "body-parts",
    "bottoms", "boys", "brains", "breaths", "celebrities", "challenges", "chances",
    "characters", "cheeks", "children", "chins", "choices", "cities", "clues",
    "colours", "combinations", "comedians", "competitions", "compliments",
    "concepts", "contestants", "conversations", "countries", "creations", "crowds",
    "dances", "dates", "days", "decisions", "descriptions", "directions",
    "distances", "dreams", "ears", "elbows", "emotions", "endings", "episodes",
    "events", "expressions", "eyebrows", "eyelids", "eyes", "faces", "facts",
    "families", "fears", "feelings", "feet", "films", "fingers", "floors",
    "foreheads", "friends", "games", "gestures", "girls", "goals", "ground",
    "groups", "guests", "guesses", "habits", "hair", "hands", "heads", "heights",
    "help", "heroes", "hints", "histories", "hobbies", "holidays", "home",
    "hours", "houses", "humans", "ideas", "identities", "images", "impressions",
    "information", "initial-letters", "instructions", "insults", "items", "jobs",
    "jokes", "journeys", "judges", "knees", "knowledge", "languages", "laughs",
    "legs", "lengths", "letters", "lies", "life", "lights", "lines", "lips",
    "lists", "lives", "locations", "looks", "luck", "lyrics", "magic", "man",
    "memories", "men", "messages", "methods", "minds", "minutes", "mistakes",
    "moments", "money", "months", "mouths", "movements", "movies", "movie-trailers",
    "music", "names", "necks", "neighbours", "noises", "noses", "notes", "nouns",
    "numbers", "objects", "opinions", "opponents", "orders", "others", "outcomes",
    "pairs", "parts", "partners", "parties", "pasts", "paths", "patterns", "people",
    "performances", "persons", "phrases", "pictures", "pieces", "places", "plans",
    "players", "pockets", "poems", "points", "portraits", "poses", "positions",
    "possessions", "predictions", "presents", "prices", "prizes", "problems",
    "professions", "promises", "pronunciations", "props", "puzzles", "questions",
    "races", "reactions", "reasons", "records", "relationships", "rhymes", "riddles",
    "rooms", "rounds", "routes", "rules", "scenes", "scores", "seconds", "secrets",
    "sentences", "series", "shapes", "shoelaces", "shoulders", "shows", "sides",
    "sights", "signs", "silence", "singing", "situations", "sizes", "skills",
    "skin", "skits", "smiles", "smells", "something", "songs", "sounds", "spaces",
    "speeches", "speeds", "spells", "sports", "stages", "stares", "starts",
    "statements", "steps", "stories", "strangers", "strategies", "streets",
    "strength", "styles", "subjects", "surprises", "syllables", "talents",
    "taskmaster", "taskmaster-assistants", "taskmasters", "tasks", "tastes",
    "teams", "techniques", "temperatures", "tests", "texts", "themes", "things",
    "thoughts", "thumbs", "times", "titles", "toes", "tongues", "topics", "touches",
    "towns", "traditions", "tricks", "trips", "truths", "turns", "types", "uses",
    "values", "verbs", "versions", "victories", "videos", "views", "voices",
    "votes", "walks", "walls", "ways", "weather", "weeks", "weights", "whispers",
    "widths", "winners", "wishes", "women", "words", "work", "world", "wrists",
    "years",
}

# Normalize TMI noun tags to clean, consistent prop names matching TaskForge chips
PROP_NORMALIZATION = {
    "stopwatches": "stopwatch",
    "timers": "stopwatch",
    "clocks": "stopwatch",
    "watches": "stopwatch",
    "sheets-of-paper": "paper",
    "a4-paper": "paper",
    "newspapers": "paper",
    "toilet-paper": "toilet paper",
    "pens": "pen",
    "pencils": "pen",
    "markers": "pen",
    "felt-tip-pens": "pen",
    "gaffer-tape": "duct tape",
    "sellotape": "duct tape",
    "sticky-tape": "duct tape",
    "masking-tape": "duct tape",
    "tape": "duct tape",
    "adhesive-tape": "duct tape",
    "egg": "eggs",
    "blindfolds": "blindfold",
    "mugs": "mug",
    "cups": "mug",
    "tea-bags": "teabags",
    "teabag": "teabags",
    "balloon": "balloons",
    "apples": "fruit",
    "bananas": "fruit",
    "oranges": "fruit",
    "lemons": "fruit",
    "limes": "fruit",
    "grapes": "fruit",
    "pineapples": "fruit",
    "watermelons": "fruit",
    "melons": "fruit",
    "coconuts": "fruit",
    "strings": "string",
    "ropes": "string",
    "twine": "string",
    "cards": "playing cards",
    "decks-of-cards": "playing cards",
    "cardboard-boxes": "cardboard",
    "boxes": "cardboard",
    "buckets": "bucket",
    "bowls": "bowl",
    "plates": "plate",
    "spoons": "spoon",
    "knives": "knife",
    "forks": "fork",
    "scissors": "scissors",
    "balls": "ball",
    "tennis-balls": "ball",
    "ping-pong-balls": "ball",
    "footballs": "ball",
    "potatoes": "potato",
    "onions": "onion",
    "carrots": "carrot",
    "bread": "bread",
    "toast": "bread",
    "milk": "milk",
    "flour": "flour",
    "sugar": "sugar",
    "salt": "salt",
    "butter": "butter",
    "cheese": "cheese",
    "paint": "paint",
    "paints": "paint",
    "paintbrushes": "paintbrush",
    "candles": "candle",
    "coins": "coins",
    "gloves": "gloves",
    "hats": "hat",
    "shoes": "shoes",
    "socks": "socks",
    "chairs": "chair",
    "tables": "table",
    "pillows": "pillow",
    "blankets": "blankets",
    "towels": "towel",
    "umbrellas": "umbrella",
    "brooms": "broom",
    "mirrors": "mirror",
    "books": "book",
    "phones": "phone",
    "smartphones": "phone",
    "mobile-phones": "phone",
    "cameras": "camera",
    "musical-instruments": "instrument",
    "instruments": "instrument",
}

FREE_PROPS = {
    "stopwatch", "paper", "pen", "water", "mug", "bowl", "plate", "spoon",
    "fork", "knife", "scissors", "chair", "table", "shoes", "socks", "hat",
    "pillow", "blankets", "towel", "book", "phone", "coins", "blindfold",
    "broom", "mirror", "clothes", "shirts", "ties", "gloves", "bucket",
}

HIGH_COST_KEYWORDS = {
    "horse", "horses", "car", "cars", "caravan", "caravans", "boat", "boats",
    "helicopter", "crane", "band", "orchestra", "livestock", "camel", "donkey",
    "jet-ski", "limousine", "tractor", "forklift", "trampoline", "bouncy-castle",
    "piano", "bathtub", "fridge", "washing-machine", "microwave", "television",
    "tent", "gazebo", "mannequin", "bicycle", "bike", "scooter", "skateboard",
    "golf-cart", "kayak", "canoe", "hot-tub", "pool", "swimming-pool",
}

MEDIUM_COST_KEYWORDS = {
    "paint", "paintbrush", "canvas", "canvases", "easels", "cake", "cakes",
    "pizza", "watermelon", "pineapple", "coconut", "alcohol", "cocktails",
    "wine", "beer", "costume", "costumes", "wig", "wigs", "makeup",
    "lego", "jigsaw", "puzzle", "darts", "dartboard", "bowling", "golf",
    "fireworks", "helium", "pinata", "piñata", "aquarium", "mannequins",
    "waffle-irons", "blender", "toaster", "kettle", "vacuum", "leaf-blower",
    "confetti", "glitter", "slime", "foam", "shaving-foam", "wax", "clay",
}

MESS_5_KEYWORDS = {
    "paint", "paints", "flour", "slime", "mud", "shaving-foam", "glitter",
    "custard", "baked-beans", "beans", "batter", "raw-meat", "fire", "ash",
    "glue", "confetti", "sawdust", "feathers",
}

MESS_4_KEYWORDS = {
    "eggs", "egg", "watermelon", "watermelons", "milk", "yoghurt", "yogurt",
    "honey", "syrup", "jam", "ketchup", "mayonnaise", "mustard", "sauce",
    "tomato", "tomatoes", "jelly", "jello", "ice-cream", "cream", "butter",
    "oil", "vinegar", "soup", "juice", "smoothie", "cake", "pie", "dough",
    "chocolate", "spaghetti-sauce", "tears", "onions",
}

MESS_3_KEYWORDS = {
    "water", "ice", "ice-blocks", "bubbles", "sand", "soil", "dirt", "grass",
    "fruit", "apples", "bananas", "lemons", "oranges", "grapes", "potato",
    "bread", "cheese", "sweets", "marshmallows", "popcorn", "cereal", "rice",
    "pasta", "spaghetti", "teabags", "coffee", "tea", "drinks", "beverages",
    "alcohol", "cocktails", "candles", "wax",
}

WORD_NUMBERS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6,
    "seven": 7, "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12,
    "fifteen": 15, "twenty": 20, "thirty": 30, "forty": 40, "forty-five": 45,
    "fifty": 50, "sixty": 60, "ninety": 90, "hundred": 100,
}


def parse_inserts(sql_path: Path) -> list[dict[str, Any]]:
    text = sql_path.read_text(encoding="utf-8", errors="replace")
    rows: list[dict[str, Any]] = []
    pos = 0
    n = len(text)
    while True:
        m = re.search(r"INSERT INTO `[^`]+` \(([^)]+)\) VALUES\s*", text[pos:])
        if not m:
            break
        cols = [c.strip().strip("`") for c in m.group(1).split(",")]
        i = pos + m.end()
        while i < n:
            while i < n and text[i] in " \r\n\t,":
                i += 1
            if i >= n or text[i] == ";":
                i += 1
                break
            if text[i] != "(":
                break
            i += 1
            vals: list[Any] = []
            while i < n:
                while i < n and text[i] in " \r\n\t":
                    i += 1
                if text[i] == "'":
                    i += 1
                    buf: list[str] = []
                    while i < n:
                        ch = text[i]
                        if ch == "\\" and i + 1 < n:
                            nxt = text[i + 1]
                            if nxt == "n":
                                buf.append("\n")
                            elif nxt == "r":
                                buf.append("\r")
                            elif nxt == "t":
                                buf.append("\t")
                            else:
                                buf.append(nxt)
                            i += 2
                        elif ch == "'":
                            if i + 1 < n and text[i + 1] == "'":
                                buf.append("'")
                                i += 2
                            else:
                                i += 1
                                break
                        else:
                            buf.append(ch)
                            i += 1
                    vals.append("".join(buf))
                else:
                    j = i
                    while j < n and text[j] not in ",)":
                        j += 1
                    raw = text[i:j].strip()
                    if raw.upper() == "NULL":
                        vals.append(None)
                    else:
                        try:
                            vals.append(int(raw))
                        except ValueError:
                            try:
                                vals.append(float(raw))
                            except ValueError:
                                vals.append(raw)
                    i = j
                while i < n and text[i] in " \r\n\t":
                    i += 1
                if i < n and text[i] == ",":
                    i += 1
                    continue
                if i < n and text[i] == ")":
                    i += 1
                    break
            if len(vals) == len(cols):
                rows.append(dict(zip(cols, vals)))
        pos = i
    return rows


def split_pipes(val: str | None) -> list[str]:
    if not val:
        return []
    return [part.strip() for part in val.split("|") if part.strip()]


def clean_brief(brief_texts: list[str]) -> str:
    cleaned: list[str] = []
    for text in brief_texts:
        # TMI uses || or | to separate lines in task briefs
        t = re.sub(r"\|\|+", " ", text)
        t = re.sub(r"\|", " ", t)
        t = re.sub(r"\s+", " ", t).strip()
        if t:
            cleaned.append(t)
    return " ".join(cleaned)


def parse_duration_mins(brief: str, task_format: str | None) -> int:
    lower = brief.lower()
    # Check hours
    m = re.search(r"\b(\d+|one|two|three)\s+hours?\b", lower)
    if m:
        val = WORD_NUMBERS.get(m.group(1), int(m.group(1)) if m.group(1).isdigit() else 1)
        return min(val * 60, 180)
    # Check minutes
    m = re.search(
        r"\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|forty-five|fifty|sixty)\s+(?:minutes?|mins?)\b",
        lower,
    )
    if m:
        val = WORD_NUMBERS.get(m.group(1), int(m.group(1)) if m.group(1).isdigit() else 10)
        return max(1, min(val, 120))
    # Check seconds
    m = re.search(r"\b(\d+|ten|fifteen|twenty|thirty|sixty|ninety|hundred)\s+seconds?\b", lower)
    if m:
        secs = WORD_NUMBERS.get(m.group(1), int(m.group(1)) if m.group(1).isdigit() else 60)
        return max(1, round(secs / 60))

    if task_format == "live":
        return 5
    if task_format == "prize":
        return 5
    if task_format == "homework":
        return 30
    return 15


def is_negated_in_brief(prop_name: str, brief: str) -> bool:
    lower = brief.lower()
    base = re.escape(prop_name.rstrip("s"))
    pattern = (
        rf"\b(?:without|no|not|never|don't|do not|cannot|can't|may not|must not|except)\b"
        rf"(?:\s+\w+){{0,4}}\s+{base}s?\b"
    )
    return bool(re.search(pattern, lower))


def extract_props(
    noun_tags: list[str], brief: str, task_format: str | None = None
) -> list[dict[str, Any]]:
    # Prize tasks require players to bring an item from home, not host-supplied props
    if task_format == "prize":
        return []

    seen: set[str] = set()
    props: list[dict[str, Any]] = []

    for raw in noun_tags:
        low = raw.lower().strip()
        if not low or low in NON_PROP_NOUNS:
            continue
        norm = PROP_NORMALIZATION.get(low, low.replace("-", " "))
        if norm in NON_PROP_NOUNS or norm in seen:
            continue
        if is_negated_in_brief(norm, brief) or is_negated_in_brief(low.replace("-", " "), brief):
            continue
        seen.add(norm)
        props.append(
            {
                "item": norm,
                "qty": None,
                "essential": True,
                "substitutes": [],
            }
        )
        if len(props) >= 8:
            break

    # Add stopwatch if brief mentions time limit / fastest
    lower_brief = brief.lower()
    if (
        "stopwatch" not in seen
        and any(
            kw in lower_brief
            for kw in ("your time starts", "fastest", "minutes", "seconds", "quickest")
        )
    ):
        props.append(
            {
                "item": "stopwatch",
                "qty": 1,
                "essential": True,
                "substitutes": ["phone timer"],
            }
        )

    return props


def estimate_budget(
    noun_tags: list[str], props: list[dict[str, Any]], task_format: str | None
) -> tuple[str, int]:
    if task_format == "prize":
        return "free", 0

    raw_tokens = {n.lower().strip() for n in noun_tags}
    prop_items = {p["item"].lower() for p in props}
    combined = raw_tokens | prop_items

    if combined & HIGH_COST_KEYWORDS:
        return "high", 25
    if combined & MEDIUM_COST_KEYWORDS:
        return "medium", 10

    non_free = [p for p in prop_items if p not in FREE_PROPS]
    if not non_free:
        return "free", 0
    if len(non_free) <= 3:
        return "low", 3
    return "medium", 8


def estimate_mess(noun_tags: list[str], props: list[dict[str, Any]], brief: str) -> int:
    tokens = {n.lower().strip() for n in noun_tags} | {p["item"].lower() for p in props}
    lower_brief = brief.lower()

    if tokens & MESS_5_KEYWORDS or any(k in lower_brief for k in ("paint", "flour", "slime", "shaving foam")):
        return 5
    if tokens & MESS_4_KEYWORDS or any(k in lower_brief for k in ("watermelon", "raw egg", "milk", "honey", "ketchup")):
        return 4
    if tokens & MESS_3_KEYWORDS or any(k in lower_brief for k in ("water", "ice", "fruit", "eat", "drink")):
        return 3
    if any(k in tokens for k in ("duct tape", "balloons", "cardboard", "scissors")):
        return 2
    return 1


def determine_setting(
    space_ids: list[str], space_names: dict[int, str], brief: str, task_format: str | None
) -> list[str]:
    if task_format in ("live", "prize"):
        return ["indoor", "living_room", "hall"]

    names = " ".join(
        space_names.get(int(sid), "").lower() for sid in space_ids if sid.isdigit()
    )
    lower = f"{names} {brief.lower()}"

    settings: list[str] = []
    outdoor_hits = any(
        kw in lower
        for kw in (
            "garden", "outdoor", "field", "driveway", "lawn", "park", "lake",
            "river", "beach", "caravan", "golf", "courtyard", "roof", "yard",
            "bridge", "street", "farm", "woods", "forest",
        )
    )
    indoor_hits = any(
        kw in lower
        for kw in (
            "lab", "living room", "study", "kitchen", "studio", "hall", "shed",
            "room", "table", "stage", "office", "bedroom", "bathroom", "lounge",
        )
    )
    if indoor_hits or not outdoor_hits:
        settings.append("indoor")
        if "hall" in lower or "studio" in lower or "stage" in lower:
            settings.append("hall")
        else:
            settings.append("living_room")
    if outdoor_hits:
        settings.append("outdoor")
    return settings


def determine_scoring(judgment_type: str | None, last_standing: int, brief: str) -> tuple[str, str]:
    lower = brief.lower()
    if last_standing:
        return "pass_fail", "Last player or team standing wins."
    if judgment_type == "objective":
        if any(kw in lower for kw in ("fastest", "quickest", "longest time", "closest to", "seconds", "minutes")):
            return "objective_time", "Fastest or most accurate timed result wins."
        return "objective_measurement", "Best objective measurement or count wins."
    if judgment_type == "subjective":
        return "subjective", "Host / judge awards 1–5 points for creativity and execution."
    return "subjective", "Judged on a combination of objective performance and host discretion."


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/import-tmi.py <tmi-unzipped-dir>", file=sys.stderr)
        return 1

    src_dir = Path(sys.argv[1])
    if not src_dir.exists():
        print(f"Error: {src_dir} does not exist.", file=sys.stderr)
        return 1

    print("Parsing TMI SQL tables...")
    shows = {r["id"]: r for r in parse_inserts(src_dir / "tmidb_table_shows.sql")}
    seasons = {r["id"]: r for r in parse_inserts(src_dir / "tmidb_table_seasons.sql")}
    episodes = {r["id"]: r for r in parse_inserts(src_dir / "tmidb_table_episodes.sql")}
    tasks = parse_inserts(src_dir / "tmidb_table_tasks.sql")
    briefs = parse_inserts(src_dir / "tmidb_table_task_briefs.sql")
    spaces_rows = parse_inserts(src_dir / "tmidb_table_location_spaces.sql")
    space_names = {r["id"]: (r.get("name") or "") for r in spaces_rows}

    briefs_by_task: dict[int, list[tuple[int, str]]] = {}
    for b in briefs:
        tid = b.get("task_id")
        txt = b.get("brief_text")
        if tid and txt:
            briefs_by_task.setdefault(tid, []).append((b.get("sort_order") or 0, txt))

    for tid in briefs_by_task:
        briefs_by_task[tid].sort(key=lambda x: x[0])

    # Deduplicate: prefer original tasks (originality != 'adapted'), and also keep
    # adapted tasks if their master_task_id has not been represented yet.
    seen_master_ids: set[str] = set()
    ordered_tasks = sorted(
        tasks,
        key=lambda t: (
            0 if t.get("originality") == "original" else 1,
            0 if t.get("show_id") == 1 else 1,  # Prefer UK Taskmaster as canonical origin
            t.get("id") or 0,
        ),
    )

    exported: list[dict[str, Any]] = []
    seen_titles: set[str] = set()

    for t in ordered_tasks:
        tid = t.get("id")
        title = (t.get("title") or "").strip()
        if not tid or not title:
            continue
        if t.get("parent_task") == 1:
            continue

        brief_entries = briefs_by_task.get(tid, [])
        objective = clean_brief([b[1] for b in brief_entries])
        if not objective or len(objective) < 12:
            continue

        master_ids = split_pipes(t.get("master_task_ids"))
        if t.get("originality") == "adapted":
            if master_ids and any(mid in seen_master_ids for mid in master_ids):
                continue
        for mid in master_ids:
            seen_master_ids.add(mid)

        title_key = re.sub(r"[^a-z0-9]+", "", title.lower())
        if title_key in seen_titles:
            continue
        seen_titles.add(title_key)

        show = shows.get(t.get("show_id"), {})
        season = seasons.get(t.get("season_id"), {})
        episode = episodes.get(t.get("episode_id"), {})

        show_name = show.get("name") or "Taskmaster"
        season_title = season.get("title") or ""
        ep_num = episode.get("sort_order")
        origin_parts = [show_name]
        if season_title:
            origin_parts.append(season_title)
        if ep_num:
            origin_parts.append(f"Ep {ep_num}")
        origin = " · ".join(origin_parts)

        task_format = t.get("task_format") or "filmed"
        noun_tags = split_pipes(t.get("noun_tags"))
        space_ids = split_pipes(t.get("spaces"))
        props = extract_props(noun_tags, objective, task_format)
        budget_tier, est_cost = estimate_budget(noun_tags, props, task_format)
        duration_mins = parse_duration_mins(objective, task_format)
        mess_level = estimate_mess(noun_tags, props, objective)
        setting = determine_setting(space_ids, space_names, objective, task_format)

        if t.get("team_task") == 1:
            group_size = {"min": 4, "max": 30, "format": "teams"}
        elif task_format in ("live", "prize"):
            group_size = {"min": 2, "max": 40, "format": "live_stage"}
        else:
            group_size = {"min": 2, "max": 16, "format": "solo_sequential"}

        lower_obj = objective.lower()
        requires_video = any(
            kw in lower_obj or kw in " ".join(noun_tags).lower()
            for kw in ("film ", "video", "movie", "trailer", "montage", "camera", "stop-motion", "commercial", "advert")
        )

        scoring_type, win_condition = determine_scoring(
            t.get("judgment_type"), t.get("last_one_standing_wins") or 0, objective
        )

        raw_notes = " ".join(split_pipes(t.get("notes")))
        presentation = (t.get("task_brief_presentation") or "").strip()
        setup_parts = []
        if presentation:
            setup_parts.append(f"Presentation: {presentation}")
        if raw_notes:
            # Keep setup notes concise and spoiler-light
            setup_parts.append(raw_notes[:420] + ("…" if len(raw_notes) > 420 else ""))
        setup_instructions = (
            " ".join(setup_parts)
            if setup_parts
            else f"Adapted from {origin}. Read the brief aloud and clarify boundaries before starting the timer."
        )

        tags: list[str] = [task_format]
        if t.get("creative_task"):
            tags.append("creative")
        if t.get("mental_task"):
            tags.append("mental")
        if t.get("physical_task"):
            tags.append("physical")
        if t.get("social_task"):
            tags.append("social")
        if t.get("tie_breaker"):
            tags.append("tie-breaker")
        if t.get("hometasking"):
            tags.append("hometasking")
        if budget_tier == "free":
            tags.append("zero-cost")
        if mess_level <= 2:
            tags.append("low-mess")

        # Add clean show slug tag
        show_slug = re.sub(r"[^a-z0-9]+", "-", show_name.lower()).strip("-")
        if show_slug:
            tags.append(show_slug)

        exported.append(
            {
                "id": f"tmi-{tid}",
                "title": title,
                "source": {
                    "type": "show_inspired",
                    "origin": origin,
                    "wiki_slug": None,
                },
                "objective": objective,
                "constraints": {
                    "budget_tier": budget_tier,
                    "estimated_cost_gbp": est_cost,
                    "group_size": group_size,
                    "duration_mins": duration_mins,
                    "prep_time_mins": 0 if task_format in ("live", "prize") else 3,
                    "mess_level": mess_level,
                    "setting": setting,
                    "requires_video": requires_video,
                },
                "props": props,
                "judging": {
                    "scoring_type": scoring_type,
                    "win_condition": win_condition,
                    "tie_breaker_suitable": bool(t.get("tie_breaker"))
                    or (task_format == "live" and duration_mins <= 5),
                },
                "host_notes": {
                    "setup_instructions": setup_instructions,
                    "common_loopholes": "",
                    "safety_warning": "",
                },
                "tags": list(dict.fromkeys(tags)),
            }
        )

    OUT_FILE.write_text(
        json.dumps(exported, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"Exported {len(exported)} unique TMI tasks -> {OUT_FILE.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

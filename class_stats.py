"""
Correct class counts for the vsb.untgrades.app feed (spring-2027.json, schema v2).

  options  = enrollment options (lecture + recitation combos), what myUNT calls "options"
  classes  = unique class_numbers, the real count
  full     = unique classes with open_seats == 0

Run:  python class_stats.py _incoming/data/spring-2027.json
"""
import json, re, sys
from collections import defaultdict

SEATS_RE = re.compile(r"Open Seats\s+(\d+)\s+of\s+(\d+)", re.I)


def clean_meeting(m):
    """Fix scraper rows where the instructor ended up in `room` and seats in `instructor`."""
    m = dict(m)
    seats = SEATS_RE.search(str(m.get("instructor") or ""))
    if seats:
        m["instructor"] = m.get("room")
        m["room"] = None
        if m.get("open_seats") is None:
            m["open_seats"], m["total_seats"] = int(seats.group(1)), int(seats.group(2))
    room = (m.get("room") or "").strip()
    if not room or room.lower() == "none":
        m["campus"] = "unknown"
    elif "internet" in room.lower():
        m["campus"] = "online"
    elif room.upper().startswith("FRLD"):
        m["campus"] = "frisco"
    else:
        m["campus"] = "denton"
    if m.get("instructor") in (None, "None", ""):
        m["instructor"] = "TBA"
    return m


def course_stats(course):
    """Stats for one course entry from data['courses']."""
    sections = course.get("sections") or []
    classes, lectures = {}, set()
    full_options = 0
    for opt in sections:
        linked = [clean_meeting(m) for m in (opt.get("linked_sections") or [opt])]
        if linked:
            lectures.add(linked[0].get("class_number"))
        for m in linked:
            classes.setdefault(m.get("class_number"), m)
        if opt.get("status") == "Closed" or any(m.get("open_seats") == 0 for m in linked):
            full_options += 1

    known = [c for c in classes.values() if isinstance(c.get("open_seats"), int)]
    return {
        "options": len(sections),
        "classes": len(classes),
        "lectures": len(lectures),
        "recitations": len(classes) - len(lectures),
        "full_classes": sum(1 for c in known if c["open_seats"] == 0),
        "full_options": full_options,
        "unknown_seats": len(classes) - len(known),
        "by_campus": dict(_count(c["campus"] for c in classes.values())),
        "class_numbers": classes,
    }


def term_stats(data):
    totals = defaultdict(int)
    campus = defaultdict(int)
    for course in data.get("courses", {}).values():
        if course.get("status") != "ok" or not course.get("sections"):
            continue
        s = course_stats(course)
        totals["courses"] += 1
        for k in ("options", "classes", "full_classes", "full_options", "unknown_seats"):
            totals[k] += s[k]
        for k, v in s["by_campus"].items():
            campus[k] += v
    return {**totals, "by_campus": dict(campus), "updated_at": data.get("updated_at")}


def _count(items):
    d = defaultdict(int)
    for i in items:
        d[i] += 1
    return d


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) > 1 else "_incoming/data/spring-2027.json"
    data = json.load(open(path, encoding="utf-8"))
    t = term_stats(data)
    print(f"As of {t['updated_at']}")
    print(f"Courses with sections: {t['courses']:,}")
    print(f"Enrollment options:    {t['options']:,}   (old, inflated count)")
    print(f"Unique classes:        {t['classes']:,}")
    print(f"Full classes:          {t['full_classes']:,}")
    print(f"Unknown seat counts:   {t['unknown_seats']:,}")
    print(f"By campus:             {t['by_campus']}")
    m = data["courses"].get("MATH 1680")
    if m:
        s = course_stats(m)
        print(f"\nMATH 1680: {s['options']} options, {s['classes']} classes "
              f"({s['lectures']} lectures + {s['recitations']} recitations), {s['full_classes']} full")

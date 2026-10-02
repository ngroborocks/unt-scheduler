"""
Tests for class_stats.py. MATH 1680 fixture matches myUNT Spring 2027 screenshots.

Run:  python -m pytest test_class_stats.py -v
  or: python test_class_stats.py
"""
import json, os
from class_stats import course_stats, clean_meeting

# (section, class_number, room, total_seats) for each linked section, per option, in myUNT order
MATH_1680_OPTIONS = [
    [("360", "9000", "Wh 316", 60)],
    [("370", "7503", "Cury 103", 60)],
    [("380", "7504", "Cury 204", 75)],
    [("110", "6862", "Cury 203", 99), ("112", "6864", "Gab 310", 33)],
    [("110", "6862", "Cury 203", 99), ("111", "6863", "Gab 511", 33)],
    [("110", "6862", "Cury 203", 99), ("114", "13119", "Gab 511", 33)],
    [("120", "6866", "Cury 103", 99), ("121", "6867", "Gab 511", 33)],
    [("120", "6866", "Cury 103", 99), ("122", "6868", "Matt 109", 33)],
    [("120", "6866", "Cury 103", 99), ("123", "6869", "Gab 511", 33)],
    [("130", "6870", "Cury 103", 99), ("132", "6872", "Matt 109", 33)],
    [("130", "6870", "Cury 103", 99), ("133", "6873", "Matt 109", 33)],
    [("130", "6870", "Cury 103", 99), ("131", "6871", "Gab 511", 33)],
    [("140", "6057", "Cury 204", 99), ("142", "6056", "Phys 112", 33)],
    [("140", "6057", "Cury 204", 99), ("141", "6055", "Gab 511", 33)],
    [("140", "6057", "Cury 204", 99), ("143", "6058", "Gab 511", 33)],
    [("170", "7009", "Cury 203", 99), ("173", "7964", "Gab 511", 33)],
    [("170", "7009", "Cury 203", 99), ("171", "7010", "Gab 511", 33)],
    [("170", "7009", "Cury 203", 99), ("172", "7011", "Peb 219", 33)],
    [("501", "12732", "FRLD 460", 48), ("511", "12686", "FRLD 224", 48)],
]


def make_course(options, seats_taken=None):
    seats_taken = seats_taken or {}
    sections = []
    for i, linked in enumerate(options, 1):
        ls = [{"section": s, "class_number": cn, "room": room, "instructor": "None",
               "total_seats": total, "open_seats": total - seats_taken.get(cn, 0)}
              for s, cn, room, total in linked]
        sections.append({"option": str(i), "status": "Open", "linked_sections": ls})
    return {"course_code": "MATH 1680", "status": "ok", "sections": sections}


def test_math_1680_matches_myunt():
    s = course_stats(make_course(MATH_1680_OPTIONS))
    assert s["options"] == 19
    assert s["classes"] == 25
    assert s["lectures"] == 9
    assert s["recitations"] == 16
    assert s["full_classes"] == 0
    assert s["full_options"] == 0
    assert s["unknown_seats"] == 0


def test_shared_lecture_counts_once():
    s = course_stats(make_course(MATH_1680_OPTIONS))
    assert list(s["class_numbers"]).count("6862") == 1
    in_options = [i for i, opt in enumerate(MATH_1680_OPTIONS, 1) if any(cn == "6862" for _, cn, _, _ in opt)]
    assert in_options == [4, 5, 6]


def test_frisco_option_19():
    s = course_stats(make_course(MATH_1680_OPTIONS))
    assert s["class_numbers"]["12732"]["campus"] == "frisco"
    assert s["class_numbers"]["12686"]["campus"] == "frisco"
    assert s["by_campus"] == {"denton": 23, "frisco": 2}


def test_full_lecture_counts_once_but_fills_three_options():
    s = course_stats(make_course(MATH_1680_OPTIONS, seats_taken={"6862": 99}))
    assert s["full_classes"] == 1
    assert s["full_options"] == 3


def test_scraper_bad_row_is_repaired():
    m = clean_meeting({"room": "Sapkota,Pradeep", "instructor": "Open Seats 120 of 120",
                       "open_seats": None, "total_seats": None})
    assert m["instructor"] == "Sapkota,Pradeep"
    assert (m["open_seats"], m["total_seats"]) == (120, 120)
    assert m["campus"] == "unknown"


def test_null_seats_are_not_full():
    c = {"status": "ok", "sections": [{"status": "Open", "linked_sections": [
        {"class_number": "1", "room": "Gab 511", "open_seats": None, "total_seats": None}]}]}
    s = course_stats(c)
    assert s["full_classes"] == 0 and s["unknown_seats"] == 1


def test_online_room():
    assert clean_meeting({"room": "UNT Internet Course"})["campus"] == "online"


def test_live_file_math_1680():
    """Same check against the real downloaded feed, if it's there."""
    path = os.environ.get("SPRING_JSON", "_incoming/data/spring-2027.json")
    if not os.path.exists(path):
        print(f"  (skipped: {path} not found)")
        return
    data = json.load(open(path, encoding="utf-8"))
    s = course_stats(data["courses"]["MATH 1680"])
    assert (s["options"], s["classes"], s["lectures"], s["recitations"]) == (19, 25, 9, 16)
    assert "6862" in s["class_numbers"]


if __name__ == "__main__":
    tests = [v for k, v in dict(globals()).items() if k.startswith("test_")]
    for t in tests:
        t()
        print(f"PASS  {t.__name__}")
    print(f"\n{len(tests)} tests passed")

"""
One-time script: pulls UNT building locations from OpenStreetMap and writes
buildings.json ({ "GAB": {"name": ..., "lat": ..., "lng": ...}, ... }).

Run:  python fetch_buildings.py
Re-run only if you add codes to building_codes.json.
      python fetch_buildings.py --offline   re-matches codes against the saved
      osm_buildings_raw.json without calling Overpass.
"""
import json, os, sys, requests

# Main server first, then public mirrors (the main one sometimes answers 504).
OVERPASS = [os.environ["OVERPASS_URL"]] if os.environ.get("OVERPASS_URL") else [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

# Main Denton campus + Discovery Park (north, ~3 mi away)
QUERY = """
[out:json][timeout:60];
(
  way["building"]["name"](33.198,-97.168,33.222,-97.138);
  relation["building"]["name"](33.198,-97.168,33.222,-97.138);
  way["building"]["name"](33.248,-97.160,33.258,-97.145);
  relation["building"]["name"](33.248,-97.160,33.258,-97.145);
);
out center tags;
"""

if "--offline" in sys.argv:
    osm = {k: tuple(v) for k, v in json.load(open("osm_buildings_raw.json")).items()}
    print(f"Using saved osm_buildings_raw.json ({len(osm)} buildings)")
else:
    print("Querying OpenStreetMap...")
    r = None
    for url in OVERPASS:
        try:
            r = requests.post(url, data={"data": QUERY}, headers={"User-Agent": "unt-scheduler/1.0"}, timeout=90)
            r.raise_for_status()
            break
        except requests.RequestException as e:
            print(f"  {url} failed: {e}")
            r = None
    if r is None:
        sys.exit("All Overpass servers failed; try again later.")

    osm = {}
    for el in r.json()["elements"]:
        c = el.get("center")
        if c:
            osm[el["tags"]["name"]] = (c["lat"], c["lon"])
    print(f"Found {len(osm)} named buildings")

    json.dump({k: list(v) for k, v in sorted(osm.items())},
              open("osm_buildings_raw.json", "w"), indent=2)

codes = json.load(open("building_codes.json"))
out, missing = {}, []
for code, needle in codes.items():
    if code.startswith("_"):
        continue
    hits = [n for n in osm if needle.lower() in n.lower()]
    if not hits:
        missing.append(code)
        continue
    name = min(hits, key=len)  # shortest match is usually the main building
    lat, lng = osm[name]
    out[code] = {"name": name, "lat": round(lat, 6), "lng": round(lng, 6)}

json.dump(out, open("buildings.json", "w"), indent=2)
print(f"Wrote buildings.json with {len(out)} buildings")

if missing:
    print("\nNo match for:", ", ".join(missing))
    print("Open osm_buildings_raw.json, find the right name, and fix building_codes.json.")
    sys.exit(1)

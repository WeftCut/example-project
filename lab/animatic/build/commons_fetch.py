#!/usr/bin/env python3
# cget.py OUTNAME "File:Title" [maxres]  - fetch Commons metadata to meta/OUTNAME.json and download a <=1080p transcode
import json, sys, time, urllib.parse, urllib.request, os, re
UA = "WeftCutAnimatic/0.1 (https://github.com/WeftCut/example-project) python-urllib"
out, title = sys.argv[1], sys.argv[2]
res = sys.argv[3] if len(sys.argv) > 3 else "1080p"
def get(url):
    for i in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read(), r.headers.get_content_type()
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print("429, backing off", 30 * (i + 1)); time.sleep(30 * (i + 1)); continue
            if e.code == 404: return None, None
            raise
    raise SystemExit("gave up")
api = "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&titles=" + urllib.parse.quote(title)
d = json.loads(get(api)[0])
p = next(iter(d["query"]["pages"].values()))
ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
strip = lambda k: re.sub("<[^>]+>", "", m.get(k, {}).get("value", "")).strip()
meta = dict(title=p["title"], page=ii["descriptionurl"], url=ii["url"].split("?")[0], width=ii.get("width"), height=ii.get("height"),
            duration=ii.get("duration"), licence=strip("LicenseShortName"), licence_url=strip("LicenseUrl"), artist=strip("Artist"), credit=strip("Credit"),
            attribution_required=strip("AttributionRequired"), desc=strip("ImageDescription")[:400])
os.makedirs("meta", exist_ok=True)
json.dump(meta, open(f"meta/{out}.json", "w"), indent=1)
print(json.dumps(meta, indent=1))
if os.environ.get("META_ONLY"): sys.exit(0)
time.sleep(3)
orig = meta["url"]; fn = orig.rsplit("/", 1)[1]
tc = orig.replace("/commons/", "/commons/transcoded/") + "/" + fn
cands = []
if meta["height"] and meta["height"] > 1080 and orig.endswith((".webm", ".ogv")):
    cands = [tc + f".{res}.vp9.webm", tc + ".1080p.webm", tc + ".720p.vp9.webm"]
cands.append(orig)
for u in cands:
    data, ct = get(u)
    if data and not (ct or "").startswith("text/"):
        ext = u.rsplit(".", 1)[1]
        open(f"{out}.{ext}", "wb").write(data); print("saved", out + "." + ext, len(data), u); break
    print("miss", u); time.sleep(3)

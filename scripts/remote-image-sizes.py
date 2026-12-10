"""Records the pixel size of every image the articles load from other websites.

Run it after adding posts with images hosted elsewhere:  python3 scripts/remote-image-sizes.py
It rewrites src/data/remote-image-sizes.json. The site build reads that file to add
width and height to those images (this stops the page from jumping while images load).
Needs Python 3 with Pillow (pip install pillow).
"""
import concurrent.futures, io, json, re, urllib.request
from PIL import Image

posts = json.load(open("src/data/posts.json", encoding="utf-8"))
urls = sorted(
    {u for p in posts for u in re.findall(r'<img[^>]+src="(https?://[^"]+)"', p["content"])}
    | {p["featuredImage"] for p in posts if (p.get("featuredImage") or "").startswith("http")}
)

def size(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        data = urllib.request.urlopen(req, timeout=20).read()
        return url, list(Image.open(io.BytesIO(data)).size)
    except Exception:
        return url, None

found = {}
with concurrent.futures.ThreadPoolExecutor(12) as pool:
    for url, s in pool.map(size, urls):
        if s:
            found[url] = s
json.dump(dict(sorted(found.items())), open("src/data/remote-image-sizes.json", "w"), indent=1)
print(f"{len(found)} of {len(urls)} image sizes recorded")

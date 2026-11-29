"""Check the review sources and exact concept artifact before local review."""

import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct
import subprocess
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ORIGINALS = ROOT / ".review" / "photography" / "originals"
IDS = {"A01", "A01-L", "A03", "A04", "A07", "A07-L", "A08", "A09", "A13", "A16", "A19", "A29"}
EXPECTED = {
    "/", "/farmhouse/", "/stay/", "/events/", "/gallery/", "/visit/", "/inquiries/",
    "/faq/", "/about-this-concept/", "/privacy/", "/404.html",
}
EXTERNAL = {
    "https://johnnydeep27.github.io/",
    "https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection",
    "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement",
    "https://www.taraletsanywhere.com/gcs-farmhouse/",
    "https://cavite.gov.ph/wp-content/uploads/2026/04/CEP_2024.pdf",
}
CAPTION = "Illustrative imagery — not actual property photography."
DISCLOSURE = "Independent website concept — not an official resort website."
FILES = {"robots.txt", "favicon.svg", "favicon.ico", "fonts/fraunces-OFL.txt", "fonts/manrope-OFL.txt"}
SECRET = re.compile(
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|"
    r"\b(?:gh[porsuv]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|"
    r"npm_[A-Za-z0-9]{36}|sk_live_[A-Za-z0-9]{16,})\b"
)
TEXT = {".astro", ".cjs", ".css", ".html", ".js", ".json", ".md", ".mjs", ".py", ".ts", ".txt", ".yml", ".yaml"}


def require(value, message):
    if not value:
        raise ValueError(message)


def scan(path):
    if path.suffix in TEXT:
        require(not SECRET.search(path.read_text(encoding="utf-8")), f"Possible secret in {path.name}")


class Document(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.tags = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


def verify_source():
    rows = json.loads((ORIGINALS / "asset-manifest.json").read_text(encoding="utf-8"))
    require(len(rows) == 12 and {row["id"] for row in rows} == IDS, "Unexpected master inventory")
    a01 = next(row for row in rows if row["id"] == "A01")
    require(a01["generation_id"] == "972a8543-1f12-4223-9234-8532e089f8ba", "A01 generation ID differs from reconciled provenance")
    usage = json.loads((ROOT / "src/data/asset-usage.json").read_text(encoding="utf-8"))
    require(set(usage) == IDS and all(len(record) == 3 and all(record) for record in usage.values()),
            "Invalid asset usage register")
    claims = json.loads((ROOT / "src/content/claims.json").read_text(encoding="utf-8"))
    require({row["registerId"]: row["state"] for row in claims} == {"C01": "publicly-sourced", "C02": "historical"}
            and len(claims) == 2 and all(row["publication"] == "concept" and row["source"] in EXTERNAL for row in claims),
            "Unapproved concept claim")
    for row in rows:
        name = row["filename"]
        require(Path(name).name == name and name.startswith(row["id"] + "-"), "Invalid asset filename")
        data = (ORIGINALS / name).read_bytes()
        require(data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR", name)
        dimensions = struct.unpack(">II", data[16:24])
        require(dimensions == (row["width"], row["height"]), f"Incorrect dimensions in {name}")
        require(len(data) == row["bytes"] and hashlib.sha256(data).hexdigest() == row["sha256"],
                f"Checksum mismatch in {name}")
        require(row["classification"] == "illustrative" and row["review_status"] == "local prototype only"
                and row["caption"] == CAPTION, f"Wrong local approval for {name}")
    names = subprocess.check_output(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                                    cwd=ROOT).decode("utf-8").split("\0")
    visible = set(filter(None, names))
    for name in visible:
        path = Path(name)
        require(not name.startswith((".review/", "dist/")) and path.suffix.lower()
                not in {".png", ".jpg", ".jpeg", ".webp", ".avif", ".zip", ".pdf", ".docx"},
                f"Restricted file is Git-visible: {name}")
        scan(ROOT / path)
    print(f"Verified {len(rows)} PNGs against the manifest and scanned {len(visible)} Git-visible source paths.")


def verify_output(root, base, *, authorized_stems=None):
    prefix = base.rstrip("/")
    rendered = {}
    if authorized_stems is None:
        authorized_stems = {Path(row["filename"]).stem for row in json.loads(
            (ORIGINALS / "asset-manifest.json").read_text(encoding="utf-8")
        ) if row["id"] in IDS}
    files = {path.relative_to(root).as_posix(): path for path in root.rglob("*") if path.is_file()}
    require(set(files) >= FILES, "Missing robots, favicon or license file")
    require(files["robots.txt"].read_text(encoding="utf-8") == "User-agent: *\nAllow: /\n", "Unexpected robots policy")
    for relative, path in files.items():
        scan(path)
        if relative.endswith(".html"):
            route = "/" + relative.removesuffix("index.html") if relative.endswith("index.html") else "/" + relative
            require(route not in rendered, f"Duplicate route {route}")
            text = path.read_text(encoding="utf-8")
            doc = Document(text)
            rendered[route] = doc
            robots = [a.get("content") for tag, a in doc.tags if tag == "meta" and a.get("name") == "robots"]
            require(robots == ["noindex, follow"], f"Incorrect robots directive in {route}")
            header = next((i for i, (tag, _) in enumerate(doc.tags) if tag == "nav"), -1)
            require(DISCLOSURE in text and any("data-disclosure" in a for _, a in doc.tags[:header]),
                    f"Missing disclosure before navigation in {route}")
            require(text.count(CAPTION) == sum(tag == "img" for tag, _ in doc.tags),
                    f"Missing image disclosure in {route}")
            require(not any(tag in {"form", "iframe", "input", "object", "embed"}
                            or any(key.startswith("on") for key in a)
                            or a.get("rel") == "canonical" or a.get("type") == "application/ld+json"
                            or a.get("http-equiv", "").lower() == "refresh" for tag, a in doc.tags),
                    f"Restricted markup in {route}")
        elif relative not in FILES:
            require(re.fullmatch(r"_astro/[A-Za-z0-9_.-]+\.(?:avif|webp|jpeg|jpg|woff2|css|js)", relative),
                    f"Unexpected artifact {relative}")
            if path.suffix in {".avif", ".webp", ".jpeg", ".jpg"}:
                require(path.name.split(".", 1)[0] in authorized_stems, f"Unapproved derivative {relative}")

    require(set(rendered) == EXPECTED, "HTML route inventory differs from the approved manifest")
    for route, doc in rendered.items():
        titles = [a.get("content", "") for tag, a in doc.tags if tag == "meta" and a.get("name") == "description"]
        require(len(titles) == 1 and titles[0] and sum(tag == "h1" for tag, _ in doc.tags) == 1,
                f"Missing page description or primary heading in {route}")
        require(all("id" not in a or a["id"] for _, a in doc.tags), f"Empty anchor ID in {route}")
        ids = [a["id"] for _, a in doc.tags if "id" in a]
        require(len(ids) == len(set(ids)), f"Duplicate anchor ID in {route}")
        require(all(tag not in {"select", "textarea"} or route == "/inquiries/" for tag, _ in doc.tags),
                f"Inquiry controls outside the demonstration in {route}")

        def resolve(value, tag):
            parsed = urlsplit(value)
            if parsed.scheme or parsed.netloc:
                require(tag == "a" and value in EXTERNAL, f"Unexpected external URL in {route}")
                return
            target = urlsplit(urljoin(prefix + route, value))
            require(not target.query and target.path.startswith(prefix + "/"), f"Invalid base link in {route}")
            pathname = unquote(target.path[len(prefix):])
            if pathname in rendered and target.fragment:
                require(any(a.get("id") == target.fragment for _, a in rendered[pathname].tags),
                        f"Broken fragment {value} from {route}")
            else:
                require(pathname in rendered or pathname.lstrip("/") in files, f"Broken local URL {value} from {route}")

        for tag, attrs in doc.tags:
            if tag == "img":
                require(attrs.get("alt") and attrs.get("width") and attrs.get("height"), f"Incomplete image in {route}")
            if tag == "textarea":
                require("readonly" in attrs, "Editable sample output")
            for name in ("href", "src"):
                value = attrs.get(name)
                if value:
                    resolve(value, tag)
            for value in (attrs.get("srcset") or "").split(","):
                if value.strip():
                    resolve(value.split()[0], tag)
    print(f"Verified {len(rendered)} HTML routes and {len(files)} output files at {base}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path)
    parser.add_argument("--base", default="/", choices=["/", "/gcs-farmhouse-concept/"])
    args = parser.parse_args()
    verify_source()
    if args.output:
        verify_output(args.output, args.base)

"""Verify the exact reviewed Pages snapshot without local-only source images."""

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

from check_publication import IDS, ROOT, require, scan, verify_output

BASE = "/gcs-farmhouse-concept/"


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_release(artifact, manifest, digest):
    require(re.fullmatch(r"[0-9a-f]{64}", digest) and sha256(manifest) == digest,
            "Release manifest differs from the approved digest")
    data = json.loads(manifest.read_text(encoding="utf-8"))
    require(data["base"] == BASE and data["mode"] == "concept", "Expected a project-path concept release")
    assets = data["illustrations"]
    require(len(assets) == len(IDS) and {row["id"] for row in assets} == IDS
            and all(row["classification"] == "illustrative" for row in assets),
            "Unexpected illustrative asset inventory")
    paths = sorted(artifact.rglob("*"))
    require(artifact.is_dir() and not artifact.is_symlink() and not any(path.is_symlink() for path in paths),
            "Release artifact must be a regular directory without symlinks")
    files = {path.relative_to(artifact).as_posix(): path for path in paths if path.is_file()}
    expected = data["files"]
    require(set(expected) == set(files), "Release file set differs from the reviewed manifest")
    for name, path in files.items():
        require(sha256(path) == expected[name], f"Release checksum mismatch: {name}")
    verify_output(artifact, BASE, authorized_stems={row["stem"] for row in assets})
    print(f"Verified {len(files)} files against the reviewed manifest SHA-256.")


def scan_repository(artifact):
    names = subprocess.check_output(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=ROOT
    ).decode("utf-8").split("\0")
    snapshot = artifact.resolve()
    for name in set(filter(None, names)):
        path = ROOT / name
        require(not path.is_symlink(), f"Git-visible symlink: {name}")
        if path.resolve().is_relative_to(snapshot):
            continue
        require(not name.startswith((".review/", "dist/")) and path.suffix.lower()
                not in {".png", ".jpg", ".jpeg", ".webp", ".avif", ".zip", ".pdf", ".docx"}
                and not path.name.startswith(".env"), f"Restricted Git-visible file: {name}")
        scan(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--artifact", type=Path, required=True)
    parser.add_argument("--digest", required=True)
    args = parser.parse_args()
    verify_release(args.artifact, args.manifest, args.digest)
    scan_repository(args.artifact)

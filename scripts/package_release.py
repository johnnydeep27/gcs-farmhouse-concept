"""Copy a verified project-path build into a new local review directory."""

import argparse
import json
import shutil
from pathlib import Path

from check_publication import ORIGINALS, ROOT, require, verify_output, verify_source
from check_release import BASE, sha256, verify_release


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="New directory under the ignored .review area")
    args = parser.parse_args()
    output = args.output.resolve()
    require(output.is_relative_to(ROOT / ".review") and not output.exists(),
            "Choose a new directory under .review")
    build = ROOT / "dist"
    verify_source()
    verify_output(build, BASE)
    require(not any(path.is_symlink() for path in build.rglob("*")), "Symlink in the project-path build")
    usage = json.loads((ROOT / "src/data/asset-usage.json").read_text(encoding="utf-8"))
    masters = json.loads((ORIGINALS / "asset-manifest.json").read_text(encoding="utf-8"))
    snapshot = output / "release-candidate"
    shutil.copytree(build, snapshot)
    manifest = output / "release-manifest.json"
    manifest.write_bytes((json.dumps({
        "mode": "concept",
        "base": BASE,
        "illustrations": [{
            "id": row["id"],
            "stem": Path(row["filename"]).stem,
            "classification": "illustrative",
            "creator": "ChatGPT image generation",
            "usage": usage[row["id"]][0],
            "alt": usage[row["id"]][1],
        } for row in masters],
        "files": {path.relative_to(snapshot).as_posix(): sha256(path)
                  for path in sorted(snapshot.rglob("*")) if path.is_file()},
    }, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    digest = sha256(manifest)
    verify_release(snapshot, manifest, digest)
    print(f"Candidate manifest SHA-256 {digest}")

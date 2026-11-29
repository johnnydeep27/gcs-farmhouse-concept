"""Exercise positive and negative publication fixtures using the built concept."""

import argparse
from pathlib import Path
import shutil
import tempfile
from check_publication import verify_output

parser = argparse.ArgumentParser()
parser.add_argument("--base", default="/", choices=["/", "/gcs-farmhouse-concept/"])
base = parser.parse_args().base
verify_output(Path("dist"), base)
with tempfile.TemporaryDirectory() as temporary:
    output = Path(temporary) / "dist"
    shutil.copytree("dist", output)
    home = output / "index.html"
    original = home.read_text(encoding="utf-8")
    cases = [
        ("index, follow", original.replace("noindex, follow", "index, follow"), "robots directive"),
        ("undisclosed image", original.replace("Illustrative imagery", "Image", 1), "image disclosure"),
        ("broken fragment", original.replace("#main", "#not-a-section", 1), "Broken fragment"),
        ("inquiry form", original.replace("</main>", "<form></form></main>"), "Restricted markup"),
        ("external image", original.replace("</main>", '<a href="https://example.com/booking">Book</a></main>'), "external URL"),
    ]
    for label, mutated, reason in cases:
        assert mutated != original, label
        home.write_text(mutated, encoding="utf-8")
        try:
            verify_output(output, base)
        except ValueError as error:
            assert reason in str(error), (label, error)
        else:
            raise AssertionError(label + " was accepted")
    home.write_text(original, encoding="utf-8")
    for name, reason in [("raw.png", "Unexpected artifact"), ("extra.html", "robots directive"),
                         ("_astro/unapproved.webp", "Unapproved derivative")]:
        path = output / name
        path.write_bytes(b"fixture")
        try:
            verify_output(output, base)
        except ValueError as error:
            assert reason in str(error), (name, error)
        else:
            raise AssertionError(name + " was accepted")
        path.unlink()
print("One positive artifact and eight rejection fixtures passed.")

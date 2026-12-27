"""Puts a short mark of each file's content behind its name in index.html, so that a browser never mixes old and new files.
Run by tools/build.py. After changing only app.js, core.js or style.css, run it alone: python tools/stamp.py"""
import hashlib, re
from pathlib import Path
HOME = Path(__file__).parent.parent

def stamp():
    page = (HOME / "index.html").read_text(encoding="utf-8")
    for name in ("style.css", "days.js", "core.js", "app.js"):
        mark = hashlib.sha1((HOME / name).read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:8]
        page, found = re.subn(rf'"{re.escape(name)}(\?v=\w+)?"', f'"{name}?v={mark}"', page); assert found == 1, name
    (HOME / "index.html").write_text(page, encoding="utf-8", newline="\n")

if __name__ == "__main__": stamp()

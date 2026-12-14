"""Build the unsigned Firefox package using the v2.1.0 release assets."""
import hashlib
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
CHROME_SHA = "0f20c837442f1a7935773a49387f98c37d2f3e25f8891bbacd144bebb1638280"
OVERRIDES = {"manifest.json", "ai/engine.html", "ai/engine.js", "background.js", "사용안내.txt"}


def emit(out, name, data):
    if name == "ai/vocab.json":
        vocab = json.loads(data)
        for i in range(4):
            part = vocab[len(vocab)*i//4:len(vocab)*(i+1)//4]
            out.writestr(f"ai/vocab{i}.json", json.dumps(part, ensure_ascii=False, separators=(",", ":")))
    elif name.endswith(".onnx"):
        step = 32 * 1024 * 1024
        parts = []
        for i in range(0, len(data), step):
            filename = f"{name}.part{i//step}"
            out.writestr(filename, data[i:i+step])
            parts.append(filename[3:])
        out.writestr(name+".json", json.dumps(dict(parts=parts, length=len(data))))
    else:
        out.writestr(name, data)


def build(source, target):
    if hashlib.sha256(source.read_bytes()).hexdigest() != CHROME_SHA:
        raise SystemExit("Expected the official DoomGuard-Chrome-2.1.0.zip")
    with ZipFile(source) as chrome, ZipFile(target, "x", ZIP_DEFLATED, compresslevel=3) as out:
        for entry in chrome.namelist():
            name = entry[len("DoomGuard/"):]
            data = chrome.read(entry)
            if name in OVERRIDES:
                data = (ROOT / name).read_bytes().replace(b"\r\n", b"\n")
                # The last three lines of the submitted guide use Windows line endings.
                if name.endswith(".txt"):
                    lines = data.splitlines(True)
                    data = b"".join(lines[:-3]) + b"".join(lines[-3:]).replace(b"\n", b"\r\n")
            emit(out, name, data)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("python firefox/build.py Chrome.zip Firefox-unsigned.zip")
    build(Path(sys.argv[1]), Path(sys.argv[2]))


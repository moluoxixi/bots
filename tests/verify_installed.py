"""Read-only comparison of a template and a real Orca SOUL.md selected by the operator.
This cannot establish the path's provenance or prove agent behavior. Never writes either file.
"""
import argparse
import hashlib
from pathlib import Path

def normalized(path):
    return path.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n").encode("utf-8")

def compare(template, installed):
    template, installed = Path(template), Path(installed)
    if template.name != "SOUL.md" or installed.name != "SOUL.md":
        raise ValueError("Both inputs must be SOUL.md files")
    if template.resolve() == installed.resolve():
        raise ValueError("Template and installed path must be distinct")
    a, b = normalized(template), normalized(installed)
    if not a.strip() or not b.strip():
        raise ValueError("Empty Soul")
    return a == b, hashlib.sha256(a).hexdigest(), hashlib.sha256(b).hexdigest()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("template", type=Path)
    p.add_argument("installed", type=Path)
    args = p.parse_args()
    try:
        ok, a, b = compare(args.template, args.installed)
    except (OSError, UnicodeError, ValueError) as e:
        p.exit(2, f"ERROR: {e}\n")
    print(f"template_sha256={a}\ninstalled_sha256={b}")
    print("MATCH (content only; actual Orca provenance/session behavior unverified)" if ok else "MISMATCH")
    return 0 if ok else 1

if __name__ == "__main__":
    raise SystemExit(main())

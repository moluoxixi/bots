"""Offline repository lint; no Orca runtime is invoked."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = {
    "product": [
        "product-manager",
        "business-analyst",
        "competitor-analyst"
    ],
    "design": [
        "ui-ux"
    ],
    "engineering": [
        "architect",
        "frontend",
        "backend",
        "mobile"
    ],
    "quality": [
        "code-reviewer",
        "tester",
        "ui-reviewer",
        "performance"
    ],
    "operations": [
        "devops",
        "security",
        "release-manager",
        "incident-responder",
        "technical-support"
    ],
    "management": [
        "project-manager",
        "bot-admin"
    ],
    "research": [
        "technical-researcher",
        "knowledge-manager",
        "technical-writer",
        "data-analyst"
    ]
}
MARKER = "## 共同工作约定\n"
HEADS = ["身份与目标", "专业工作方式", "职责边界", "交付标准", "共同工作约定"]
DOC_HEADS = ["安装与使用", "能力与工具", "正向任务", "反向验收", "证据与可选自动化"]
EXTERNAL = re.compile(r"(?i)\b(?:https?|ftp|file|git|ssh)://|git@[^\s:]+:|\]\(\s*//")
LOOPBACK = re.compile(r"(?i)\b(?:https?|ftp|file|git|ssh)://(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?")
SECRET = re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[A-Z0-9]{16})\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")
PRIVATE = {"memory.md", "memory", "bot.json", ".env", "credentials", "credentials.json", "secrets.json", "session.json", "sessions", "chats", "automations.json", "connectors.json"}

def validate(root=ROOT):
    root = Path(root).resolve()
    errors = []
    def read(p):
        try:
            return p.read_text(encoding="utf-8")
        except (OSError, UnicodeError) as e:
            errors.append(f"{p.relative_to(root)}: {e}")
            return ""
    shared = read(root / "shared/working-agreement.md")
    common = shared.split(MARKER, 1)[1].strip() if MARKER in shared else ""
    if not common:
        errors.append("missing shared working agreement")
    index = read(root / "it/README.md")
    expected = {(c, r) for c, rs in REQUIRED.items() for r in rs}
    actual = set()
    bodies = set()
    souls = sorted((root / "it").rglob("SOUL.md"))
    def sections(content, required, rel):
        heads = re.findall(r"^## (.+)$", content, re.M)
        if heads != required:
            errors.append(f"{rel}: section mismatch")
        chunks = re.split(r"^## .+$", content, flags=re.M)[1:]
        for head, chunk in zip(heads, chunks):
            if len(chunk.strip()) < 15:
                errors.append(f"{rel}: empty or too short section {head}")
    for p in souls:
        rel = p.relative_to(root)
        if len(rel.parts) != 4:
            errors.append(f"{rel}: invalid path")
            continue
        _, cat, role, _ = rel.parts
        actual.add((cat, role))
        soul, doc = read(p), read(p.with_name("README.md"))
        sections(soul, HEADS, rel)
        sections(doc, DOC_HEADS, rel.with_name("README.md"))
        if not soul.startswith("# ") or soul.split("\n", 1)[0] != doc.split("\n", 1)[0]:
            errors.append(f"{rel}: title mismatch")
        if not common or MARKER not in soul or soul.split(MARKER, 1)[1].strip() != common:
            errors.append(f"{rel}: shared agreement drift")
        body = "\n".join(soul.split(MARKER, 1)[0].splitlines()[1:]).strip()
        if body in bodies:
            errors.append(f"{rel}: duplicate role content")
        bodies.add(body)
        if len(re.findall(r"^\d+\. ", soul, re.M)) < 4:
            errors.append(f"{rel}: insufficient professional steps")
        if f"({cat}/{role}/README.md)" not in index:
            errors.append(f"{rel}: missing index entry")
        if "可观察的通过条件" not in doc:
            errors.append(f"{rel}: missing observable acceptance condition")
    if actual != expected:
        errors.append(f"role manifest mismatch: missing {expected - actual}, extra {actual - expected}")
    for p in root.rglob("*"):
        rel = p.relative_to(root)
        if any(part in {".git", "__pycache__", ".local-evidence"} for part in rel.parts):
            continue
        if p.is_symlink():
            errors.append(f"{rel}: symlink forbidden")
            continue
        if p.name.lower() in PRIVATE or p.name.lower().startswith(".env.") or p.suffix.lower() in {".sqlite", ".sqlite3", ".db", ".pem", ".key"}:
            errors.append(f"{rel}: private runtime file")
        if not p.is_file() or p.suffix.lower() not in {".md", ".json", ".yml", ".yaml", ".toml", ".mjs"}:
            continue
        body = read(p)
        if EXTERNAL.search(LOOPBACK.sub("", body)):
            errors.append(f"{rel}: external link forbidden")
        if SECRET.search(body):
            errors.append(f"{rel}: possible secret")
        if p.suffix.lower() == ".md":
            for dest in re.findall(r"!?(?:\[[^\]\n]+\])\(([^)\n]+)\)", body):
                dest = dest.split("#", 1)[0].strip()
                if dest:
                    resolved = (p.parent / dest).resolve()
                    if not resolved.is_relative_to(root) or not resolved.exists():
                        errors.append(f"{rel}: broken or escaping link {dest}")
    return errors, len(souls)

if __name__ == "__main__":
    errors, count = validate(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print(f"PASS: {count} IT templates (offline only)")

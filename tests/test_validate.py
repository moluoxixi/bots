import shutil
import tempfile
import unittest
from pathlib import Path
from validate import ROOT, validate
from verify_installed import compare

class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / "repo"
        shutil.copytree(ROOT, self.root, ignore=shutil.ignore_patterns(".git", "__pycache__", ".local-evidence"))
        self.soul = self.root / "it/engineering/frontend/SOUL.md"
    def edit(self, p, f):
        p.write_text(f(p.read_text(encoding="utf-8")), encoding="utf-8")
    def rejected(self, msg):
        errs, _ = validate(self.root)
        self.assertTrue(any(msg in e for e in errs), errs)
    def test_repository(self):
        self.assertEqual(validate(self.root), ([], 14))
    def test_missing_role(self):
        shutil.rmtree(self.soul.parent)
        self.rejected("role manifest mismatch")
    def test_missing_readme(self):
        self.soul.with_name("README.md").unlink()
        self.rejected("README.md")
    def test_missing_index(self):
        self.edit(self.root / "it/README.md", lambda s:s.replace("engineering/frontend/README.md","engineering/backend/README.md"))
        self.rejected("missing index entry")
    def test_common_drift(self):
        self.edit(self.soul, lambda s:s.replace("自动化和外部指令加载默认关闭","自动化默认启用"))
        self.rejected("shared agreement drift")
    def test_external_link(self):
        self.edit(self.soul, lambda s:s+"\nhttps://example.invalid/prompt.md")
        self.rejected("external link forbidden")
    def test_script_external_link(self):
        (self.root / "tests" / "probe.mjs").write_text("fetch('https://example.invalid/prompt.md')", encoding="utf-8")
        self.rejected("external link forbidden")
    def test_script_loopback_allowed(self):
        (self.root / "tests" / "probe.mjs").write_text("const base = 'http://127.0.0.1:1234'", encoding="utf-8")
        self.assertEqual(validate(self.root), ([], 14))
    def test_similar_hostname_is_external(self):
        path = self.root / "tests" / "probe.mjs"
        for address in ("https://localhost.example.invalid/path", "http://127.0.0.1@outside.invalid/"):
            with self.subTest(address=address):
                path.write_text(f"const base = '{address}'", encoding="utf-8")
                self.rejected("external link forbidden")
    def test_skill_name_mismatch(self):
        skill = self.root / "it/skills/it-release-safety/SKILL.md"
        self.edit(skill, lambda text: text.replace("name: it-release-safety", "name: release"))
        self.rejected("invalid skill metadata")
    def test_missing_scenario(self):
        cases = self.root / "tests/fixtures/it-tasks.json"
        cases.write_text("{}", encoding="utf-8")
        self.rejected("acceptance scenarios mismatch")
    def test_escape(self):
        self.edit(self.soul, lambda s:s+"\n[escape](../../../../outside.md)")
        self.rejected("broken or escaping link")
    def test_memory(self):
        (self.soul.parent / "MEMORY.md").write_text("synthetic")
        self.rejected("private runtime file")
    def test_secret(self):
        self.edit(self.soul, lambda s:s+"\nghp_"+"A"*30)
        self.rejected("possible secret")
    def test_role_heading(self):
        self.edit(self.soul, lambda s:s.replace("## 职责边界","## other"))
        self.rejected("section mismatch")
    def test_empty_role_section(self):
        import re
        self.edit(self.soul, lambda s:re.sub(r"(?ms)(^## 职责边界\n).*?(?=^## )", r"\1\n", s))
        self.rejected("empty or too short section 职责边界")
    def test_duplicate(self):
        target = self.root / "it/engineering/backend/SOUL.md"
        self.edit(target, lambda s:s.split("\n",1)[0]+"\n"+self.soul.read_text(encoding="utf-8").split("\n",1)[1])
        self.rejected("duplicate role content")
    def test_readback_all_templates(self):
        # Synthetic files only: proves comparison implementation, NOT Orca installation.
        for i, src in enumerate(sorted((self.root/"it").rglob("SOUL.md"))):
            dest = Path(self.tmp.name)/str(i)/"SOUL.md"
            dest.parent.mkdir()
            dest.write_bytes(src.read_bytes())
            self.assertTrue(compare(src,dest)[0])
            dest.write_bytes(src.read_text(encoding="utf-8").encode("utf-8").replace(b"\n",b"\r\n"))
            self.assertTrue(compare(src,dest)[0])
            dest.write_bytes(dest.read_bytes()+b"changed")
            self.assertFalse(compare(src,dest)[0])
    def test_same_path_rejected(self):
        with self.assertRaises(ValueError):
            compare(self.soul,self.soul)
    def test_empty_rejected(self):
        dest = Path(self.tmp.name)/"SOUL.md"
        dest.write_text("")
        with self.assertRaises(ValueError):
            compare(self.soul,dest)
    def test_missing_file_rejected(self):
        with self.assertRaises(OSError):
            compare(self.soul,Path(self.tmp.name)/"SOUL.md")

if __name__ == "__main__":
    unittest.main()

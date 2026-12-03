import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile


ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("glass_ui_regression", ROOT / "scripts/performance/run-glass-ui-regression.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class BundleProvenanceTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.android = self.root / "android"
        self.package = self.root / "package"
        source = self.package / "src/index.ts"
        source.parent.mkdir(parents=True)
        source.write_bytes(b"export const version = 1;\r\n")
        bundle = self.android / "app/build/generated/assets/createBundleReleaseJsAndAssets/index.android.bundle"
        bundle.parent.mkdir(parents=True)
        bundle.write_bytes(b"current Hermes bundle")
        self.map = self.android / "app/build/generated/sourcemaps/react/release/index.android.bundle.map"
        self.map.parent.mkdir(parents=True)
        self.write_map("/app/project/react-native-liquid-glass/src/index.ts", "export const version = 1;\n")
        self.apk = self.root / "app.apk"
        self.write_apk(b"current Hermes bundle")

    def write_map(self, name, content):
        self.map.write_text(json.dumps({"sources": [name], "sourcesContent": [content]}), encoding="utf-8")

    def write_apk(self, content):
        with zipfile.ZipFile(self.apk, "w") as archive:
            archive.writestr("assets/index.android.bundle", content)

    def test_current_bundle_accepts_normalized_newlines(self):
        proof = MODULE.verify_bundle(self.apk, self.android, self.package)
        self.assertEqual(proof["verified_package_modules"], ["src/index.ts"])

    def test_rejects_old_packaged_js(self):
        self.write_map("/app/project/react-native-liquid-glass/src/index.ts", "old source")
        with self.assertRaisesRegex(RuntimeError, "Stale packaged JS"):
            MODULE.verify_bundle(self.apk, self.android, self.package)

    def test_rejects_old_apk_bundle(self):
        self.write_apk(b"old Hermes bundle")
        with self.assertRaisesRegex(RuntimeError, "APK bundle differs"):
            MODULE.verify_bundle(self.apk, self.android, self.package)

    def test_rejects_missing_component_sources(self):
        self.write_map("/app/other/index.ts", "other source")
        with self.assertRaisesRegex(RuntimeError, "No component package modules"):
            MODULE.verify_bundle(self.apk, self.android, self.package)

    def test_rejects_source_traversal(self):
        self.write_map("/app/project/react-native-liquid-glass/../outside.ts", "outside")
        with self.assertRaisesRegex(RuntimeError, "Invalid package source path"):
            MODULE.verify_bundle(self.apk, self.android, self.package)

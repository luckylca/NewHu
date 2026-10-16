"""Regress the strict, *synthetic-only* post-touch inertia evidence gate."""
import importlib.util
import pathlib
import unittest


MODULE_PATH = pathlib.Path(__file__).resolve().parents[2] / "scripts/performance/analyze-posttouch-windows.py"
spec = importlib.util.spec_from_file_location("posttouch", MODULE_PATH)
posttouch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(posttouch)


class SustainedInertiaEvidenceTests(unittest.TestCase):
    def test_valid_steady_scroll(self):
        self.assertTrue(posttouch.valid_continuous_inertia(180, 770, 2449, 197))
        self.assertTrue(posttouch.valid_continuous_inertia(81, 106, 803, 99))

    def test_reject_delayed_isolated_change(self):
        # Real R8 trace: apparent p95 35.33ms but only five offset updates.
        self.assertFalse(posttouch.valid_continuous_inertia(5, 256, 2983, 36))

    def test_reject_boundary_stop(self):
        self.assertFalse(posttouch.valid_continuous_inertia(0, 0, 0, 0))

    def test_independent_criteria(self):
        self.assertFalse(posttouch.valid_continuous_inertia(19, 770, 2449, 197))
        self.assertFalse(posttouch.valid_continuous_inertia(180, 59, 2449, 197))
        self.assertFalse(posttouch.valid_continuous_inertia(180, 770, 349, 197))
        self.assertFalse(posttouch.valid_continuous_inertia(180, 770, 2449, 29))


if __name__ == "__main__":
    unittest.main()

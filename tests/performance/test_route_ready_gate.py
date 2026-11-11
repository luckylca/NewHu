"""Regress native route identity used to gate Release performance traces."""
import importlib.util
import pathlib
import unittest

SCRIPT = pathlib.Path(__file__).resolve().parents[2] / "scripts/performance/assert-route-ready.py"
spec = importlib.util.spec_from_file_location("native_route", SCRIPT)
native_route = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native_route)


def ui_node(text="", resource_id=""):
    return f'<node text="{text}" content-desc="" resource-id="{resource_id}" />'


def ui_xml(*nodes):
    return '<hierarchy rotation="0">' + ''.join(nodes) + '</hierarchy>'


class NativeRouteEvidenceTests(unittest.TestCase):
    def test_home_search_or_guest_feed(self):
        for s in ("搜索知乎内容", "知乎推荐"):
            self.assertTrue(native_route.route_visible(ui_xml(ui_node(s)), "home")[0])

    def test_home_rejects_settings_even_with_old_home_title(self):
        mixed = ui_xml(ui_node("知乎推荐"), ui_node(resource_id="app:id/settings-scroll"))
        self.assertFalse(native_route.route_visible(mixed, "home")[0])

    def test_settings_and_theme_require_native_test_ids(self):
        settings = ui_xml(ui_node(resource_id="app:id/settings-scroll"))
        theme = ui_xml(ui_node(resource_id="app:id/theme-settings"))
        self.assertTrue(native_route.route_visible(settings, "settings")[0])
        self.assertFalse(native_route.route_visible(settings, "themeSet")[0])
        self.assertTrue(native_route.route_visible(theme, "themeSet")[0])
        self.assertFalse(native_route.route_visible(theme, "settings")[0])

    def test_empty_tree_does_not_pass_known_route(self):
        for page in ("home", "settings", "themeSet"):
            self.assertFalse(native_route.route_visible(ui_xml(), page)[0])

    def test_unverified_routes_never_count_as_confirmed(self):
        verified, reason = native_route.route_visible(ui_xml(ui_node("Irrelevant")), "question")
        self.assertFalse(verified)
        self.assertEqual(reason, "no-native-route-marker-defined")

    def test_malformed_xml_rejected_by_parser(self):
        with self.assertRaises(Exception):
            native_route.route_visible("<not-xml", "settings")


if __name__ == "__main__":
    unittest.main()

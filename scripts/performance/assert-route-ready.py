#!/usr/bin/env python3
"""Require the *visible* native route before collecting Perfetto page traces.

An Activity 'Status: ok' only means the Intent was delivered. Expo Router may
restore a different route after a cold deep link, so checking the URI or
scrollY alone can misattribute Settings frames to Home.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def route_visible(xml: str, page: str) -> tuple[bool, str]:
    root = ET.fromstring(xml)
    nodes = list(root.iter("node"))
    ids = [node.attrib.get("resource-id", "") for node in nodes]
    descriptions = [
        " ".join((node.attrib.get("text", ""), node.attrib.get("content-desc", "")))
        for node in nodes
    ]
    if page == "home":
        if any("搜索知乎内容" in s or "知乎推荐" in s for s in descriptions) and not any(
            "settings-scroll" in res for res in ids
        ):
            return True, "visible-home-search-or-guest-feed"
        return False, "home-search-and-guest-feed-not-visible"
    if page == "settings":
        ok = any("settings-scroll" in res for res in ids)
        return ok, "settings-scroll-found" if ok else "settings-scroll-not-visible"
    if page == "themeSet":
        ok = any("theme-settings" in res for res in ids)
        return ok, "theme-settings-found" if ok else "theme-settings-not-visible"
    return False, "no-native-route-marker-defined"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serial", required=True)
    parser.add_argument("--page", required=True)
    parser.add_argument("--adb", default="adb")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    # This is a query, not a click. It neither changes user data nor navigates.
    dump = subprocess.run(
        [args.adb, "-s", args.serial, "shell", "uiautomator", "dump", "/sdcard/newhu-performance-route.xml"],
        capture_output=True, text=True, timeout=35,
    )
    if dump.returncode:
        raise SystemExit("Cannot obtain Android UI tree: " + dump.stderr[:300])
    result = subprocess.run(
        [args.adb, "-s", args.serial, "exec-out", "cat", "/sdcard/newhu-performance-route.xml"],
        capture_output=True, timeout=30, check=True,
    )
    try:
        found, why = route_visible(result.stdout.decode("utf-8"), args.page)
    except (ET.ParseError, UnicodeError) as exc:
        found, why = False, f"native-tree-invalid: {type(exc).__name__}"
    evidence = {
        "expected_page": args.page,
        "visible_page_confirmed": found,
        "reason": why,
        "method": "Android uiautomator XML resource-id and accessibility text",
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(evidence, ensure_ascii=False))
    if not found:
        raise SystemExit(f"wrong route for trace: requested {args.page}; {why}")


if __name__ == "__main__":
    main()

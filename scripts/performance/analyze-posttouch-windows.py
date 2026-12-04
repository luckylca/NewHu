#!/usr/bin/env python3
"""Correlate synthetic swipe input with native offset and present updates after ACTION_UP."""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path


ACTIVITY_PREFIX = "TX - com.anonymous.NewHu/com.anonymous.NewHu.MainActivity"

# A solitary scrollY counter update is not evidence of a genuine inertial
# animation. Native content restoration, remount and boundary bounce can all
# produce one or several isolated changes long after ACTION_UP.
MIN_SUSTAINED_OFFSET_CHANGES = 20
MIN_SUSTAINED_OFFSET_SPAN_PX = 60
MIN_SUSTAINED_DURATION_MS = 350
MIN_SUSTAINED_ACTIVITY_FRAMES = 30


def valid_continuous_inertia(changed_samples, offset_span_px, duration_ms, frames):
    """Conservative evidence gate; not proof of physical-finger input."""
    return (
        changed_samples >= MIN_SUSTAINED_OFFSET_CHANGES
        and offset_span_px >= MIN_SUSTAINED_OFFSET_SPAN_PX
        and duration_ms >= MIN_SUSTAINED_DURATION_MS
        and frames >= MIN_SUSTAINED_ACTIVITY_FRAMES
    )


def read_csv(path):
    with path.open(newline="") as stream:
        return list(csv.DictReader(stream))


def percentile(values, q):
    if not values:
        return None
    ordered = sorted(values)
    return ordered[max(0, min(len(ordered) - 1, round((len(ordered) - 1) * q)))]


def stats(values):
    return {
        "count": len(values),
        "p50_ms": percentile(values, 0.50),
        "p90_ms": percentile(values, 0.90),
        "p95_ms": percentile(values, 0.95),
        "p99_ms": percentile(values, 0.99),
        "max_ms": max(values) if values else None,
        "over_8_33ms": sum(value > 8.333 for value in values),
        "over_16_67ms": sum(value > 16.667 for value in values),
        "over_50ms": sum(value > 50 for value in values),
    }


def intervals(rows):
    timestamps = sorted({int(row["ts"]) for row in rows if row.get("ts", "").isdigit()})
    return [(right - left) / 1e6 for left, right in zip(timestamps, timestamps[1:]) if right > left]


def in_window(rows, start_ns, end_ns):
    return [row for row in rows if row.get("ts", "").isdigit()
            and start_ns <= int(row["ts"]) < end_ns]


def main():
    if len(sys.argv) != 2:
        raise SystemExit("usage: analyze-posttouch-windows.py RUN_DIR")
    run_dir = Path(sys.argv[1]).resolve()
    gestures = read_csv(run_dir / "gestures.csv")
    fabrics = read_csv(run_dir / "fabric-main-slices.csv")
    inputs = read_csv(run_dir / "input-dispatch-slices.csv")
    frames = read_csv(run_dir / "actual-frame-timeline.csv")
    glass_slices = read_csv(run_dir / "liquid-glass-main-slices.csv")
    counters = read_csv(run_dir / "liquid-glass-counters.csv")
    thread_timeline = read_csv(run_dir / "app-thread-timeline.csv")

    # Each mounted Provider has its own counter namespace, so a remounted
    # provider can win by sample count while belonging to a different list.
    # Prefer the actual Android scroll target with the greatest observed
    # offset (ThemeSet's main ScrollView has the largest range); fall back to
    # the provider-level View.scrollY track when no target is instrumented.
    scroll_tracks = defaultdict(list)
    target_scroll_tracks = defaultdict(list)
    range_tracks = defaultdict(list)
    for row in counters:
        name = row.get("name", "")
        if re.fullmatch(r"LiquidGlass\.[^.]+\.scrollY", name) and row.get("ts", "").isdigit():
            scroll_tracks[name].append(row)
        if re.fullmatch(r"LiquidGlass\.[^.]+\.scrollTarget\d+\.[^.]+\.scrollY", name) and row.get("ts", "").isdigit():
            target_scroll_tracks[name].append(row)
        if re.fullmatch(r"LiquidGlass\.[^.]+\.scrollRangeY", name) and row.get("ts", "").isdigit():
            range_tracks[name].append(row)
    if target_scroll_tracks:
        scroll_track_name = max(
            target_scroll_tracks,
            key=lambda name: (max(float(row["value"]) for row in target_scroll_tracks[name]), len(target_scroll_tracks[name])),
        )
        scroll_rows = sorted(target_scroll_tracks[scroll_track_name], key=lambda row: int(row["ts"]))
    else:
        scroll_track_name = max(scroll_tracks, key=lambda name: len(scroll_tracks[name]), default=None)
        scroll_rows = sorted(scroll_tracks.get(scroll_track_name, []), key=lambda row: int(row["ts"]))
    range_track_name = max(range_tracks, key=lambda name: len(range_tracks[name]), default=None)
    range_rows = sorted(range_tracks.get(range_track_name, []), key=lambda row: int(row["ts"]))
    state_track_suffixes = (
        "scrollActive", "consumerRefreshPending", "sourceRecordCauseCount",
        "sourceRecordRequestIssued", "vtoTrackedMovement", "vtoConsumerCount",
        "vtoExternalScrollActive", "consumerInvalidateCount",
    )
    state_tracks = {}
    for suffix in state_track_suffixes:
        candidates = defaultdict(list)
        for row in counters:
            if row.get("name", "").endswith("." + suffix) and row.get("ts", "").isdigit():
                candidates[row["name"]].append(row)
        state_tracks[suffix] = max(candidates, key=lambda name: len(candidates[name]), default=None)

    def summarize_counter_state(name, start_ns, end_ns):
        if not name:
            return None
        rows = [row for row in counters if row.get("name") == name and row.get("ts", "").isdigit()
                and start_ns <= int(row["ts"]) < end_ns]
        values = [float(row["value"]) for row in rows]
        transitions = sum(left != right for left, right in zip(values, values[1:]))
        return {
            "samples": len(rows),
            "distinct_values": sorted(set(values)),
            "transitions": transitions,
            "min": min(values) if values else None,
            "max": max(values) if values else None,
        }

    def summarize_thread_state(start_ns, end_ns):
        selected = [row for row in thread_timeline if row.get("ts", "").isdigit()
                    and row.get("dur", "").isdigit()
                    and start_ns <= int(row["ts"]) < end_ns]
        grouped = defaultdict(list)
        for row in selected:
            grouped[(row.get("tid", ""), row.get("thread", ""), row.get("state", ""))].append(int(row["dur"]) / 1e6)
        result = defaultdict(dict)
        for (tid, thread, state), durations in grouped.items():
            result[f"{thread}[tid={tid}]"][state] = {
                "slices": len(durations),
                "total_ms": round(sum(durations), 3),
                "max_ms": round(max(durations), 3),
            }
        return dict(result)

    def counter_values(rows, start_ns, end_ns):
        return [row for row in rows if start_ns <= int(row["ts"]) < end_ns]

    def counter_window(rows, start_ns, end_ns):
        selected = counter_values(rows, start_ns, end_ns)
        before = [row for row in rows if int(row["ts"]) < start_ns]
        values = [int(float(row["value"])) for row in selected]
        previous = int(float(before[-1]["value"])) if before else (values[0] if values else None)
        changes = []
        for row, value in zip(selected, values):
            if previous is not None and value != previous:
                changes.append((int(row["ts"]), value))
            previous = value
        return selected, values, changes

    def frame_rows(start_ns, end_ns):
        return [row for row in frames if (row.get("layer_name") or "").startswith(ACTIVITY_PREFIX)
                and row.get("ts", "").isdigit() and start_ns <= int(row["ts"]) < end_ns]

    def event_counts(rows):
        counts = Counter()
        durations = defaultdict(list)
        for row in rows:
            name = row.get("name", "")
            # Normalize the generated trace track prefix and retain the actual
            # operation name (for example LiquidGlass#Provider.dispatchDraw).
            counts[name] += 1
            if row.get("dur", "").isdigit():
                durations[name].append(int(row["dur"]) / 1e6)
        return {name: {"count": count, "duration_ms": stats(durations[name])}
                for name, count in counts.items()}

    windows = []
    for index, gesture in enumerate(gestures):
        if not gesture.get("uptime_after"):
            continue
        release_ns = round(float(gesture["uptime_after"]) * 1e9)
        next_start_ns = (round(float(gestures[index + 1]["uptime_before"]) * 1e9)
                         if index + 1 < len(gestures) else None)
        requested_end_ns = release_ns + round(float(gesture.get("post_touch_wait_ms", 0) or 0) * 1e6)
        end_ns = min(requested_end_ns, next_start_ns) if next_start_ns else requested_end_ns
        input_start_ns = round(float(gesture["uptime_before"]) * 1e9)
        # A route remount can replace the Provider while leaving earlier
        # providers' counters in the same trace. Choose the target that
        # actually moved during this gesture window, preferring the deepest
        # observed list range when activity ties.
        gesture_track_name = scroll_track_name
        gesture_scroll_rows = scroll_rows
        if target_scroll_tracks:
            active_candidates = []
            for name, rows in target_scroll_tracks.items():
                timed = sorted((row for row in rows
                                if input_start_ns <= int(row["ts"]) < end_ns),
                               key=lambda row: int(row["ts"]))
                if not timed:
                    continue
                values = [float(row["value"]) for row in timed]
                changes = sum(left != right for left, right in zip(values, values[1:]))
                total_max = max(float(row["value"]) for row in rows)
                active_candidates.append(((changes > 0, changes, total_max, len(timed)), name, timed))
            if active_candidates:
                _, gesture_track_name, gesture_scroll_rows = max(active_candidates, key=lambda item: item[0])

        in_touch_rows, in_touch_values, in_touch_changes = counter_window(gesture_scroll_rows, input_start_ns, release_ns + 1)
        post_rows, post_values, post_changes = counter_window(gesture_scroll_rows, release_ns, end_ns)
        provider_namespace = gesture_track_name.split(".scrollTarget", 1)[0] if gesture_track_name else ""
        matching_ranges = [rows for name, rows in range_tracks.items()
                           if provider_namespace and name.startswith(provider_namespace + ".")]
        selected_range_rows = max(matching_ranges, key=lambda rows: max(float(row["value"]) for row in rows), default=range_rows)
        range_window = counter_values(selected_range_rows, input_start_ns, end_ns)
        range_values = [int(float(row["value"])) for row in range_window]
        range_max = max(range_values, default=max((int(float(row["value"])) for row in selected_range_rows), default=None))
        inertia_end_ns = post_changes[-1][0] if post_changes else None
        inertia_frames = frame_rows(release_ns, inertia_end_ns + 20_000_000) if inertia_end_ns else []
        inertia_ts = sorted(int(row["ts"]) for row in inertia_frames)
        inertia_intervals = [(right - left) / 1e6 for left, right in zip(inertia_ts, inertia_ts[1:]) if right > left]
        inertia_end_with_frame_ns = inertia_end_ns + 20_000_000 if inertia_end_ns else release_ns
        offset_span_px = max(post_values) - min(post_values) if post_values else 0
        inertia_duration_ms = (inertia_end_ns - release_ns) / 1e6 if inertia_end_ns else 0.0
        sustained_inertia = valid_continuous_inertia(
            len(post_changes), offset_span_px, inertia_duration_ms, len(inertia_frames)
        )
        offset_rows = in_window(
            [row for row in fabrics if row.get("name") == "ReactScrollView.onScrollChanged"],
            release_ns,
            end_ns,
        )
        native_listener_rows = [row for row in in_window(glass_slices, release_ns, end_ns)
                                if "Coordinator.onScrollChanged" in row.get("name", "")]
        app_frames = in_window(
            [row for row in frames if (row.get("layer_name") or "").startswith(ACTIVITY_PREFIX)],
            release_ns,
            end_ns,
        )
        extra_frames = defaultdict(list)
        for row in in_window(frames, release_ns, end_ns):
            layer = row.get("layer_name") or "[unnamed layer]"
            if not layer.startswith(ACTIVITY_PREFIX):
                extra_frames[layer].append(row)
        moves = [row for row in inputs
                 if "ACTION_MOVE" in row.get("name", "")
                 and row.get("ts", "").isdigit()
                 and round(float(gesture["uptime_before"]) * 1e9) <= int(row["ts"]) <= release_ns]
        app_frame_intervals = intervals(app_frames)
        offset_intervals = intervals(offset_rows)
        windows.append({
            "index": int(gesture["index"]),
            "input": {
                "driver": gesture.get("driver"),
                "gesture_duration_ms": int(gesture.get("duration_ms", 0) or 0),
                "move_dispatches": len(moves),
                "move_dispatch_interval_ms": stats(intervals(moves)),
            },
            "post_touch_window_ms": round((end_ns - release_ns) / 1e6, 3),
            "native_scrollY_track": gesture_track_name,
            "touch_scrollY": {
                "samples": len(in_touch_rows),
                "changed_samples": len(in_touch_changes),
                "first_y": in_touch_values[0] if in_touch_values else None,
                "last_y": in_touch_values[-1] if in_touch_values else None,
                "min_y": min(in_touch_values) if in_touch_values else None,
                "max_y": max(in_touch_values) if in_touch_values else None,
                "scroll_range_y": range_max,
            },
            "post_touch_scrollY": {
                "samples": len(post_rows),
                "changed_samples": len(post_changes),
                "offset_span_px": offset_span_px,
                "first_y": post_values[0] if post_values else None,
                "last_y": post_values[-1] if post_values else None,
                "min_y": min(post_values) if post_values else None,
                "max_y": max(post_values) if post_values else None,
                "last_offset_change_ms_after_release": round((inertia_end_ns-release_ns)/1e6, 3) if inertia_end_ns else None,
            },
            "released_inertia": {
                "confirmed_by_scrollY_change": bool(post_changes),
                "valid_continuous_inertia": sustained_inertia,
                "validation_thresholds": {
                    "minimum_changed_samples": MIN_SUSTAINED_OFFSET_CHANGES,
                    "minimum_offset_span_px": MIN_SUSTAINED_OFFSET_SPAN_PX,
                    "minimum_duration_ms": MIN_SUSTAINED_DURATION_MS,
                    "minimum_activity_frames": MIN_SUSTAINED_ACTIVITY_FRAMES,
                },
                "duration_ms_to_last_scrollY_change": round((inertia_end_ns-release_ns)/1e6, 3) if inertia_end_ns else 0.0,
                "activity_layer_frames": len(inertia_frames),
                "activity_layer_frame_interval_ms": stats(inertia_intervals),
                "activity_layer_deadline_misses": sum(
                    "App Deadline Missed" in (row.get("jank_type") or "") for row in inertia_frames
                ),
                "ui_render_js_thread_states": summarize_thread_state(release_ns, inertia_end_with_frame_ns),
                "glass_event_slices": event_counts(in_window(glass_slices, release_ns, inertia_end_ns + 20_000_000)) if inertia_end_ns else {},
            },
            "glass_state_counters_after_touch": {
                suffix: summarize_counter_state(track, release_ns, end_ns)
                for suffix, track in state_tracks.items() if track
            },
            "coordinator_native_scroll_listener_callbacks": len(native_listener_rows),
            "coordinator_native_scroll_listener_duration_ms": stats([
                int(row["dur"]) / 1e6 for row in native_listener_rows if row.get("dur", "").isdigit()
            ]),
            "react_native_scroll_changed_callbacks": len(offset_rows),
            "native_scroll_offset_interval_ms": stats(offset_intervals),
            "activity_layer_frames": len(app_frames),
            "activity_layer_frame_interval_ms": stats(app_frame_intervals),
            "activity_layer_deadline_misses": sum(
                "App Deadline Missed" in (row.get("jank_type") or "") for row in app_frames
            ),
            "other_surface_layers": {
                layer: {
                    "frames": len(rows),
                    "frame_interval_ms": stats(intervals(rows)),
                    "deadline_misses": sum(
                        "App Deadline Missed" in (row.get("jank_type") or "") for row in rows
                    ),
                }
                for layer, rows in extra_frames.items()
            },
        })

    aggregate_offsets = [
        value
        for window in windows
        for value in _interval_values(
            [row for row in fabrics if row.get("name") == "ReactScrollView.onScrollChanged"],
            round(float(next(g for g in gestures if int(g["index"]) == window["index"])["uptime_after"]) * 1e9),
            round(float(next(g for g in gestures if int(g["index"]) == window["index"])["uptime_after"]) * 1e9)
            + round(window["post_touch_window_ms"] * 1e6),
        )
    ]
    result = {
        "method": "ADB synthetic ACTION_MOVE dispatch is measured only through input completion. Provider View.scrollY counters, native Coordinator.onScrollChanged slices, glass draw/record slices and Activity FrameTimeline presents are correlated on the Perfetto timestamp axis. The released-inertia window ends 20 ms after the last recorded post-ACTION_UP offset change.",
        "synthetic_input": True,
        "activity_layer_prefix": ACTIVITY_PREFIX,
        "provider_scrollY_track": scroll_track_name,
        "provider_scrollRangeY_track": range_track_name,
        "ui_render_state_source": "app-thread-timeline.csv (thread_state slices in the same Perfetto time window)",
        "post_touch_offset_interval_ms_all_windows": stats(aggregate_offsets),
        "windows": windows,
    }
    (run_dir / "post-touch-summary.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


def _interval_values(rows, start_ns, end_ns):
    return intervals(in_window(rows, start_ns, end_ns))


if __name__ == "__main__":
    main()

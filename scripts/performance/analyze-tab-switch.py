#!/usr/bin/env python3
"""Summarize Fabric work in the first 500ms after each tab's ACTION_UP.

First Activity present is not proof the destination page is already visible.
The captured video and screenshots must be checked separately.
"""
import argparse
import importlib.util
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--trace-processor', required=True)
    parser.add_argument('case', type=Path)
    args = parser.parse_args()
    module = Path(__file__).resolve().parents[2] / 'project/react-native-liquid-glass/scripts/performance/analyze-expo-perf.py'
    spec = importlib.util.spec_from_file_location('analysis', module)
    analysis = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(analysis)
    case = args.case
    manifest = json.loads((case / 'manifest.json').read_text(encoding='utf-8'))
    inputs = analysis.query(args.trace_processor, case, 'inputs', """SELECT ts,dur,name FROM slice
        WHERE name LIKE 'InputConsumer processing on %com.anonymous.NewHu%' ORDER BY ts;""")
    slices = analysis.query(args.trace_processor, case, 'mounts', """SELECT ts,dur,name FROM slice
        WHERE name='MountItemDispatcher::mountViews mountItems to execute'
        OR name LIKE 'SurfaceMountingManager::createViewUnsafe(%' ORDER BY ts;""")
    frames = analysis.query(args.trace_processor, case, 'frames', analysis.FRAME_PRESENTATIONS_SQL.replace(
        'io.github.luckylca.liquidglass.showcase.MainActivity', 'com.anonymous.NewHu.MainActivity'))
    errors = analysis.query(args.trace_processor, case, 'trace-errors',
        "SELECT name,value FROM stats WHERE severity='error' AND value>0;")
    unresolved = sum(row['present_ns'] in ('', '[NULL]') and row['present_type'] != 'Dropped Frame'
                     for row in frames)
    results = []
    for event in manifest['events']:
        # Two events (DOWN/UP) per injected tap. Refuse ambiguous input windows.
        taps = [row for row in inputs if (event['before']-.02)*1e9 <= int(row['ts']) <= event['after']*1e9]
        if len(taps) != 2:
            results.append({'target': event['target'], 'valid': False, 'input_count': len(taps)})
            continue
        start = int(taps[-1]['ts'])
        end = start + 500_000_000
        window = [row for row in slices if start <= int(row['ts']) < end]
        mounts = [float(row['dur'])/1e6 for row in window if row['name'].startswith('MountItemDispatcher')]
        presented = [row for row in frames if row['present_ns'] not in ('', '[NULL]')
                     and start <= int(row['present_ns']) < end and row['present_type'] != 'Dropped Frame']
        stamps = sorted({int(row['present_ns']) for row in presented})
        gaps = [(b-a)/1e6 for a, b in zip(stamps, stamps[1:])]
        results.append({'target': event['target'],
            'valid': manifest['valid_pid'] and not errors and not unresolved,
            'trace_errors': errors, 'unresolved_frames': unresolved,
            'created_views': sum(row['name'].startswith('SurfaceMountingManager') for row in window),
            'mount_max_ms': round(max(mounts, default=0), 3), 'mount_total_ms': round(sum(mounts), 3),
            'first_activity_present_after_input_ms': round((stamps[0]-start)/1e6, 3) if stamps else None,
            'activity_presents': len(stamps), 'present_gaps_over_12_5ms': sum(gap > 12.5 for gap in gaps),
            'max_present_gap_ms': round(max(gaps, default=0), 3),
            'deadline_miss': sum('App Deadline Missed' in row['jank_type'] for row in presented)})
    (case / 'summary.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()

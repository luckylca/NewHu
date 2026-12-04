#!/usr/bin/env python3
"""Capture six real tab selections without changing application data/settings.

The trace includes input and Fabric activity. Uptime brackets describe command
dispatch, not input-to-photon latency; use the input slices/video for that.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device', required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--package', default='com.anonymous.NewHu')
    parser.add_argument('--warm-rounds', type=int, default=0,
                        help='Visit both pages before tracing to separate warm switches from first draw')
    parser.add_argument('--source-manifest', type=Path,
                        help='Provenance of a retained APK, verified by its installed SHA-256')
    args = parser.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    adb = ['adb', '-s', args.device]

    def call(*values):
        return subprocess.check_output(adb + list(values), timeout=45)

    def shell(*values):
        return call('shell', *values).decode('utf-8').strip()

    shell('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', 'newhu:///', args.package)
    time.sleep(1)
    shell('uiautomator', 'dump', '/sdcard/tab-switch.xml')
    raw = call('exec-out', 'cat', '/sdcard/tab-switch.xml')
    (out / 'before.xml').write_bytes(raw)
    positions = {}
    for node in ET.fromstring(raw).iter('node'):
        attr = node.attrib
        if attr.get('content-desc') in ('首页', '我的'):
            x1, y1, x2, y2 = map(int, re.findall(r'\d+', attr['bounds']))
            positions[attr['content-desc']] = ((x1 + x2)//2, (y1 + y2)//2)
    if len(positions) != 2:
        raise RuntimeError('The real bottom navigation is not visible')
    shell('input', 'tap', *map(str, positions['首页']))
    time.sleep(1)
    for _ in range(args.warm_rounds):
        for label in ('我的', '首页'):
            shell('input', 'tap', *map(str, positions[label]))
            time.sleep(.7)
    installed = shell('pm', 'path', args.package).splitlines()[0].removeprefix('package:')
    manifest = {'device': args.device, 'apk_sha256': shell('sha256sum', installed).split()[0],
                'pid': shell('pidof', args.package), 'input': 'ADB taps, not physical finger',
                'display': shell('dumpsys', 'display'), 'battery': shell('dumpsys', 'battery'),
                'thermal': shell('dumpsys', 'thermalservice'), 'events': []}
    manifest['warm_rounds'] = args.warm_rounds
    if args.source_manifest:
        original = json.loads(args.source_manifest.read_text(encoding='utf-8'))
        if original['apk_sha256'] != manifest['apk_sha256']:
            raise RuntimeError('Provenance does not match installed APK')
        manifest['source_provenance'] = original
    else:
        for repo in ('.', 'project/react-native-liquid-glass'):
            manifest[repo] = {key: subprocess.check_output(['git', '-C', repo, *command], timeout=10).decode()
                             for key, command in [('head', ['rev-parse', 'HEAD']), ('dirty', ['status', '--short'])]}
        glass = Path('project/react-native-liquid-glass')
        manifest['package_sources'] = {str(path.relative_to(glass)): hashlib.sha256(path.read_bytes()).hexdigest()
            for folder in ('src', 'android/src/main', 'android-core/src/main')
            for path in (glass / folder).rglob('*') if path.is_file() and path.suffix in ('.ts', '.tsx', '.kt')}
    remote = '/data/misc/perfetto-traces/tab-switch.pftrace'
    config = f'''buffers {{ size_kb: 131072 fill_policy: DISCARD }}
duration_ms: 16000
data_sources {{ config {{ name: "linux.ftrace" ftrace_config {{
 atrace_categories: "gfx" atrace_categories: "view" atrace_categories: "input"
 atrace_categories: "app" atrace_apps: "{args.package}" buffer_size_kb: 8192
}} }} }}
data_sources {{ config {{ name: "android.surfaceflinger.frametimeline" }} }}
'''
    subprocess.run(adb + ['shell', 'perfetto', '--txt', '--background-wait', '-c', '-', '-o', remote],
                   input=config.encode(), check=True, capture_output=True, timeout=30)
    started = time.monotonic()
    video = subprocess.Popen(adb + ['shell', 'screenrecord', '--size', '612x1456', '--time-limit', '15',
                                  '/sdcard/tab-switch.mp4'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for index, label in enumerate(['我的', '首页'] * 3):
            before = float(shell('cat', '/proc/uptime').split()[0])
            shell('input', 'tap', *map(str, positions[label]))
            after = float(shell('cat', '/proc/uptime').split()[0])
            manifest['events'].append({'target': label, 'before': before, 'after': after})
            time.sleep(1)
            (out / f'{index}-{label}.png').write_bytes(call('exec-out', 'screencap', '-p'))
        while time.monotonic() - started < 16.5:
            time.sleep(.25)
        video.wait(timeout=10)
        call('pull', remote, str(out / 'frame-timeline.pftrace'))
        call('pull', '/sdcard/tab-switch.mp4', str(out / 'switches.mp4'))
        manifest['valid_pid'] = manifest['pid'] == shell('pidof', args.package)
        manifest['trace_sha256'] = hashlib.sha256((out / 'frame-timeline.pftrace').read_bytes()).hexdigest()
    finally:
        if video.poll() is None:
            video.terminate()
        (out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()

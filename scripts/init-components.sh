#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$root"
# Local-only origins for this Mac; override COMPONENT_REPOS_DIR on a restored machine.
# If hosted remotes are configured instead, use normal git submodule update.
base="${COMPONENT_REPOS_DIR:-$(dirname "$root")/NewHu-component-repos}"
if [ ! -d "$base" ]; then
    echo "Component repository store not found: $base" >&2
    echo "Restore both bare repositories, set COMPONENT_REPOS_DIR, or configure hosted submodule URLs." >&2
    exit 1
fi
base="$(cd "$base" && pwd -P)"
for lib in react-native-liquid-glass react-native-hyper-ui; do
    path="project/$lib"
    git --git-dir="$base/$lib.git" rev-parse --is-bare-repository | grep -qx true
    git config "submodule.$path.url" "$base/$lib.git"
done
git -c protocol.file.allow=always submodule update --init --recursive
# Attach main only when the pinned commit equals the local main tip. Never move an existing branch.
for lib in react-native-liquid-glass react-native-hyper-ui; do
    path="project/$lib"
    if ! git -C "$path" symbolic-ref -q HEAD >/dev/null; then
        pinned="$(git -C "$path" rev-parse HEAD)"
        tip="$(git -C "$path" rev-parse origin/main)"
        if [ "$pinned" = "$tip" ]; then
            if git -C "$path" show-ref --verify --quiet refs/heads/main; then
                [ "$(git -C "$path" rev-parse main)" = "$pinned" ] && git -C "$path" switch main || true
            else
                git -C "$path" switch -c main --track origin/main
            fi
        fi
    fi
done
git submodule status

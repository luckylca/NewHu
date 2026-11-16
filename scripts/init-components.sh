#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$root"
# Existing local component repositories already contain the pinned commits.
# A new checkout can use the original local working repositories as clone sources,
# or hosted URLs after they have been configured in .gitmodules.
for lib in react-native-liquid-glass react-native-hyper-ui; do
    path="project/$lib"
    pinned="$(git ls-files -s -- "$path" | awk '$1 == "160000" { print $2 }')"
    test -n "$pinned"
    if [ -e "$path/.git" ]; then
        actual="$(git -C "$path" rev-parse HEAD)"
        if [ "$actual" = "$pinned" ]; then
            continue
        fi
        echo "$path is already checked out at $actual (app pin: $pinned)." >&2
        echo "Preserving your component branch; switch or update the pin explicitly." >&2
        continue
    fi
    url="$(git config -f .gitmodules --get "submodule.$path.url")"
    if [ -n "${COMPONENT_SOURCE_ROOT:-}" ]; then
        url="$(cd "$COMPONENT_SOURCE_ROOT" && pwd -P)/project/$lib"
        git config "submodule.$path.url" "$url"
    fi
    if [ "$url" = "$root/$path" ]; then
        echo "Missing original local component repository: $url" >&2
        echo "Restore the component repository or configure its hosted Git URL." >&2
        exit 1
    fi
    git -c protocol.file.allow=always submodule update --init -- "$path"
    if ! git -C "$path" symbolic-ref -q HEAD >/dev/null &&
        [ "$(git -C "$path" rev-parse HEAD)" = "$(git -C "$path" rev-parse origin/main)" ]; then
        if git -C "$path" show-ref --verify --quiet refs/heads/main; then
            if [ "$(git -C "$path" rev-parse main)" = "$pinned" ]; then
                git -C "$path" switch main
            fi
        else
            git -C "$path" switch -c main --track origin/main
        fi
    fi
done
git submodule status

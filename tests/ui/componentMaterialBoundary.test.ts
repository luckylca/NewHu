import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '../..');
function files(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) return ['dev', 'ui'].includes(entry.name) ? [] : files(path);
        return /\.tsx?$/.test(entry.name) ? [path] : [];
    });
}

test('business consumers cannot downgrade optical components to local material', () => {
    for (const path of [...files(join(root, 'app')), ...files(join(root, 'src'))]) {
        const source = readFileSync(path, 'utf8');
        assert.doesNotMatch(source, /\bsampling\s*=\s*["']local["']|\bmaterialOverride\s*=\s*["']solid["']/,
            relative(root, path));
    }
});

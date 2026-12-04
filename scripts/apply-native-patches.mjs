// The patch implementation, patch files and CLI belong to the standalone
// Liquid Glass package. This host script only calls the package's published
// entry point with the application root as the consumer directory.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const manifestPath = require.resolve('@luckylca/react-native-liquid-glass/package.json');
const script = path.join(path.dirname(manifestPath), 'scripts', 'apply-legacy-patches.mjs');
const result = spawnSync(process.execPath, [script, root], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exit(result.status ?? 1);

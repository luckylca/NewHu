// The patch implementation and patch files belong to the independent Glass library.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const script = fileURLToPath(new URL('../project/react-native-liquid-glass/scripts/apply-legacy-patches.mjs', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));
const result = spawnSync(process.execPath, [script, root], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exit(result.status ?? 1);

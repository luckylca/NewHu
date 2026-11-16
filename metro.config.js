const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('taid')) config.resolver.assetExts.push('taid');
if (!config.resolver.assetExts.includes('onnx')) config.resolver.assetExts.push('onnx');
if (!config.resolver.assetExts.includes('bin')) config.resolver.assetExts.push('bin');

/**
 * Keep the component packages' standalone installs out of the app bundle.
 *
 * `project/react-native-hyper-ui` and `project/react-native-liquid-glass` each keep
 * their own `node_modules` so they can be built and tested on their own. The app
 * consumes them through symlinks in the root `node_modules` (`file:project/...`),
 * and Metro follows symlinks — so a bare `import 'react'` inside package source
 * resolved to the package's own copy.
 *
 * Two React copies do not fail with a readable error on this stack. They fault the
 * JS thread inside Hermes immediately after `Running "main"`, which is why this is
 * a blocking concern rather than a tidiness one. A second symptom appeared as soon
 * as React was pinned: Metro then walked the package's node_modules for its
 * transitive dependencies and failed on packages whose entry files it could not
 * stat through the symlink chain.
 *
 * Blocking those directories makes every dependency resolve to the app's copy,
 * which is what a consumer would get from a real npm install of the tarball.
 */
const packageRoots = ['react-native-hyper-ui', 'react-native-liquid-glass'].map((name) =>
    path.join(__dirname, 'project', name, 'node_modules'),
);

const escapeForRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blockedPattern = new RegExp(`^(${packageRoots.map(escapeForRegExp).join('|')})${escapeForRegExp(path.sep)}.*`);

const existingBlockList = config.resolver.blockList;
const existing = existingBlockList === undefined
    ? []
    : Array.isArray(existingBlockList)
      ? existingBlockList
      : [existingBlockList];

config.resolver.blockList = [...existing, blockedPattern];

module.exports = config;

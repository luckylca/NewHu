import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_THEME_NAMES, THEME_CHOICES, isAppThemeName, normalizeThemeName } from '../../src/ui/themeFamilies';

/**
 * Theme-family contract.
 *
 * Pure module: no React Native import, so it runs under the node test runner.
 * It pins the two things a stale install can break — the persist migration and
 * the registry lookup that renders the app.
 */

test('the removed ColorOS family migrates to HyperOS', () => {
    assert.equal(normalizeThemeName('coloros'), 'hyperos');
    // Everything that is not the surviving optical family falls back to the
    // default rather than reaching the registry with no entry.
    assert.equal(normalizeThemeName('hyperos'), 'hyperos');
    assert.equal(normalizeThemeName('liquidGlass'), 'liquidGlass');
    assert.equal(normalizeThemeName(undefined), 'hyperos');
    assert.equal(normalizeThemeName(null), 'hyperos');
    assert.equal(normalizeThemeName(''), 'hyperos');
    assert.equal(normalizeThemeName('ColorOS'), 'hyperos');
    assert.equal(normalizeThemeName(42), 'hyperos');
    assert.equal(normalizeThemeName({ name: 'coloros' }), 'hyperos');
});

test('the registry offers exactly the two surviving families', () => {
    assert.deepEqual([...APP_THEME_NAMES], ['hyperos', 'liquidGlass']);
    assert.equal(APP_THEME_NAMES.includes('coloros' as never), false);
    assert.deepEqual(THEME_CHOICES.map((choice) => choice.name), ['hyperos', 'liquidGlass']);
    for (const choice of THEME_CHOICES) {
        assert.equal(isAppThemeName(choice.name), true);
        assert.equal(normalizeThemeName(choice.name), choice.name);
    }
});

test('an unknown persisted value normalises instead of reaching a lookup', () => {
    for (const value of ['coloros', 'ColorOS', 'LiquidGlass', '', null, undefined, 7, {}]) {
        assert.equal(normalizeThemeName(value), 'hyperos', String(value));
    }
    assert.equal(isAppThemeName('coloros'), false);
    assert.equal(isAppThemeName('liquidGlass'), true);
});

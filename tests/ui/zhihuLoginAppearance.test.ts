import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildZhihuLoginAppearance } from '../../src/utils/zhihuLoginAppearance';

const options = { topInset: 96, foreground: '#101114', secondary: '#777777', primary: '#0088ff', divider: '#cccccc', dark: false };

function page(hostname = 'www.zhihu.com', pathname = '/signin') {
    const attributes = new Map<string, string>();
    const styles = new Map<string, { id: string; textContent: string }>();
    const document = {
        documentElement: {
            setAttribute: (key: string, value: string) => attributes.set(key, value),
            removeAttribute: (key: string) => attributes.delete(key),
        },
        readyState: 'complete',
        getElementById: (id: string) => styles.get(id),
        createElement: (tag: string) => {
            assert.equal(tag, 'style', 'presentation must not replace form controls');
            return { id: '', textContent: '' };
        },
        head: { appendChild: (style: { id: string; textContent: string }) => styles.set(style.id, style) },
    };
    return { attributes, styles, document, location: { hostname, pathname } };
}

test('login appearance clears the old header and reserves floating chrome space inside the page', () => {
    const context = page();
    runInNewContext(buildZhihuLoginAppearance(options), context);
    const css = context.styles.get('newhu-login-appearance')?.textContent ?? '';
    assert.match(css, /padding-top: 112px/);
    assert.match(css, /\.SignFlowHeader \{ display: none !important/);
    assert.match(css, /background: transparent/);
    runInNewContext(buildZhihuLoginAppearance({ ...options, dark: true, foreground: '#ffffff' }), context);
    assert.equal(context.styles.size, 1, 'theme updates replace the stylesheet');
    assert.match(context.styles.get('newhu-login-appearance')!.textContent, /color-scheme: dark/);
});

test('login appearance leaves challenge, legal and external pages alone', () => {
    for (const [host, path] of [['www.zhihu.com', '/account/unhuman'], ['www.zhihu.com', '/term/zhihu-terms'], ['example.com', '/signin']]) {
        const context = page(host, path);
        runInNewContext(buildZhihuLoginAppearance(options), context);
        assert.equal(context.attributes.size, 0);
        assert.equal(context.styles.size, 0);
    }
});

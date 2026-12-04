/** Presentation only: the hosted form retains all authentication behaviour. */
export function buildZhihuLoginAppearance({ topInset, foreground, secondary, primary, divider, dark }: {
    topInset: number;
    foreground: string;
    secondary: string;
    primary: string;
    divider: string;
    dark: boolean;
}): string {
    const inset = Number.isFinite(topInset) ? Math.max(0, topInset) : 0;
    const scope = 'html[data-newhu-login]';
    const css = `
${scope} { color-scheme: ${dark ? 'dark' : 'light'}; background: transparent !important; }
${scope} body, ${scope} .App, ${scope} .App-main { background: transparent !important; }
${scope} .Login { background: transparent !important; color: ${foreground}; box-sizing: border-box; padding-top: ${inset + 16}px; min-height: 100vh; }
${scope} .Login .SignFlowHeader { display: none !important; }
${scope} .Login .Input-wrapper { background: transparent !important; border-bottom-color: ${divider} !important; }
${scope} .Login .Input { color: ${foreground} !important; background: transparent !important; caret-color: ${primary}; }
${scope} .Login .Login-tip { color: ${secondary} !important; }
${scope} .Login a, ${scope} .Login .Button--plain { color: ${primary} !important; }
${scope} .Login .Login-submitButton { color: white !important; background: ${primary} !important; border-color: ${primary} !important; }
`;
    // Runs both before/after loading and after a theme change. It only installs
    // a scoped stylesheet: never read fields, change form nodes or intercept navigation.
    return `(function () {
        function apply() {
            if (!document.documentElement) return;
            if (!/(^|\\.)zhihu\\.com$/.test(location.hostname) || !/^\\/signin(?:\\/|$)/.test(location.pathname)) {
                document.documentElement.removeAttribute('data-newhu-login');
                return;
            }
            document.documentElement.setAttribute('data-newhu-login', '');
            var style = document.getElementById('newhu-login-appearance');
            if (!style) {
                style = document.createElement('style');
                style.id = 'newhu-login-appearance';
                (document.head || document.documentElement).appendChild(style);
            }
            style.textContent = ${JSON.stringify(css)};
        }
        apply();
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, { once: true });
    })(); true;`;
}

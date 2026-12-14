
const goatQueue = [];
let goatReady = false;

let goatAbandoned = false;

function flushGoatQueue() {
    if (goatAbandoned || typeof window.goatcounter?.count !== 'function') return;
    goatReady = true;
    while (goatQueue.length > 0) window.goatcounter.count(goatQueue.shift());
}

function trackEvent(name) {
    if (goatAbandoned) return;
    goatQueue.push({ path: name, title: name, event: true });
    flushGoatQueue();
}
window.addEventListener('load', flushGoatQueue);
[500, 1500, 4000, 8000].forEach((delay) => setTimeout(flushGoatQueue, delay));
setTimeout(() => {
    if (goatReady) return;
    goatAbandoned = true;
    goatQueue.length = 0;
}, 8500);

function syncThemeColorMeta(dark) {
    const color = dark ? '#15151E' : '#FFD600';
    let meta = null;
    document.querySelectorAll('meta[name="theme-color"]').forEach((candidate) => {
        if (!meta && !candidate.getAttribute('media')) {
            meta = candidate;
            return;
        }
        candidate.remove();
    });
    if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
    meta.removeAttribute('media');
}

(() => {
    document.addEventListener('click', (event) => {
        const el = event.target.closest('[data-analytics]');
        if (el) trackEvent(el.getAttribute('data-analytics'));
    });
})();

(() => {
    const mobileToggle = document.getElementById('mobileToggle');
    const navMenu = document.getElementById('navMenu');
    if (!mobileToggle || !navMenu) return;

    const navDrawerQuery = window.matchMedia('(max-width: 1100px)');

    function setMenuOpen(open) {
        navMenu.classList.toggle('active', open);
        mobileToggle.classList.toggle('is-open', open);
        mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    mobileToggle.addEventListener('click', () => {
        const open = !navMenu.classList.contains('active');
        setMenuOpen(open);
        if (open) navMenu.querySelector('.nav-link')?.focus();
    });
    navDrawerQuery.addEventListener('change', () => setMenuOpen(false));

    navMenu.addEventListener('click', (event) => {
        if (navDrawerQuery.matches && event.target.closest('.nav-link')) setMenuOpen(false);
    });

    navMenu.addEventListener('focusout', (event) => {
        if (navDrawerQuery.matches && event.relatedTarget && event.relatedTarget !== mobileToggle && !navMenu.contains(event.relatedTarget)) {
            setMenuOpen(false);
        }
    });

    document.addEventListener('click', (e) => {
        if (navDrawerQuery.matches && navMenu.classList.contains('active')) {
            if (!mobileToggle.contains(e.target) && !navMenu.contains(e.target)) {
                setMenuOpen(false);
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (navDrawerQuery.matches && navMenu.classList.contains('active')) {
            e.preventDefault();
            setMenuOpen(false);
            mobileToggle.focus();
        }
    });
})();

(() => {
    const toggle = document.getElementById('themeToggle');
    if (!toggle) return;
    const root = document.documentElement;

    const syncLabel = () => {
        const dark = root.getAttribute('data-theme') === 'dark';
        toggle.setAttribute('aria-pressed', dark ? 'true' : 'false');
        toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    };

    syncLabel();

    toggle.addEventListener('click', () => {
        const dark = root.getAttribute('data-theme') === 'dark';
        root.classList.add('switching-theme');
        if (dark) {
            root.removeAttribute('data-theme');
        } else {
            root.setAttribute('data-theme', 'dark');
        }
        // Apply the new palette before restoring normal hover transitions.
        void root.offsetWidth;
        root.classList.remove('switching-theme');
        try { localStorage.setItem('theme', dark ? 'light' : 'dark'); } catch (e) { /* ignore */ }
        syncLabel();
        syncThemeColorMeta(!dark);
        trackEvent('theme-' + (dark ? 'light' : 'dark'));
    });
})();

(() => {
    let stored = null;
    try { stored = localStorage.getItem('theme'); } catch (e) { /* ignore */ }
    if (stored !== 'dark' && stored !== 'light') return;
    const dark = stored === 'dark';
    if (window.matchMedia('(prefers-color-scheme: dark)').matches === dark) return;
    syncThemeColorMeta(dark);
})();

const copyrightYear = document.getElementById('copyrightYear');
if (copyrightYear) copyrightYear.textContent = new Date().getFullYear();

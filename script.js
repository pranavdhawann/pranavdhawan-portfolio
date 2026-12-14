const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const SVG_NS = 'http://www.w3.org/2000/svg';

if (!('IntersectionObserver' in window)) {
    window.IntersectionObserver = class {
        constructor(callback) { this.callback = callback; }
        observe(target) {
            this.callback(
                [{ isIntersecting: true, intersectionRatio: 1, target }],
                this
            );
        }
        unobserve() {}
        disconnect() {}
        takeRecords() { return []; }
    };
}

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const href = this.getAttribute('href');
        let target = null;
        try {
            target = href && href.length > 1 ? document.querySelector(href) : null;
        } catch {
            target = null;
        }
        if (target) {
            e.preventDefault();
            const navbar = document.querySelector('.navbar');
            const navHeight = navbar ? navbar.offsetHeight : 0;
            const targetPosition = target.getBoundingClientRect().top + window.scrollY - navHeight;
            window.scrollTo({
                top: targetPosition,
                behavior: prefersReducedMotion.matches ? 'auto' : 'smooth'
            });
            if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
            if (location.hash !== href) history.pushState(null, '', href);
        }
    });
});

const backToTopButton = document.getElementById('backToTop');

if (backToTopButton) {
    const toggleBackToTop = () => {
        backToTopButton.classList.toggle('is-visible', window.scrollY > 500);
    };

    toggleBackToTop();
    window.addEventListener('scroll', toggleBackToTop, { passive: true });

    backToTopButton.addEventListener('click', () => {
        document.getElementById('home')?.focus({ preventScroll: true });
        window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion.matches ? 'auto' : 'smooth'
        });
    });
}

const sections = Array.from(document.querySelectorAll('main > section[id]')).reverse();
const navLinks = document.querySelectorAll('.nav-link');
const navbar = document.getElementById('navbar');
let currentSection;
let sectionFrame = null;

const setActiveLink = (id) => {
    navLinks.forEach(link => {
        const isActive = link.getAttribute('href') === `#${id}`;
        link.classList.toggle('active', isActive);
        if (isActive) {
            link.setAttribute('aria-current', 'location');
        } else {
            link.removeAttribute('aria-current');
        }
    });
};

const syncActiveSection = () => {
    sectionFrame = null;
    const navEdge = (navbar?.offsetHeight ?? 0) + 8;
    const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    const section = atBottom ? sections[0] : sections.find((item) => item.getBoundingClientRect().top <= navEdge);
    if (!section || section.id === currentSection) return;
    currentSection = section.id;
    setActiveLink(currentSection);
};

const scheduleActiveSection = () => {
    if (sectionFrame === null) sectionFrame = requestAnimationFrame(syncActiveSection);
};

syncActiveSection();
window.addEventListener('scroll', scheduleActiveSection, { passive: true });
window.addEventListener('resize', scheduleActiveSection, { passive: true });
window.addEventListener('load', scheduleActiveSection, { once: true });

const scrollObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            scrollObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.project-card, .timeline-item').forEach(el => {
    el.classList.add('fade-up');
    scrollObserver.observe(el);
});

const heroTitle = document.querySelector('.hero-title');
const heroSection = document.getElementById('home');
const finePointerQuery = window.matchMedia('(pointer: fine)');

if (heroTitle && heroSection) {
    let heroVisible = true;
    let tiltAttached = false;
    let tiltFrame = 0;
    let latestTiltPosition = null;

    const onTiltMove = (e) => {
        latestTiltPosition = { clientX: e.clientX, clientY: e.clientY };
        if (tiltFrame) return;
        tiltFrame = window.requestAnimationFrame(() => {
            tiltFrame = 0;
            if (!latestTiltPosition) return;
            const xPos = (window.innerWidth / 2 - latestTiltPosition.clientX) / 50;
            const yPos = (window.innerHeight / 2 - latestTiltPosition.clientY) / 50;
            heroTitle.style.transform = `rotateY(${xPos}deg) rotateX(${yPos}deg)`;
        });
    };

    const attachTilt = () => {
        if (tiltAttached) return;
        document.addEventListener('mousemove', onTiltMove);
        tiltAttached = true;
    };

    const detachTilt = () => {
        if (!tiltAttached) return;
        document.removeEventListener('mousemove', onTiltMove);
        tiltAttached = false;
        latestTiltPosition = null;
        if (tiltFrame) window.cancelAnimationFrame(tiltFrame);
        tiltFrame = 0;
        heroTitle.style.transform = '';
    };

    const syncTilt = () => {
        if (prefersReducedMotion.matches) { detachTilt(); return; }
        if (finePointerQuery.matches && heroVisible) attachTilt();
        else detachTilt();
    };

    prefersReducedMotion.addEventListener('change', syncTilt);

    new IntersectionObserver((entries) => {
        entries.forEach(entry => { heroVisible = entry.isIntersecting; });
        syncTilt();
    }, { threshold: 0 }).observe(heroSection);

    finePointerQuery.addEventListener('change', syncTilt);

    syncTilt();
}

(function initEyeTracking() {
    const wrapper = document.getElementById('avatarWrapper');
    const base = document.getElementById('avatarImg');
    const eyeL = document.getElementById('eyeLeft');
    const eyeR = document.getElementById('eyeRight');
    if (!wrapper || !base || !eyeL || !eyeR) return;

    const eyes = [
        {
            el: eyeL, cx: 208, cy: 188, offsetX: -1, scale: 0.97,
            top: { x: 208, y: 176 }, right: { x: 227, y: 192 },
            bottom: { x: 208, y: 198 }, left: { x: 188, y: 188 }
        },
        {
            el: eyeR, cx: 286, cy: 188, offsetX: -2, scale: 0.95,
            top: { x: 287, y: 177 }, right: { x: 302, y: 188 },
            bottom: { x: 287, y: 198 }, left: { x: 266, y: 189 }
        }
    ];

    let ready = false;

    function setup() {
        if (ready) return;
        if (![base, eyeL, eyeR].every(img => img.complete && img.naturalWidth > 0)) return;
        ready = true;

        const W = base.naturalWidth;
        const H = base.naturalHeight;
        const pw = eyeL.naturalWidth;
        const ph = eyeL.naturalHeight;
        let pointerListening = false;
        let pointerFrame = 0;
        let latestPointerPosition = null;
        let avatarVisible = true;

        for (const eye of eyes) {
            eye.rxPos = (eye.right.x - eye.cx) * 0.5;
            eye.rxNeg = (eye.cx - eye.left.x) * 0.68;
            eye.ryNeg = (eye.cy - eye.top.y) * 0.48;
            eye.ryPos = (eye.bottom.y - eye.cy) * 0.384;

            const targetW = 38 * 0.88 * (eye.scale || 1);
            const targetH = targetW * (ph / pw);
            eye.el.style.width = (targetW / W * 100) + '%';
            eye.el.style.left = ((eye.cx + (eye.offsetX || 0) - targetW / 2) / W * 100) + '%';
            eye.el.style.top = ((eye.cy - targetH / 2) / H * 100) + '%';
        }
        wrapper.classList.add('eyes-ready');

        function setEyeTransform(eye, moveX, moveY, rect) {
            const dispX = (moveX / W) * rect.width;
            const dispY = (moveY / H) * rect.height;
            eye.el.style.transform = `translate(${dispX}px, ${dispY}px)`;
        }

        function getDirectionalRadius(eye, dirX, dirY) {
            const rx = dirX >= 0 ? eye.rxPos : eye.rxNeg;
            const ry = dirY >= 0 ? eye.ryPos : eye.ryNeg;

            return 1 / Math.sqrt(
                (dirX * dirX) / (rx * rx) + (dirY * dirY) / (ry * ry)
            );
        }

        function updatePointer(clientX, clientY) {
            const rect = wrapper.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            const cursorX = ((clientX - rect.left) / rect.width) * W;
            const cursorY = ((clientY - rect.top) / rect.height) * H;

            for (const eye of eyes) {
                const dx = cursorX - eye.cx;
                const dy = cursorY - eye.cy;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 0.5) {
                    eye.el.style.transform = 'translate(0px, 0px)';
                    continue;
                }

                const dirX = dx / dist;
                const dirY = dy / dist;
                const maxR = getDirectionalRadius(eye, dirX, dirY);
                const intensity = Math.min(dist / (W * 0.35), 1);

                setEyeTransform(eye, dirX * maxR * intensity, dirY * maxR * intensity, rect);
            }
        }

        function onPointerMove(e) {
            latestPointerPosition = { clientX: e.clientX, clientY: e.clientY };
            if (pointerFrame) return;
            pointerFrame = window.requestAnimationFrame(() => {
                pointerFrame = 0;
                if (!latestPointerPosition) return;
                updatePointer(latestPointerPosition.clientX, latestPointerPosition.clientY);
            });
        }

        function syncPointer() {
            const shouldListen = avatarVisible && finePointerQuery.matches && !prefersReducedMotion.matches;
            if (shouldListen === pointerListening) return;
            pointerListening = shouldListen;
            if (shouldListen) {
                document.addEventListener('mousemove', onPointerMove);
                return;
            }
            document.removeEventListener('mousemove', onPointerMove);
            latestPointerPosition = null;
            if (pointerFrame) window.cancelAnimationFrame(pointerFrame);
            pointerFrame = 0;
            eyes.forEach((eye) => { eye.el.style.transform = ''; });
        }

        new IntersectionObserver((entries) => {
            entries.forEach((entry) => { avatarVisible = entry.isIntersecting; });
            syncPointer();
        }, { threshold: 0 }).observe(wrapper);

        syncPointer();
        [finePointerQuery, prefersReducedMotion].forEach((query) => {
            query.addEventListener('change', syncPointer);
        });
    }

    for (const img of [base, eyeL, eyeR]) {
        img.addEventListener('error', () => wrapper.classList.remove('eyes-ready'));
        if (!img.complete) img.addEventListener('load', setup, { once: true });
    }
    setup();
})();

(() => {
    const svg = document.getElementById('skillsGraph');
    if (!svg) return;
    const linksLayer = svg.querySelector('.links');
    const nodesLayer = svg.querySelector('.nodes');
    if (!linksLayer || !nodesLayer) return;
    let initialized = false;

    const initialize = () => {
    if (initialized) return;
    initialized = true;

    const nodes = [
        { id: 'python',  label: 'Python',       group: 'lang' },
        { id: 'r',       label: 'R',            group: 'lang' },
        { id: 'pandas',  label: 'Pandas',       group: 'mllib' },
        { id: 'numpy',   label: 'NumPy',        group: 'mllib' },
        { id: 'sklearn', label: 'Scikit-learn', group: 'mllib' },
        { id: 'mpl',     label: 'Matplotlib',   group: 'mllib' },
        { id: 'sns',     label: 'Seaborn',      group: 'mllib' },
        { id: 'pt',      label: 'PyTorch',      group: 'mllib' },
        { id: 'tf',      label: 'TensorFlow',   group: 'mllib' },
        { id: 'hf',      label: 'Hugging Face', group: 'mllib' },
        { id: 'sql',     label: 'SQL',          group: 'cloud' },
        { id: 'aws',     label: 'AWS',          group: 'cloud' },
        { id: 'gcp',     label: 'GCP',          group: 'cloud' },
        { id: 'pbi',     label: 'Power BI',     group: 'viz' },
        { id: 'tab',     label: 'Tableau',      group: 'viz' },
        { id: 'st',      label: 'Streamlit',    group: 'viz' },
        { id: 'n8n',     label: 'n8n',          group: 'agent' },
        { id: 'agentai', label: 'Agentic AI',   group: 'agent' },
        { id: 'lc',      label: 'LangChain',    group: 'agent' },
        { id: 'crew',    label: 'CrewAI',       group: 'agent' },
    ];

    const linkPairs = [
        ['python','pandas'], ['python','numpy'], ['python','sklearn'],
        ['python','mpl'], ['python','sns'], ['python','pt'], ['python','tf'],
        ['python','hf'], ['python','st'], ['python','sql'],
        ['python','aws'], ['python','gcp'],
        ['python','lc'], ['python','crew'], ['python','agentai'], ['python','n8n'],

        ['r','pbi'], ['r','tab'],

        ['pandas','numpy'], ['pandas','sklearn'],
        ['pandas','mpl'], ['pandas','sns'],
        ['pandas','sql'], ['pandas','st'],
        ['numpy','sklearn'], ['numpy','pt'], ['numpy','tf'],

        ['mpl','sns'], ['sklearn','mpl'],
        ['st','mpl'], ['st','sns'],

        ['pt','hf'], ['tf','hf'],

        ['sql','aws'], ['sql','gcp'],
        ['st','gcp'],

        ['pbi','sql'], ['tab','sql'],

        ['agentai','lc'], ['agentai','crew'], ['agentai','n8n'],
        ['lc','crew'], ['lc','hf'], ['crew','hf'],
        ['n8n','lc'],
    ];

    const links = linkPairs.map(([s, t]) => ({ source: s, target: t }));
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const neighbors = new Map();
    const addNeighbor = (a, b) => {
        if (!neighbors.has(a)) neighbors.set(a, new Set());
        neighbors.get(a).add(b);
    };
    links.forEach(l => { addNeighbor(l.source, l.target); addNeighbor(l.target, l.source); });

    links.forEach(l => {
        const el = document.createElementNS(SVG_NS, 'line');
        el.setAttribute('class', 'link');
        l.el = el;
        linksLayer.appendChild(el);
    });

    nodes.forEach(n => {
        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', `node node-${n.group}`);
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `Highlight ${n.label} skill connections`);
        g.setAttribute('aria-pressed', 'false');
        g.dataset.id = n.id;
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('class', 'node-circle');
        g.appendChild(c);
        const t = document.createElementNS(SVG_NS, 'text');
        t.setAttribute('class', 'node-label');
        t.setAttribute('dy', '0.35em');
        t.textContent = n.label;
        g.appendChild(t);
        nodesLayer.appendChild(g);
        n.el = g; n.circle = c; n.text = t;
    });

    function measureRadii() {
        nodes.forEach(n => {
            let w = 60;
            try { w = n.text.getBBox().width; } catch (_) {}
            const r = Math.max(24, Math.round(w / 2 + 14));
            n.r = r;
            n.circle.setAttribute('r', r);
        });
    }

    const desktopLayout = {
        python: [550, 335],
        r: [220, 335],
        pandas: [420, 220],
        numpy: [520, 170],
        sklearn: [650, 210],
        mpl: [380, 420],
        sns: [500, 500],
        pt: [710, 320],
        tf: [820, 420],
        hf: [860, 260],
        sql: [250, 510],
        aws: [190, 210],
        gcp: [330, 125],
        pbi: [90, 300],
        tab: [90, 585],
        st: [650, 540],
        n8n: [1000, 210],
        agentai: [990, 350],
        lc: [935, 515],
        crew: [760, 600],
    };

    const narrowLayout = {
        python: [280, 420],
        r: [85, 410],
        pandas: [230, 210],
        numpy: [350, 180],
        sklearn: [445, 285],
        mpl: [205, 520],
        sns: [315, 598],
        pt: [425, 552],
        tf: [478, 682],
        hf: [375, 800],
        sql: [220, 675],
        aws: [75, 215],
        gcp: [150, 90],
        pbi: [80, 510],
        tab: [90, 875],
        st: [190, 790],
        n8n: [470, 105],
        agentai: [460, 425],
        lc: [255, 905],
        crew: [460, 910],
    };

    function applyCoordinates(layoutMap, W, H) {
        nodes.forEach(n => {
            const point = layoutMap[n.id] || [W / 2, H / 2];
            n.x = point[0];
            n.y = point[1];
        });
    }

    function render() {
        const round = (v) => v.toFixed(1);
        for (const l of links) {
            const a = nodeMap.get(l.source), b = nodeMap.get(l.target);
            l.el.setAttribute('x1', round(a.x));
            l.el.setAttribute('y1', round(a.y));
            l.el.setAttribute('x2', round(b.x));
            l.el.setAttribute('y2', round(b.y));
        }
        for (const n of nodes) {
            n.el.setAttribute('transform', `translate(${round(n.x)}, ${round(n.y)})`);
        }
    }

    function layout() {
        const narrow = window.matchMedia('(max-width: 768px)').matches;
        const W = narrow ? 560 : 1100;
        const H = narrow ? 980 : 690;
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        // The narrow viewBox is scaled to the screen width, so pick the label size
        // in viewBox units that renders at roughly 12px on phones.
        const scale = (svg.getBoundingClientRect().width || W) / W;
        const labelSize = Math.min(21, Math.max(13, Math.round(12 / scale)));
        nodes.forEach(n => n.text.setAttribute('font-size', labelSize));
        measureRadii();
        applyCoordinates(narrow ? narrowLayout : desktopLayout, W, H);
        render();
    }

    requestAnimationFrame(layout);

    nodes.forEach(n => {
        n.el.addEventListener('pointerenter', () => highlight(n.id));
        n.el.addEventListener('pointerleave', clearHighlight);
        n.el.addEventListener('click', (e) => {
            e.stopPropagation();
            highlight(n.id);
        });
        n.el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                highlight(n.id);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                clearHighlight();
            }
        });
    });

    document.addEventListener('click', (e) => {
        if (!svg.contains(e.target)) clearHighlight();
    });

    function highlight(id) {
        const connected = new Set([id, ...(neighbors.get(id) || [])]);
        nodes.forEach(n => {
            n.el.classList.toggle('dim', !connected.has(n.id));
            n.el.setAttribute('aria-pressed', n.id === id ? 'true' : 'false');
        });
        links.forEach(l => {
            const isActive = l.source === id || l.target === id;
            l.el.classList.toggle('active', isActive);
            l.el.classList.toggle('dim', !isActive);
        });
    }
    function clearHighlight() {
        nodes.forEach(n => {
            n.el.classList.remove('dim');
            n.el.setAttribute('aria-pressed', 'false');
        });
        links.forEach(l => { l.el.classList.remove('active'); l.el.classList.remove('dim'); });
    }

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(layout, 150);
    }, { passive: true });

    };

    const observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        initialize();
    }, { rootMargin: '300px 0px' });
    observer.observe(svg);
})();

(() => {
    const form = document.getElementById('chatForm');
    const panel = document.getElementById('chatPanel');
    if (!form) return;
    if (!panel || typeof panel.show !== 'function') {
        form.hidden = true;
        return;
    }
    form.hidden = false;

    const log = document.getElementById('chatLog');
    const input = document.getElementById('chatInput');
    const closeButton = document.getElementById('chatClose');
    const suggestions = document.getElementById('chatSuggestions');
    const announcer = document.getElementById('chatAnnounce');
    const footer = document.querySelector('.footer');
    const root = document.documentElement;
    let previousTopic;
    let pending = false;
    let suppressOpen = false;
    let positionFrame = null;

    let restingOffset = 20;
    let currentOffset;
    const readRestingOffset = () => {
        restingOffset = Number.parseFloat(
            getComputedStyle(root).getPropertyValue('--chat-resting-bottom')
        ) || 20;
    };
    readRestingOffset();

    const updateFooterOffset = () => {
        if (!footer) return;

        const footerClearance = 12;
        const footerTop = footer.getBoundingClientRect().top;
        const liftedOffset = window.innerHeight - footerTop + footerClearance;
        const nextOffset = Math.ceil(Math.max(restingOffset, liftedOffset));
        if (nextOffset === currentOffset) return;
        currentOffset = nextOffset;
        root.style.setProperty('--chat-bottom-offset', `${nextOffset}px`);
    };

    const scheduleFooterOffset = () => {
        if (positionFrame !== null) return;

        positionFrame = requestAnimationFrame(() => {
            positionFrame = null;
            updateFooterOffset();
        });
    };

    updateFooterOffset();
    window.addEventListener('scroll', scheduleFooterOffset, { passive: true });

    // On phones the floating buttons sit over the reading column, so they
    // tuck away while the visitor scrolls down and return on any scroll up.
    const phone = window.matchMedia('(max-width: 768px)');
    const TUCK_AFTER = 240;
    const DIRECTION_THRESHOLD = 12;
    let lastScrollY = window.scrollY;
    const updateTuck = () => {
        const y = window.scrollY;
        const delta = y - lastScrollY;
        if (Math.abs(delta) < DIRECTION_THRESHOLD) return;
        lastScrollY = y;
        const nearBottom = y + window.innerHeight >= root.scrollHeight - 80;
        const tuck = phone.matches && !panel.open && delta > 0 && y > TUCK_AFTER && !nearBottom;
        root.classList.toggle('chat-tucked', tuck);
    };
    window.addEventListener('scroll', updateTuck, { passive: true });
    phone.addEventListener('change', () => root.classList.remove('chat-tucked'));
    window.addEventListener('resize', () => {
        readRestingOffset();
        scheduleFooterOffset();
    }, { passive: true });

    const appendMessage = (text, variant) => {
        const message = document.createElement('div');
        message.className = `chat-message chat-message--${variant}`;
        message.textContent = text;
        if (variant === 'typing') {
            message.setAttribute('aria-hidden', 'true');
        }
        log.appendChild(message);
        log.scrollTop = log.scrollHeight;
        if (variant === 'bot') {
            if (panel.open) message.scrollIntoView({ block: 'nearest' });
            else if (announcer) announcer.textContent = text;
        }
        return message;
    };

    let lastFocused = null;

    const openPanel = () => {
        if (suppressOpen || panel.open) return;
        lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        panel.show();
        root.classList.remove('chat-tucked');
        form.classList.add('is-open');
        input?.focus();
    };

    const closePanel = (refocus = true) => {
        if (!panel.open) return;
        suppressOpen = true;
        panel.close();
        form.classList.remove('is-open');
        if (refocus && input && document.activeElement && panel.contains(document.activeElement)) {
            const restoreTarget = lastFocused && document.contains(lastFocused) ? lastFocused : null;
            (restoreTarget || input).focus();
        }
        setTimeout(() => {
            suppressOpen = false;
        }, 250);
    };

    if (input) {
        input.addEventListener('focus', openPanel);
        input.addEventListener('input', openPanel);
    }

    form.addEventListener('click', (event) => {
        if (event.target instanceof Element && event.target.closest('.chat-send')) return;
        input?.focus();
        openPanel();
    });

    closeButton?.addEventListener('click', () => closePanel());

    document.addEventListener('keydown', (event) => {
        if (!event.defaultPrevented && event.key === 'Escape' && panel.open) {
            closePanel();
        }
    });

    document.addEventListener('pointerdown', (event) => {
        const wasOpen = panel.open;
        suppressOpen = false;
        if (wasOpen && !panel.contains(event.target) && !form.contains(event.target)) {
            closePanel(false);
        }
    });

    let citedTarget = null;
    let citedTimer = null;

    const showCitation = (target) => {
        closePanel(false);
        revealTarget(target);
        const hash = '#' + target.id;
        if (location.hash !== hash) window.history.pushState(null, '', hash);
        const navHeight = navbar ? navbar.offsetHeight : 0;
        window.scrollTo({
            top: target.getBoundingClientRect().top + window.scrollY - navHeight - 16,
            behavior: prefersReducedMotion.matches ? 'auto' : 'smooth'
        });
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        citedTarget?.classList.remove('is-cited');
        clearTimeout(citedTimer);
        target.classList.add('is-cited');
        citedTarget = target;
        citedTimer = setTimeout(() => target.classList.remove('is-cited'), 2400);
    };

    const appendSources = (message, sources) => {
        if (!Array.isArray(sources)) return;
        const links = sources
            .filter((source) => source && typeof source.id === 'string' && typeof source.label === 'string')
            .map((source) => ({ ...source, target: document.getElementById(source.id) }))
            .filter((source) => source.target);
        if (links.length === 0) return;

        const list = document.createElement('p');
        list.className = 'chat-sources';
        const lead = document.createElement('span');
        lead.className = 'chat-sources-label';
        lead.textContent = 'On this page';
        list.appendChild(lead);
        links.forEach(({ id, label, target }) => {
            const link = document.createElement('a');
            link.className = 'chat-source';
            link.href = `#${id}`;
            link.textContent = label;
            link.addEventListener('click', (event) => {
                if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                showCitation(target);
            });
            list.appendChild(link);
        });
        message.appendChild(list);
        log.scrollTop = log.scrollHeight;
    };

    const sendButton = form.querySelector('.chat-send');

    const setPending = (value) => {
        pending = value;
        if (sendButton) sendButton.disabled = value;
        form.classList.toggle('is-pending', value);
    };

    const send = async (question) => {
        if (pending || !question) return;
        setPending(true);
        openPanel();
        if (suggestions && suggestions.contains(document.activeElement)) {
            input?.focus();
        }
        if (suggestions) suggestions.hidden = true;
        appendMessage(question, 'user');
        if (typeof trackEvent === 'function') trackEvent('chat-question');
        if (input) input.value = '';
        const typing = appendMessage('•••', 'typing');
        let serverMessage = '';

        try {
            const response = await fetch('/.netlify/functions/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question, previousTopic })
            });
            const data = await response.json().catch(() => ({}));
            typing.remove();
            if (!response.ok || typeof data?.answer !== 'string' || !data.answer.trim()) {
                if (typeof data?.error === 'string') {
                    serverMessage = data.error;
                }
                throw new Error('Request failed');
            }
            const answerMessage = appendMessage(data.answer, 'bot');
            appendSources(answerMessage, data.sources);
            previousTopic = data.sources?.length === 1 ? data.sources[0].id : undefined;
        } catch {
            typing.remove();
            appendMessage(serverMessage || 'Something went wrong — try again in a moment, or reach me through the contact section below.', 'bot');
        } finally {
            setPending(false);
        }
    };

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        send(input ? input.value.trim() : '');
    });

    suggestions?.addEventListener('click', (event) => {
        const chip = event.target.closest('.chat-chip');
        if (chip) {
            send(chip.textContent.trim());
        }
    });
})();

(() => {
    const toggle = document.getElementById('timelineToggle');
    const extra = document.getElementById('timelineExtra');
    if (!toggle || !extra) return;
    extra.hidden = true;

    toggle.addEventListener('click', () => {
        const isHidden = extra.hasAttribute('hidden');
        if (isHidden) {
            extra.removeAttribute('hidden');
            toggle.textContent = 'Hide earlier roles & education';
            toggle.setAttribute('aria-expanded', 'true');
        } else {
            extra.setAttribute('hidden', '');
            toggle.textContent = 'Show earlier roles & education';
            toggle.setAttribute('aria-expanded', 'false');
        }
        scheduleActiveSection();
    });
})();

(() => {
    const revealFragment = () => {
        const target = document.getElementById(location.hash.slice(1));
        if (!target || !target.closest('#timelineExtra, details')) return;
        revealTarget(target);
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    window.addEventListener('hashchange', revealFragment);
    revealFragment();
})();

function revealTarget(target) {
    if (target.closest('#timelineExtra[hidden]')) document.getElementById('timelineToggle')?.click();
    const details = target.closest('details');
    if (details) details.open = true;
}

(() => {
    const toggle = document.getElementById('redactToggle');
    if (!toggle) return;
    const root = document.documentElement;

    toggle.addEventListener('click', () => {
        const redacted = !root.classList.contains('redacted');
        root.classList.toggle('redacted', redacted);
        toggle.setAttribute('aria-pressed', redacted ? 'true' : 'false');
        toggle.textContent = redacted ? 'Restore this page' : 'Redact this page';
        if (redacted && typeof trackEvent === 'function') trackEvent('redact-page');
    });
})();

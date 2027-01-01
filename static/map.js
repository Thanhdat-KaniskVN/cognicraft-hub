// The map of subjects, drawn as a slow field of stars. No library: points in space, turned and projected onto a canvas.
(() => {
    const canvas = document.getElementById('map'), said = document.getElementById('map-said');
    if (!canvas) return;
    const pen = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let nodes = [], links = [], dust = [], turn = 0.5, tilt = -0.22, aim = null, chosen = null, over = null, drag = null, seen = true, W = 0, H = 0;

    const size = () => {
        const box = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
        W = box.width; H = box.height; canvas.width = W * d; canvas.height = H * d; pen.setTransform(d, 0, 0, d, 0, 0); draw();
    };
    // Main subjects sit around a ring; what belongs to each gathers around it.
    const place = data => {
        const inner = new Set(data.links.map(l => l.target)), roots = data.nodes.filter(n => !inner.has(n.id)), owner = {};
        roots.forEach((r, i) => { const a = i / roots.length * Math.PI * 2; r.at = [Math.cos(a) * 1.05, (i % 2 ? 1 : -1) * 0.2, Math.sin(a) * 1.05]; r.root = true; owner[r.id] = r; });
        for (let pass = 0; pass < 4; pass++) data.links.forEach(l => { if (!owner[l.target] && owner[l.source]) owner[l.target] = owner[l.source]; });
        roots.forEach(r => {
            const mine = data.nodes.filter(n => !n.root && owner[n.id] === r);
            mine.forEach((n, i) => { const y = 1 - 2 * (i + 0.5) / mine.length, a = i * 2.39996, q = Math.sqrt(1 - y * y); n.at = [r.at[0] + Math.cos(a) * q * 0.6, r.at[1] + y * 0.55, r.at[2] + Math.sin(a) * q * 0.6]; });
        });
        nodes = data.nodes.filter(n => n.at);
        nodes.forEach(n => { n.label = n.name.replace(/^\d+\.\s*/, ''); });
        const by = Object.fromEntries(nodes.map(n => [n.id, n]));
        links = data.links.map(l => [by[l.source], by[l.target]]).filter(l => l[0] && l[1]);
    };
    const project = p => {
        const c = Math.cos(turn), s = Math.sin(turn), x = p[0] * c - p[2] * s, z = p[0] * s + p[2] * c, y = p[1] * Math.cos(tilt) - z * Math.sin(tilt), far = p[1] * Math.sin(tilt) + z * Math.cos(tilt);
        const k = 3.6 / (3.6 + far), u = Math.min(W * 0.28, H * 0.27);
        return { x: W / 2 + x * u * k * (W > H ? 1.35 : 1), y: H * 0.54 + y * u * k, k };
    };
    const draw = () => {
        pen.clearRect(0, 0, W, H);
        for (const s of dust) { const q = project(s.at); pen.globalAlpha = s.a * Math.min(1, q.k); pen.fillStyle = '#fff'; pen.fillRect(q.x, q.y, s.r, s.r); }
        nodes.forEach(n => { n.p = project(n.at); });
        const lit = over || chosen, near = n => lit && (n === lit || links.some(l => l.includes(n) && l.includes(lit)));
        for (const [a, b] of links) {
            pen.globalAlpha = lit ? (a === lit || b === lit ? 0.75 : 0.08) : 0.2; pen.strokeStyle = '#ffc9a0'; pen.lineWidth = 1;
            pen.beginPath(); pen.moveTo(a.p.x, a.p.y); pen.lineTo(b.p.x, b.p.y); pen.stroke();
        }
        const taken = [];
        [...nodes].sort((a, b) => (b === lit) - (a === lit) || !!b.root - !!a.root || b.p.k - a.p.k).forEach(n => {
            const { x, y, k } = n.p, r = (n.root ? 5 : 2.6) * k, dim = lit && !near(n) ? 0.25 : 1, glow = pen.createRadialGradient(x, y, 0, x, y, r * 7);
            glow.addColorStop(0, n.root ? 'rgba(255,170,105,.7)' : 'rgba(255,235,220,.4)'); glow.addColorStop(1, 'rgba(255,140,70,0)');
            pen.globalAlpha = dim; pen.fillStyle = glow; pen.beginPath(); pen.arc(x, y, r * 7, 0, 7); pen.fill();
            pen.fillStyle = '#fff6ec'; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
            const px = n.root ? 17 : 13; pen.font = `${n.root ? 600 : 400} ${px}px Inter, sans-serif`;
            const w = pen.measureText(n.label).width, left = x + r + 9 + w > W - 8 ? x - r - 9 - w : x + r + 9, box = [left - 3, y - px * 0.7, left + w + 3, y + px * 0.7];
            if (n !== lit && taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;   // never one name over another
            taken.push(box); pen.globalAlpha = dim * (n.root || n === lit ? 1 : Math.min(1, Math.max(0.5, k * 0.8)));
            pen.fillStyle = '#fff'; pen.textBaseline = 'middle'; pen.fillText(n.label, left, y);
        });
        pen.globalAlpha = 1;
    };
    const choose = n => {
        chosen = n || null; said.replaceChildren();
        document.querySelectorAll('[data-node]').forEach(b => b.setAttribute('aria-pressed', String(!!n && b.dataset.node === n.id)));
        if (n) {
            const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; said.append(e); return e; };
            add('h3', n.label); add('p', n.details || n.desc || '');
            (n.links || []).filter(l => /^https?:\/\//.test(l.url)).forEach(l => { const a = add('a', l.title); a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; });
            let to = Math.PI / 2 - Math.atan2(n.at[2], n.at[0]) + Math.PI; to += Math.round((turn - to) / (Math.PI * 2)) * Math.PI * 2; aim = to;
            if (still) { turn = aim; aim = null; }
        }
        draw();
    };
    const under = e => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d = 26; nodes.forEach(n => { const q = Math.hypot(n.p.x - x, n.p.y - y); if (q < d) { d = q; best = n; } }); return best; };
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, turn, tilt, moved: false }; });
    addEventListener('pointermove', e => {
        if (drag) {
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) { drag.moved = true; aim = null; }
            if (drag.moved) { turn = drag.turn - dx * 0.005; if (e.pointerType === 'mouse') tilt = Math.max(-1, Math.min(1, drag.tilt - dy * 0.004)); draw(); }
        } else if (e.target === canvas) { over = under(e); canvas.style.cursor = over ? 'pointer' : 'grab'; if (still) draw(); } else over = null;
    });
    addEventListener('pointerup', e => { if (drag && !drag.moved && e.target === canvas) choose(under(e)); drag = null; });
    addEventListener('pointercancel', () => { drag = null; });
    document.querySelectorAll('[data-node]').forEach(b => b.addEventListener('click', () => { choose(nodes.find(n => n.id === b.dataset.node)); canvas.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); }));
    let last = 0;
    const tick = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (seen && !document.hidden) { if (aim !== null) { turn += (aim - turn) * Math.min(1, dt * 4); if (Math.abs(aim - turn) < 0.002) aim = null; } else if (!drag && !over && !chosen) turn += dt * 0.05; draw(); }
        requestAnimationFrame(tick);
    };
    let seed = 7; const any = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    dust = Array.from({ length: 260 }, () => ({ at: [any() * 7 - 3.5, any() * 4.4 - 2.2, any() * 5 - 2.2], a: 0.15 + any() * 0.45, r: 0.6 + any() }));
    place(JSON.parse(document.getElementById('map-data').textContent));
    new ResizeObserver(size).observe(canvas); new IntersectionObserver(x => { seen = x[0].isIntersecting; }).observe(canvas);
    document.fonts.ready.then(draw);
    if (!still) requestAnimationFrame(tick);
})();

// Made with MetalForge — https://metalforge.xyz (free edition). Please keep this credit, or link back to MetalForge from your site.
export function hash3(a, b, c, seed) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}
export function noise2(x, y, seed) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash3(xi, yi, 0, seed);
    const b = hash3(xi + 1, yi, 0, seed);
    const c = hash3(xi, yi + 1, 0, seed);
    const d = hash3(xi + 1, yi + 1, 0, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
}
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => {
    t = clamp(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const cache = new Map();
let probe = null;
export function parseColor(c) {
    const hit = cache.get(c);
    if (hit)
        return hit;
    if (!probe) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        probe = cv.getContext('2d', { willReadFrequently: true });
    }
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = '#000';
    probe.fillStyle = c;
    probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    const out = [d[0], d[1], d[2], d[3] / 255];
    cache.set(c, out);
    return out;
}
export function mix(a, b, t) {
    const A = parseColor(a);
    const B = parseColor(b);
    const r = Math.round(lerp(A[0], B[0], t));
    const g = Math.round(lerp(A[1], B[1], t));
    const bl = Math.round(lerp(A[2], B[2], t));
    const al = lerp(A[3], B[3], t);
    return `rgba(${r},${g},${bl},${al.toFixed(3)})`;
}
export function levels(cp, n) {
    const out = [];
    for (let i = 0; i < n; i++)
        out.push(mix(cp.weak, cp.strong, Math.pow(i / (n - 1), 0.85)));
    return out;
}
export const RL = 7;
export class DotAtlas {
    pitch;
    scale;
    dot;
    square;
    canvas;
    ctx;
    tw;
    cols = 48;
    rows = 48;
    n = 0;
    map = new Map();
    constructor(pitch, scale, dot, square) {
        this.pitch = pitch;
        this.scale = scale;
        this.dot = dot;
        this.square = square;
        this.tw = Math.max(2, Math.ceil(pitch * scale));
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.cols * this.tw;
        this.canvas.height = this.rows * this.tw;
        this.ctx = this.canvas.getContext('2d');
    }
    get(fg, lvl) {
        const key = fg + '\u0001' + lvl;
        let i = this.map.get(key);
        if (i !== undefined)
            return i;
        if (this.n >= this.cols * this.rows) {
            this.map.clear();
            this.n = 0;
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        i = this.n++;
        this.map.set(key, i);
        const g = this.ctx;
        const T = this.tw;
        const x = (i % this.cols) * T;
        const y = Math.floor(i / this.cols) * T;
        const r = (T / 2) * this.dot * Math.sqrt(lvl / RL);
        g.clearRect(x, y, T, T);
        g.fillStyle = fg;
        if (this.square) {
            const s = Math.max(1, Math.round(r * 2));
            const o = Math.floor((T - s) / 2);
            g.fillRect(x + o, y + o, s, s);
        }
        else {
            g.beginPath();
            g.arc(x + T / 2, y + T / 2, Math.max(0.6, r), 0, Math.PI * 2);
            g.fill();
        }
        return i;
    }
}
export const styleOf = (k) => Math.max(0, Math.min(2, Math.round(k.style)));
export function makeGrid(W, H, k) {
    const kind = styleOf(k);
    let cw = k.cell;
    let ch = k.cell;
    if (kind === 1) {
        cw = k.asciiSize * 0.62;
        ch = k.asciiSize * 1.02;
    }
    else if (kind === 2)
        cw = ch = k.dotsPitch;
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);
    return { cols, rows, cw, ch, ox: (W - cols * cw) / 2, oy: (H - rows * ch) / 2, kind };
}
export function makeBufs(n) {
    return { dens: new Float32Array(n) };
}
export function maskAt(x, y, masks) {
    let m = 1;
    for (const r of masks) {
        const inside = Math.min(x - r.x, r.x + r.w - x, y - r.y, r.y + r.h - y);
        if (inside > -10)
            m *= lerp(1, r.k, smoothstep(-10, 2, inside));
    }
    return m;
}
export function drawDots(ctx, atlas, g, b, cp, lv, sparks, k, t) {
    const S = atlas.scale;
    const NL = lv.length;
    const seed = k.seed;
    const T = atlas.tw;
    const half = (T - g.cw * S) / 2;
    for (let r = 0; r < g.rows; r++) {
        const dy = Math.round((g.oy + r * g.ch) * S - half);
        for (let c = 0; c < g.cols; c++) {
            const i = r * g.cols + c;
            const dx = Math.round((g.ox + c * g.cw) * S - half);
            const d = b.dens[i];
            if (!(d >= 0.012))
                continue;
            const hc = hash3(c, r, 0, seed);
            const step = Math.floor(t * k.rate + hc * 17);
            const hs = hash3(c, r, step, seed + 1);
            if (d < k.sparse && hs >= Math.pow(d / k.sparse, 1.35))
                continue;
            let lvl = Math.round(Math.pow(d, 0.8) * RL + (hash3(c, r, step, seed + 2) - 0.5) * k.jitter);
            lvl = lvl < 1 ? 1 : lvl > RL ? RL : lvl;
            let li = Math.floor(d * NL);
            li = li < 0 ? 0 : li >= NL ? NL - 1 : li;
            let fg = lv[li];
            if (d > k.invAt && hc < k.invShare) {
                fg = cp.strong;
                lvl = RL;
            }
            else if (d > 0.2 && hash3(c, r, step, seed + 3) < k.spark * (0.5 + d)) {
                fg = sparks[Math.floor(hash3(c, r, step, seed + 4) * sparks.length)];
                lvl = Math.max(lvl, RL - 2);
            }
            const ti = atlas.get(fg, lvl);
            ctx.drawImage(atlas.canvas, (ti % atlas.cols) * T, Math.floor(ti / atlas.cols) * T, T, T, dx, dy, T, T);
        }
    }
}

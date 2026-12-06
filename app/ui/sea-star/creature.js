// Made with MetalForge — https://metalforge.xyz (free edition). Please keep this credit, or link back to MetalForge from your site.
import { clamp, noise2, smoothstep } from './engine.js';
const TAU = Math.PI * 2;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class SeaStar {
    t = 0;
    cx = 135;
    cy = 135;
    rot = 0;
    L = 110;
    step(_dt, t, k) {
        this.t = t;
        this.L = k.starArm;
    }
    sample(x, y, k, t) {
        const dx = x - this.cx;
        const dy = y - this.cy;
        const r = Math.hypot(dx, dy);
        const L = this.L;
        if (r > L * 1.2 + k.dustReach * 3)
            return 0;
        let d = 0;
        if (r < 32) {
            const disc = smoothstep(32, 26, r);
            const ring = smoothstep(2.4, 0.6, Math.abs(r - 16));
            d = disc * (0.5 + 0.3 * ring);
            if (Math.hypot(dx - 7, dy + 8) < 3)
                d = 0.95;
        }
        let near = Math.max(0, r - 24);
        const rel = wrapA(Math.atan2(dy, dx) - (this.rot - Math.PI / 2));
        const j0 = Math.round(rel / (TAU / 5));
        for (let dj = -1; dj <= 1; dj++) {
            const j = (((j0 + dj) % 5) + 5) % 5;
            const a = this.rot - Math.PI / 2 + j * (TAU / 5);
            const u = dx * Math.cos(a) + dy * Math.sin(a);
            let v = -dx * Math.sin(a) + dy * Math.cos(a);
            const curl = k.starCurl * Math.sin(t * k.starBreath + j * 1.7);
            v -= (curl * u * u) / L;
            const Lj = L;
            if (u < -6 || u > Lj + 8)
                continue;
            const wj = 25 * Math.pow(1 - clamp(u / Lj), 0.8) + 5;
            const av = Math.abs(v);
            const tipD = Math.hypot(u - Lj, v);
            near = Math.min(near, u <= Lj ? Math.max(0, av - wj) : Math.max(0, tipD - 4.5));
            const edge = u <= Lj ? smoothstep(wj + 1.5, wj - 1.5, av) : smoothstep(5.5, 3, tipD);
            if (edge <= 0)
                continue;
            const bumps = smoothstep(0.6, 0.66, noise2(u * 0.16 + j * 13, v * 0.16, k.seed + 51));
            const ridge = smoothstep(3, 0.8, av);
            d = Math.max(d, edge * (0.4 + 0.3 * bumps + 0.2 * ridge));
        }
        d = Math.max(d, k.dust * Math.exp(-near / k.dustReach));
        return clamp(d);
    }
    center() {
        return { x: this.cx, y: this.cy };
    }
}

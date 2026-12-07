"use client";

import { useEffect, useRef } from "react";

/*
 * The win animation, drawn on two full-window canvases behind the "You won!" box:
 *   - cards launch one by one from the foundations (or the top of the table), bounce along the
 *     bottom of the window and leave a trail (drawn on a canvas that is never cleared)
 *   - bursts of confetti and gold sparks (a canvas redrawn every frame)
 * It runs for a few seconds, then fades out. Skipped entirely for "reduce motion".
 */

const SUITS = [
  { symbol: "♠", red: false },
  { symbol: "♥", red: true },
  { symbol: "♣", red: false },
  { symbol: "♦", red: true },
];
const RANKS = ["K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2", "A"];
const CONFETTI = ["#f2c14e", "#ffe08a", "#c62828", "#ffffff", "#6dffa8", "#4fc3f7"];

const LAUNCH_EVERY_MS = 120;
const RUN_MS = 9000;
const FADE_MS = 1200;

interface Flyer {
  sprite: HTMLCanvasElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  life: number;
  spark: boolean;
}

export function WinCelebration() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const trailCanvas = trailRef.current;
    const fxCanvas = fxRef.current;
    if (!wrap || !trailCanvas || !fxCanvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const trail = trailCanvas.getContext("2d");
    const fx = fxCanvas.getContext("2d");
    if (!trail || !fx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0;
    let H = 0;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      for (const [c, ctx] of [
        [trailCanvas, trail],
        [fxCanvas, fx],
      ] as const) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        c.style.width = `${W}px`;
        c.style.height = `${H}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resize();
    window.addEventListener("resize", resize);

    // Card size and launch points come from the table itself.
    const card = document.querySelector(".board .card")?.getBoundingClientRect();
    const cw = Math.max(36, Math.min(card?.width ?? 90, 140));
    const ch = cw * 1.4;
    const piles = [
      ...document.querySelectorAll('[aria-label^="Foundation"], .completed-slot, .pyramid-side .slot'),
    ].map((e) => e.getBoundingClientRect());
    const origins =
      piles.length > 0
        ? piles.map((r) => ({ x: r.left, y: r.top }))
        : [0.2, 0.4, 0.6, 0.8].map((f) => ({ x: W * f - cw / 2, y: H * 0.15 }));

    const sprites = new Map<string, HTMLCanvasElement>();
    const sprite = (rank: string, suit: (typeof SUITS)[number]) => {
      const key = rank + suit.symbol;
      let s = sprites.get(key);
      if (!s) {
        s = drawCard(rank, suit, cw, ch, dpr);
        sprites.set(key, s);
      }
      return s;
    };

    // launch order: every pile's top card, round by round (K, then Q, …)
    const queue: { rank: string; suit: (typeof SUITS)[number]; origin: (typeof origins)[number] }[] = [];
    RANKS.forEach((rank) =>
      SUITS.forEach((suit, i) => queue.push({ rank, suit, origin: origins[i % origins.length] })),
    );

    const flyers: Flyer[] = [];
    const bits: Bit[] = [];
    const burst = (x: number, y: number, n: number, speed: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.65);
        const spark = Math.random() < 0.3;
        bits.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - speed * 0.35,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.4,
          size: spark ? 2 + Math.random() * 2 : 5 + Math.random() * 5,
          color: spark ? "#ffe08a" : CONFETTI[(Math.random() * CONFETTI.length) | 0],
          life: 1,
          spark,
        });
      }
    };

    // a few bursts over the first seconds: the middle first, then around the table
    const bursts = [
      { at: 150, x: 0.5, y: 0.38, n: 140, speed: 14 },
      { at: 900, x: 0.22, y: 0.3, n: 80, speed: 11 },
      { at: 1500, x: 0.78, y: 0.32, n: 80, speed: 11 },
      { at: 2600, x: 0.35, y: 0.22, n: 70, speed: 10 },
      { at: 3400, x: 0.66, y: 0.24, n: 70, speed: 10 },
    ];

    const start = performance.now();
    let last = start;
    let nextLaunch = start + 500;
    let frame = 0;
    let fading = false;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / (1000 / 60), 3); // in 60 fps frames
      last = now;
      const t = now - start;

      while (bursts.length && t >= bursts[0].at) {
        const b = bursts.shift()!;
        burst(W * b.x, H * b.y, b.n, b.speed);
      }

      if (now >= nextLaunch && queue.length && t < RUN_MS - 2500) {
        const q = queue.shift()!;
        const dir = q.origin.x + cw / 2 > W / 2 ? -1 : 1;
        flyers.push({
          sprite: sprite(q.rank, q.suit),
          x: q.origin.x,
          y: q.origin.y,
          vx: dir * (2.5 + Math.random() * 4.5) * (W / 1280 + 0.4),
          vy: -(Math.random() * 9),
        });
        nextLaunch = now + LAUNCH_EVERY_MS;
      }

      // bouncing cards, stamped onto the trail canvas
      for (let i = flyers.length - 1; i >= 0; i--) {
        const f = flyers[i];
        f.vy += 0.55 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.y + ch > H) {
          f.y = H - ch;
          f.vy = -f.vy * (0.62 + Math.random() * 0.12);
        }
        trail.drawImage(f.sprite, f.x, f.y, cw, ch);
        if (f.x > W || f.x + cw < 0) flyers.splice(i, 1);
      }

      // confetti, redrawn from scratch each frame
      fx.clearRect(0, 0, W, H);
      for (let i = bits.length - 1; i >= 0; i--) {
        const p = bits[i];
        p.vx *= 0.985 ** dt;
        p.vy = p.vy * 0.985 ** dt + 0.22 * dt;
        p.x += (p.vx + Math.sin((t + i * 40) / 260) * 0.6) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= (p.spark ? 0.012 : 0.004) * dt;
        if (p.life <= 0 || p.y > H + 20) {
          bits.splice(i, 1);
          continue;
        }
        fx.globalAlpha = Math.min(1, p.life * 2);
        fx.fillStyle = p.color;
        if (p.spark) {
          fx.beginPath();
          fx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          fx.fill();
        } else {
          fx.save();
          fx.translate(p.x, p.y);
          fx.rotate(p.rot);
          fx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); // flat strip that flutters
          fx.restore();
        }
      }
      fx.globalAlpha = 1;

      if (!fading && t > RUN_MS) {
        fading = true;
        wrap.style.opacity = "0";
      }
      if (t < RUN_MS + FADE_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div ref={wrapRef} className="win-fx" aria-hidden="true">
      <canvas ref={trailRef} />
      <canvas ref={fxRef} />
    </div>
  );
}

/** One card face, drawn once at device resolution and reused for every frame of its trail. */
function drawCard(rank: string, suit: (typeof SUITS)[number], cw: number, ch: number, dpr: number) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(cw * dpr);
  c.height = Math.ceil(ch * dpr);
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  const r = cw * 0.08;
  const line = Math.max(1, cw * 0.012);
  g.beginPath();
  g.roundRect(line / 2, line / 2, cw - line, ch - line, r);
  g.fillStyle = "#fffdf7";
  g.fill();
  g.lineWidth = line;
  g.strokeStyle = "#1b1b1b";
  g.stroke();

  g.fillStyle = suit.red ? "#c62828" : "#1b1b1b";
  g.textBaseline = "top";
  g.font = `700 ${cw * 0.2}px system-ui, sans-serif`;
  g.fillText(rank, cw * 0.08, cw * 0.07);
  g.font = `${cw * 0.17}px system-ui, sans-serif`;
  g.fillText(suit.symbol, cw * 0.09, cw * 0.28);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${cw * 0.45}px system-ui, sans-serif`;
  g.fillText(suit.symbol, cw / 2, ch / 2 + cw * 0.04);
  return c;
}

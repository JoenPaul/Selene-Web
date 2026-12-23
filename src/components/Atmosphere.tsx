import { useEffect, useRef } from "react";
import type { ParticleKind } from "../config/content";

const SEEDS = [
  [0.08, 0.07, 1.0, 0.85],
  [0.16, 0.19, 1.25, 1.05],
  [0.24, 0.36, 0.9, 0.75],
  [0.33, 0.12, 1.15, 0.95],
  [0.42, 0.48, 0.85, 1.1],
  [0.51, 0.22, 1.3, 0.85],
  [0.61, 0.09, 1.05, 1.05],
  [0.7, 0.39, 0.9, 0.8],
  [0.79, 0.15, 1.25, 1.15],
  [0.88, 0.29, 1.0, 0.9],
  [0.12, 0.62, 1.15, 0.75],
  [0.27, 0.74, 0.85, 1.0],
  [0.46, 0.68, 1.1, 0.85],
  [0.65, 0.58, 1.2, 0.95],
  [0.83, 0.71, 0.9, 0.8],
  [0.92, 0.52, 1.15, 1.05],
  [0.19, 0.86, 1.0, 0.9],
  [0.56, 0.84, 1.15, 0.75],
  [0.74, 0.89, 0.9, 1.0],
  [0.37, 0.92, 1.05, 0.85],
] as const;

const AUTUMN = ["#FD9A51", "#FBBF24", "#EF4444", "#FB923C"];
const SAKURA = ["#F9A8D4", "#F472B6", "#FBCFE8"];
const TAU = Math.PI * 2;

export function Atmosphere({
  kind,
  accent,
  cyan,
  isLight = false,
  preview = false,
}: {
  kind: ParticleKind;
  accent: string;
  cyan: string;
  isLight?: boolean;
  preview?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let visible = !preview;

    const dot = (x: number, y: number, r: number, color: string, alpha: number) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    };

    const drawSparkle = (x: number, y: number, s: number, color: string, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(1, -1);
      ctx.lineTo(4, 0);
      ctx.lineTo(1, 1);
      ctx.lineTo(0, 4);
      ctx.lineTo(-1, 1);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-1, -1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const count = preview ? 10 : kind === "stars" ? 20 : kind === "summer" ? 14 : 16;
      const scale = preview ? 0.9 : w < 700 ? 0.9 : 1.25;
      const phase = now / (preview ? 5200 : kind === "stars" ? 14000 : 7500);
      const angle = phase * TAU;

      for (let i = 0; i < count; i++) {
        const [sx, sy, speed, size] = SEEDS[i];
        const k = size * scale;

        if (kind === "stars") {
          const px = w * sx;
          const py = h * (sy + 0.012 * Math.sin(angle * speed + i));
          const twinkle = 0.22 + 0.2 * Math.sin(angle * 1.6 + i * 1.3);
          const color = i % 3 === 0 ? cyan : i % 2 === 0 ? accent : isLight ? accent : "#F2F4F8";
          const alpha = isLight ? twinkle * 0.45 : twinkle;
          if (i % 5 === 0 && !preview) {
            drawSparkle(px, py, k * 1.1, color, alpha);
          } else {
            dot(px, py, k * 1.6, color, alpha);
          }
          continue;
        }

        if (kind === "summer") {
          const px = w * (sx + (preview ? 0.06 : 0.025) * Math.sin(angle * speed + i));
          const py = h * (sy + (preview ? 0.08 : 0.025) * Math.cos(angle * speed + i * 0.7));
          const color = i % 2 === 0 ? "#2DD4BF" : "#FFD43B";
          dot(px, py, k * 5.2, color, 0.14 + 0.06 * Math.sin(angle + i));
          dot(px, py, k * 2.2, color, 0.88);
          continue;
        }

        const sway =
          kind === "winter"
            ? 0.03 * Math.sin(angle * speed + i * 0.9)
            : kind === "autumn"
              ? 0.04 * Math.sin(angle + i * 1.1) + phase * 0.06 * (i % 2 ? 1 : -1)
              : 0.035 * Math.sin(angle + i * 0.8);
        const px = ((((sx + sway) % 1) + 1) % 1) * w;
        const py = ((sy + phase * speed * (kind === "winter" ? 1 : kind === "autumn" ? 0.85 : 0.75)) % 1) * h;

        ctx.save();
        ctx.translate(px, py);
        ctx.scale(k, k);
        if (kind === "winter") {
          dot(0, 0, 2.2, "#F3F8FF", 0.72);
          if (i % 3 === 0 && !preview) {
            ctx.strokeStyle = "#A5F3FC";
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 0.9;
            ctx.rotate(angle * 0.4 + i);
            for (let a = 0; a < 3; a++) {
              ctx.beginPath();
              ctx.moveTo(-4.5, 0);
              ctx.lineTo(4.5, 0);
              ctx.stroke();
              ctx.rotate(Math.PI / 3);
            }
          }
        } else if (kind === "autumn") {
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = AUTUMN[i % AUTUMN.length];
          ctx.rotate(angle * (i % 2 ? 1 : -1) + i);
          ctx.beginPath();
          ctx.roundRect(-4.5, -2.5, 9, 5, [4, 1, 4, 1]);
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = SAKURA[i % SAKURA.length];
          ctx.rotate(Math.sin(angle + i) * 1.1);
          ctx.beginPath();
          ctx.ellipse(0, 0, 4, 2.2, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      if (document.hidden || !visible) return;
      if (now - last >= 33 || reduced.matches || !last) {
        last = now;
        draw(now);
      }
      if (!reduced.matches) {
        raf = requestAnimationFrame(tick);
      }
    };

    const restart = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      tick(performance.now());
    };

    const io = preview
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          restart();
        })
      : null;
    io?.observe(canvas);

    const ro = new ResizeObserver(restart);
    ro.observe(canvas);
    document.addEventListener("visibilitychange", restart);
    reduced.addEventListener("change", restart);
    restart();

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", restart);
      reduced.removeEventListener("change", restart);
    };
  }, [kind, accent, cyan, isLight, preview]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={preview ? "sky-preview" : "sky-canvas"}
    />
  );
}

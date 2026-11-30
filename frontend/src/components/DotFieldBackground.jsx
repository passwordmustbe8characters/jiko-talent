import { useEffect, useRef } from 'react';

const SPACING = 24;
const BASE_RADIUS = 1.25;
const MAX_EXTRA_RADIUS = 3.2;
const WAKE_RADIUS = 135;
const RIPPLE_DURATION = 1150;
const RIPPLE_SPEED = 0.36; // px per ms
const RIPPLE_BAND = 56;

export default function DotFieldBackground({ children, className = '' }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!root || !canvas || !ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;
    let energy = new Float32Array(0);
    let isDark = document.documentElement.classList.contains('dark');

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      speed: 0,
      active: false,
    };

    const ripples = [];
    let raf = 0;
    let last = 0;
    let visible = true;

    const resize = () => {
      const rect = root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.floor(width / SPACING) + 2;
      rows = Math.floor(height / SPACING) + 2;
      offsetX = (width - (cols - 1) * SPACING) / 2;
      offsetY = (height - (rows - 1) * SPACING) / 2;
      energy = new Float32Array(cols * rows);
    };

    const draw = (now, dt) => {
      ctx.clearRect(0, 0, width, height);

      // Theme-matched dot colors (monochrome base -> Precision Cobalt wake)
      const baseRgb = isDark ? [148, 155, 168] : [15, 17, 21];
      const accentRgb = isDark ? [51, 109, 255] : [0, 71, 255];
      const baseAlpha = isDark ? 0.22 : 0.14;

      const decay = Math.exp(-5.2 * dt);
      let anyMotion = false;

      // Prune finished ripples
      while (ripples.length > 0 && now - ripples[0].start > RIPPLE_DURATION) {
        ripples.shift();
      }
      if (ripples.length > 0) anyMotion = true;

      for (let r = 0; r < rows; r++) {
        const y = offsetY + r * SPACING;
        for (let c = 0; c < cols; c++) {
          const x = offsetX + c * SPACING;
          const idx = r * cols + c;

          // Decay existing wake trail
          let e = energy[idx] * decay;

          // Inject cursor swipe wake
          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < WAKE_RADIUS * WAKE_RADIUS) {
              const dist = Math.sqrt(distSq);
              const falloff = 1 - dist / WAKE_RADIUS;
              const boost = Math.min(1, 0.35 + pointer.speed * 0.018);
              const target = falloff * falloff * boost;
              if (target > e) e = target;
            }
          }

          if (e < 0.002) e = 0;
          else anyMotion = true;
          energy[idx] = e;

          // Compute click shockwave ring influence
          let wave = 0;
          let pushX = 0;
          let pushY = 0;
          for (let k = 0; k < ripples.length; k++) {
            const rip = ripples[k];
            const age = now - rip.start;
            const radius = age * RIPPLE_SPEED;
            const dx = x - rip.x;
            const dy = y - rip.y;
            const dist = Math.hypot(dx, dy);
            const delta = dist - radius;

            if (Math.abs(delta) < RIPPLE_BAND * 2) {
              const fade = 1 - age / RIPPLE_DURATION;
              const envelope = Math.exp(-(delta * delta) / (2 * RIPPLE_BAND * RIPPLE_BAND));
              const ringVal = envelope * fade * fade;
              if (ringVal > wave) wave = ringVal;
              if (dist > 0.01) {
                pushX += (dx / dist) * ringVal * 4.5;
                pushY += (dy / dist) * ringVal * 4.5;
              }
            }
          }

          const intensity = Math.min(1, e + wave * 1.15);
          const radius = BASE_RADIUS + intensity * MAX_EXTRA_RADIUS;

          // Subtle directional drift along swipe velocity
          const shiftX = pushX + (e > 0.02 ? pointer.vx * e * 0.14 : 0);
          const shiftY = pushY + (e > 0.02 ? pointer.vy * e * 0.14 : 0);

          const cr = Math.round(baseRgb[0] + (accentRgb[0] - baseRgb[0]) * intensity);
          const cg = Math.round(baseRgb[1] + (accentRgb[1] - baseRgb[1]) * intensity);
          const cb = Math.round(baseRgb[2] + (accentRgb[2] - baseRgb[2]) * intensity);
          const alpha = baseAlpha + intensity * (isDark ? 0.72 : 0.65);

          ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x + shiftX, y + shiftY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dampen pointer velocity between moves
      pointer.vx *= 0.86;
      pointer.vy *= 0.86;
      pointer.speed *= 0.86;

      return anyMotion || pointer.active;
    };

    const frame = (now) => {
      raf = 0;
      if (!visible) return;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now;
      const keepRunning = draw(now, dt);
      if (keepRunning && !reduceMotion) {
        raf = requestAnimationFrame(frame);
      }
    };

    const start = () => {
      if (!raf && visible) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const getLocal = (e) => {
      const rect = root.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      const pt = getLocal(e);
      if (pointer.active) {
        pointer.vx = Math.max(-45, Math.min(45, pt.x - pointer.x));
        pointer.vy = Math.max(-45, Math.min(45, pt.y - pointer.y));
        pointer.speed = Math.hypot(pointer.vx, pointer.vy);
      }
      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.active = true;
      start();
    };

    const onLeave = () => {
      pointer.active = false;
      start();
    };

    const onDown = (e) => {
      if (e.target.closest('a, button, input, textarea, select')) return;
      const pt = getLocal(e);
      ripples.push({ x: pt.x, y: pt.y, start: performance.now() });
      if (ripples.length > 4) ripples.shift();
      start();
    };

    resize();
    draw(performance.now(), 0.016);
    canvas.style.opacity = '1';

    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw(performance.now(), 0.016);
    });
    resizeObserver.observe(root);

    // Watch <html class="dark"> changes triggered by ThemeSwitch
    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
      draw(performance.now(), 0.016);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && document.visibilityState === 'visible';
      if (visible) start();
    });
    intersection.observe(root);

    if (!reduceMotion) {
      root.addEventListener('pointermove', onMove);
      root.addEventListener('pointerleave', onLeave);
      root.addEventListener('pointerdown', onDown);
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      intersection.disconnect();
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return (
    <div ref={rootRef} className={`relative overflow-hidden ${className}`}>
      {/* Halftone Dot Membrane Layer (softly masked into page edges) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <canvas
          ref={canvasRef}
          className="h-full w-full opacity-0 transition-opacity duration-500 ease-out"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 75% at 50% 42%, #000 35%, transparent 100%)',
            maskImage:
              'radial-gradient(ellipse 80% 75% at 50% 42%, #000 35%, transparent 100%)',
          }}
        />
      </div>

      {/* Foreground Hero Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
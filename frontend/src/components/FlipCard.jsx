import { useCallback, useEffect, useId, useRef, useState } from 'react';

const DEG_PER_PX = 0.55;
const STIFFNESS = 170;
const DAMPING = 20;
const PROJECTION = 0.22;
const FLICK_SPEED = 450;
const MAX_HALF_TURNS = 4;
const DRAG_SLOP = 5;
const LIFT = 28;
const TILT = 4.5;
const THICKNESS = 6;
const SLICES = 6;
const SLICE_DEPTHS = Array.from(
  { length: SLICES },
  (_, i) => -THICKNESS / 2 + (THICKNESS * (i + 0.5)) / SLICES
);
const SUBSTEP = 1 / 240;
const VELOCITY_WINDOW = 80;
// Regular buttons (Select tier) stay clickable without flipping; [data-flip] buttons flip the card
const INTERACTIVE = 'button:not([data-flip]), a, input, select, textarea, [data-no-flip]';

const mod2 = (n) => ((n % 2) + 2) % 2;
const sideOf = (angle) => mod2(Math.round(angle / 180)) === 1;
const nearestFace = (angle) => Math.round(angle / 180) * 180;

function cardTransform(angle, lift) {
  return `translateZ(${lift.toFixed(2)}px) rotateY(${angle.toFixed(2)}deg)`;
}

function paintLight(sin, bands, shades) {
  const turn = Math.abs(sin);
  const shift = `${(sin * 140).toFixed(1)}%`;
  const transform = `translateX(${shift}) rotate(18deg)`;
  for (const band of bands) {
    if (band) {
      band.style.opacity = (turn * 0.1).toFixed(3);
      band.style.transform = transform;
    }
  }
  for (const shade of shades) {
    if (shade) {
      shade.style.opacity = (turn * 0.12).toFixed(3);
    }
  }
}

function releaseVelocity(samples, now) {
  const last = samples[samples.length - 1];
  if (!last || now - last.t > VELOCITY_WINDOW) return 0;
  const first = samples.find((p) => last.t - p.t <= VELOCITY_WINDOW);
  if (!first || last.t <= first.t) return 0;
  return ((last.a - first.a) / (last.t - first.t)) * 1000;
}

export default function FlipCard({
  front,
  back,
  label = 'Pricing package',
  featured = false,
  className = '',
}) {
  const [backVisible, setBackVisible] = useState(false);
  const hintId = useId();

  const rootRef = useRef(null);
  const tiltRef = useRef(null);
  const cardRef = useRef(null);
  const shadowRef = useRef(null);
  const frontBandRef = useRef(null);
  const backBandRef = useRef(null);
  const frontShadeRef = useRef(null);
  const backShadeRef = useRef(null);
  const backVisibleRef = useRef(false);

  const sim = useRef({
    angle: 0,
    velocity: 0,
    target: 0,
    raf: 0,
    last: 0,
    reduceMotion: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startAngle: 0,
    dragging: false,
    samples: [],
  });

  const render = useCallback(() => {
    const s = sim.current;
    const rad = (s.angle * Math.PI) / 180;
    const sin = Math.sin(rad);
    const turn = Math.abs(sin);
    const facing = Math.abs(Math.cos(rad));

    if (cardRef.current) {
      cardRef.current.style.transform = cardTransform(s.angle, turn * LIFT);
    }
    if (shadowRef.current) {
      const narrow = (0.18 + 0.82 * facing).toFixed(3);
      const soft = (1 - turn * 0.12).toFixed(3);
      shadowRef.current.style.transform = `scale(${narrow}, ${soft})`;
      shadowRef.current.style.opacity = (1 - turn * 0.45).toFixed(3);
    }
    paintLight(
      sin,
      [frontBandRef.current, backBandRef.current],
      [frontShadeRef.current, backShadeRef.current]
    );

    const showsBack = sideOf(s.angle);
    if (showsBack !== backVisibleRef.current) {
      backVisibleRef.current = showsBack;
      setBackVisible(showsBack);
    }
  }, []);

  const settle = useCallback(() => {
    const s = sim.current;
    if (s.reduceMotion) {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      s.target = sideOf(s.target) ? 180 : 0;
      s.angle = s.target;
      s.velocity = 0;
      render();
      return;
    }
    if (!s.raf) {
      s.last = performance.now();

      function runStep(now) {
        const dt = Math.min(0.05, (now - s.last) / 1000);
        s.last = now;
        const n = Math.max(1, Math.ceil(dt / SUBSTEP));
        const h = dt / n;
        for (let i = 0; i < n; i++) {
          const force = -STIFFNESS * (s.angle - s.target) - DAMPING * s.velocity;
          s.velocity += force * h;
          s.angle += s.velocity * h;
        }
        if (Math.abs(s.angle - s.target) < 0.05 && Math.abs(s.velocity) < 0.5) {
          s.target = sideOf(s.target) ? 180 : 0;
          s.angle = s.target;
          s.velocity = 0;
          s.raf = 0;
          render();
          return;
        }
        render();
        s.raf = requestAnimationFrame(runStep);
      }

      s.raf = requestAnimationFrame(runStep);
    }
  }, [render]);

  const flipBy = useCallback(
    (direction) => {
      sim.current.target = nearestFace(sim.current.target) + 180 * direction;
      settle();
    },
    [settle]
  );

  useEffect(() => {
    const s = sim.current;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    s.reduceMotion = query.matches;
    const onChange = () => {
      s.reduceMotion = query.matches;
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, []);

  const setTilt = (x, y) => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = `rotateX(${(-y * TILT).toFixed(2)}deg) rotateY(${(x * TILT).toFixed(2)}deg)`;
    }
  };

  const onPointerDown = (e) => {
    const s = sim.current;
    if (s.pointerId !== null || e.button !== 0 || e.target.closest(INTERACTIVE)) return;
    s.pointerId = e.pointerId;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.startAngle = s.angle;
    s.dragging = false;
    s.samples = [{ t: e.timeStamp, a: s.angle }];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    const s = sim.current;
    if (s.pointerId !== e.pointerId) {
      if (e.pointerType !== 'mouse' || s.reduceMotion || !rootRef.current) return;
      const r = rootRef.current.getBoundingClientRect();
      setTilt(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        ((e.clientY - r.top) / r.height) * 2 - 1
      );
      return;
    }
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (!s.dragging) {
      if (Math.hypot(dx, dy) < DRAG_SLOP) return;
      s.dragging = true;
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      s.velocity = 0;
      setTilt(0, 0);
    }
    s.angle = s.startAngle + dx * DEG_PER_PX;
    s.samples.push({ t: e.timeStamp, a: s.angle });
    if (s.samples.length > 8) s.samples.shift();
    render();
  };

  const release = (e, cancelled) => {
    const s = sim.current;
    if (s.pointerId !== e.pointerId) return;
    s.pointerId = null;
    if (!s.dragging) {
      if (!cancelled) {
        const flipBtn = e.target.closest('[data-flip]');
        if (flipBtn) {
          flipBy(flipBtn.dataset.flip === 'back' ? -1 : 1);
        } else {
          const r = e.currentTarget.getBoundingClientRect();
          flipBy(e.clientX > r.left + r.width / 2 ? 1 : -1);
        }
      }
      return;
    }
    s.dragging = false;
    const velocity = cancelled ? 0 : releaseVelocity(s.samples, e.timeStamp);
    const from = nearestFace(s.startAngle);
    let target = nearestFace(s.angle + velocity * PROJECTION);
    if (Math.abs(velocity) > FLICK_SPEED && target === from) {
      target = from + 180 * Math.sign(velocity);
    }
    const limit = MAX_HALF_TURNS * 180;
    target = Math.max(from - limit, Math.min(from + limit, target));
    s.velocity = velocity;
    sim.current.target = target;
    settle();
  };

  const onKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flipBy(1);
    }
  };

  const onClick = (e) => {
    const flipBtn = e.target.closest('[data-flip]');
    if (e.detail === 0 && flipBtn) {
      flipBy(flipBtn.dataset.flip === 'back' ? -1 : 1);
    }
  };

  const faceClasses = `absolute inset-0 overflow-hidden rounded-2xl backface-hidden bg-venn-surface text-venn-ink border ${
    featured
      ? 'border-venn-cobalt shadow-[0_20px_50px_-24px_rgba(0,71,255,0.24)]'
      : 'border-venn-border'
  }`;

  return (
    <div
      ref={rootRef}
      role="group"
      tabIndex={0}
      aria-label={label}
      aria-describedby={hintId}
      aria-roledescription="flip card"
      onClick={onClick}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e, false)}
      onPointerCancel={(e) => release(e, true)}
      onLostPointerCapture={(e) => release(e, true)}
      onPointerLeave={() => {
        if (sim.current.pointerId === null) setTilt(0, 0);
      }}
      className={`group/flick relative w-full h-116 select-none rounded-2xl outline-none touch-pan-y perspective-distant focus-visible:ring-2 focus-visible:ring-venn-cobalt focus-visible:ring-offset-4 ${className}`}
    >
      {/* Floor shadow */}
      <div
        ref={shadowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[10%] -bottom-5 h-5 rounded-[50%] bg-black/15 dark:bg-black/60 blur-md"
      />

      <div
        ref={tiltRef}
        className="relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] transform-3d"
      >
        <div
          ref={cardRef}
          style={{ transform: cardTransform(0, 0) }}
          className="relative h-full w-full cursor-grab rounded-2xl transform-3d group-active/flick:cursor-grabbing"
        >
          {/* 3D thickness slices */}
          {SLICE_DEPTHS.map((z) => (
            <div
              key={z}
              aria-hidden="true"
              className={`absolute inset-0 rounded-2xl ${
                featured ? 'bg-venn-cobalt/35' : 'bg-venn-border'
              }`}
              style={{ transform: `translateZ(${z.toFixed(3)}px)` }}
            />
          ))}

          {/* Front Face */}
          <div
            aria-hidden={backVisible || undefined}
            inert={backVisible}
            className={faceClasses}
            style={{ transform: `translateZ(${THICKNESS / 2}px)` }}
          >
            {front}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div ref={frontShadeRef} className="absolute inset-0 bg-black opacity-0" />
              <div ref={frontBandRef} className="h-[220%] w-1/3 shrink-0 bg-white opacity-0" />
            </div>
          </div>

          {/* Back Face */}
          <div
            aria-hidden={!backVisible || undefined}
            inert={!backVisible}
            className={faceClasses}
            style={{ transform: `rotateY(180deg) translateZ(${THICKNESS / 2}px)` }}
          >
            {back}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div ref={backShadeRef} className="absolute inset-0 bg-black opacity-0" />
              <div ref={backBandRef} className="h-[220%] w-1/3 shrink-0 bg-white opacity-0" />
            </div>
          </div>
        </div>
      </div>

      <span id={hintId} className="sr-only">
        Click, drag, or press Enter to flip and inspect timeline and guarantee details.
      </span>
    </div>
  );
}
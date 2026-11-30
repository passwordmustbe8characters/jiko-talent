import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Check, MoveHorizontal } from 'lucide-react';
import { MotionConfig, useReducedMotion } from 'motion/react';

const TILTS = [0, -2.2, 1.8, -1.2];
const SLOT_Y = 10;
const SLOT_SCALE = 0.036;
const MAX_SLOT = TILTS.length - 1;
const MAX_DRAG_ROTATION = 18;
const THROW_VELOCITY = 0.48;
const THROW_DISTANCE = 0.34;
const TAP_SLOP = 5;
const VELOCITY_WINDOW = 90;

const HOME = { k: 420, c: 30 };
const FLIGHT = { k: 150, c: 15 };
const RETURN = { k: 240, c: 26 };
const TOP_Z = 1000;

function slotPose(depth) {
  const d = Math.min(depth, MAX_SLOT);
  return { x: 0, y: d * SLOT_Y, r: TILTS[d] ?? 0, s: 1 - d * SLOT_SCALE };
}

function lerpPose(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    r: a.r + (b.r - a.r) * t,
    s: a.s + (b.s - a.s) * t,
  };
}

function poseTransform({ x, y, r, s }) {
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${r.toFixed(3)}deg) scale(${s.toFixed(4)})`;
}

function makeBody(depth) {
  const pose = slotPose(depth);
  return {
    ...pose,
    vx: 0,
    vy: 0,
    vr: 0,
    vs: 0,
    phase: 'rest',
    out: pose,
    dx: 1,
    dy: 0,
    z: null,
    apexZ: null,
  };
}

function springAxis(value, velocity, target, spring, dt) {
  const accel = -spring.k * (value - target) - spring.c * velocity;
  const v = velocity + accel * dt;
  return [value + v * dt, v];
}

function stepBody(body, target, dt) {
  const spring = body.phase === 'out' ? FLIGHT : body.phase === 'return' ? RETURN : HOME;
  const steps = Math.max(1, Math.ceil(dt * 240));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    [body.x, body.vx] = springAxis(body.x, body.vx, target.x, spring, h);
    [body.y, body.vy] = springAxis(body.y, body.vy, target.y, spring, h);
    [body.r, body.vr] = springAxis(body.r, body.vr, target.r, spring, h);
    [body.s, body.vs] = springAxis(body.s, body.vs, target.s, spring, h);
  }
}

function isSettled(body, target) {
  return (
    Math.abs(body.x - target.x) < 0.1 &&
    Math.abs(body.y - target.y) < 0.1 &&
    Math.abs(body.r - target.r) < 0.02 &&
    Math.abs(body.s - target.s) < 0.0005 &&
    Math.abs(body.vx) + Math.abs(body.vy) < 2 &&
    Math.abs(body.vr) < 1 &&
    Math.abs(body.vs) < 0.01
  );
}

function clearance(w, h, ux, uy) {
  const along = Math.min(
    ux === 0 ? Infinity : w / Math.abs(ux),
    uy === 0 ? Infinity : h / Math.abs(uy)
  );
  return along + 24;
}

function releaseVelocity(samples) {
  const last = samples[samples.length - 1];
  const first = samples.find((s) => last && last.t - s.t <= VELOCITY_WINDOW);
  if (!first || !last || last.t - first.t < 8) return { vx: 0, vy: 0 };
  const dt = last.t - first.t;
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
}

export default function FinalistDeck({ candidates, onChange }) {
  const count = candidates.length;
  const [order, setOrder] = useState(() => candidates.map((_, i) => i));
  const reduceMotion = useReducedMotion();

  const orderRef = useRef(order);
  const bodies = useRef(candidates.map((_, i) => makeBody(i)));
  const nodes = useRef([]);
  const drag = useRef(null);
  const progress = useRef(0);
  const raf = useRef(0);
  const last = useRef(0);
  const reduced = useRef(false);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
    reduced.current = reduceMotion === true;
  }, [onChange, reduceMotion]);

  const write = useCallback((index, depth) => {
    const node = nodes.current[index];
    const body = bodies.current[index];
    if (!node || !body) return;
    node.style.transform = poseTransform(body);
    node.style.zIndex = String(body.z ?? orderRef.current.length - depth);
    node.dataset.state = body.phase === 'drag' ? 'drag' : body.phase === 'rest' ? 'rest' : 'fly';
  }, []);

  const targetFor = useCallback((body, depth) => {
    if (body.phase === 'out') return body.out;
    const pose = slotPose(depth);
    if (depth > 0 && progress.current > 0) {
      return lerpPose(pose, slotPose(depth - 1), progress.current * 0.6);
    }
    return pose;
  }, []);

  const advance = useCallback(
    (index, depth, dt) => {
      const body = bodies.current[index];
      if (!body) return false;
      if (body.phase === 'drag') {
        write(index, depth);
        return true;
      }
      if (reduced.current && body.phase === 'out') {
        body.phase = 'rest';
        body.z = null;
      }
      const target = targetFor(body, depth);
      if (reduced.current) {
        Object.assign(body, target, { vx: 0, vy: 0, vr: 0, vs: 0 });
      } else {
        stepBody(body, target, dt);
      }
      if (body.phase === 'out' && body.vx * body.dx + body.vy * body.dy <= 0) {
        body.phase = 'return';
        body.z = body.apexZ;
      }
      const settled = isSettled(body, target);
      if (settled && body.phase !== 'out') {
        body.phase = 'rest';
        body.z = null;
      }
      write(index, depth);
      return !settled;
    },
    [targetFor, write]
  );

  const kick = useCallback(() => {
    if (raf.current) return;
    last.current = performance.now();

    function runFrame(now) {
      const dt = Math.min((now - last.current) / 1000, 1 / 30);
      last.current = now;
      let active = false;
      orderRef.current.forEach((index, depth) => {
        if (advance(index, depth, dt)) active = true;
      });
      raf.current = active ? requestAnimationFrame(runFrame) : 0;
    }

    raf.current = requestAnimationFrame(runFrame);
  }, [advance]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const commitOrder = useCallback(
    (next) => {
      orderRef.current = next;
      setOrder(next);
      const top = candidates[next[0] ?? 0];
      if (top) onChangeRef.current?.(top);
      kick();
    },
    [candidates, kick]
  );

  const throwTop = useCallback(
    (vx, vy, fx, fy) => {
      const current = orderRef.current;
      const index = current[0];
      if (index === undefined || current.length < 2) return;
      const body = bodies.current[index];
      const node = nodes.current[index];
      if (!body) return;
      const speed = Math.hypot(vx, vy);
      const rawX = speed > 0.05 ? vx : fx;
      const rawY = speed > 0.05 ? vy : fy;
      const norm = Math.hypot(rawX, rawY) || 1;
      const ux = rawX / norm;
      const uy = rawY / norm;
      const w = node?.offsetWidth ?? 270;
      const h = node?.offsetHeight ?? 340;
      const distance = clearance(w, h, ux, uy) + Math.min(speed * 50, 90);
      const launch = Math.max(speed, 0.9) * 1000;
      body.phase = 'out';
      body.dx = ux;
      body.dy = uy;
      body.out = {
        x: ux * distance,
        y: uy * distance,
        r: Math.max(-36, Math.min(36, body.r + ux * 24)),
        s: 1,
      };
      body.vx = ux * launch;
      body.vy = uy * launch;
      body.vr += ux * launch * 0.04;
      body.z = TOP_Z;
      body.apexZ = null;
      commitOrder([...current.slice(1), index]);
    },
    [commitOrder]
  );

  const bringBack = useCallback(() => {
    const current = orderRef.current;
    const index = current[current.length - 1];
    if (index === undefined || current.length < 2) return;
    const body = bodies.current[index];
    const node = nodes.current[index];
    if (!body) return;
    const ux = -0.97;
    const uy = -0.22;
    const w = node?.offsetWidth ?? 270;
    const h = node?.offsetHeight ?? 340;
    const distance = clearance(w, h, ux, uy) + 18;
    body.phase = 'out';
    body.dx = ux;
    body.dy = uy;
    body.out = { x: ux * distance, y: uy * distance, r: -14, s: 1 };
    body.vx = ux * 1100;
    body.vy = uy * 1100;
    body.z = 0;
    body.apexZ = TOP_Z - 1;
    commitOrder([index, ...current.slice(0, -1)]);
  }, [commitOrder]);

  const cycle = useCallback(
    (dir) => (dir === 1 ? throwTop(1.25, -0.3, 1, 0) : bringBack()),
    [throwTop, bringBack]
  );

  const handlePointerDown = (e, index) => {
    if (drag.current || orderRef.current[0] !== index) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const body = bodies.current[index];
    if (!body) return;
    const node = e.currentTarget;
    const rect = node.getBoundingClientRect();
    node.setPointerCapture(e.pointerId);
    drag.current = {
      pointerId: e.pointerId,
      index,
      startX: e.clientX,
      startY: e.clientY,
      baseX: body.x,
      baseY: body.y,
      width: node.offsetWidth,
      lever: e.clientY - rect.top < rect.height / 2 ? 1 : -1,
      moved: false,
      samples: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
    };
  };

  const handlePointerMove = (e) => {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < TAP_SLOP) return;
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        return;
      }
    }
    const body = bodies.current[current.index];
    if (!body) return;
    current.moved = true;
    current.samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    if (current.samples.length > 24) current.samples.shift();
    body.phase = 'drag';
    body.x = current.baseX + dx;
    body.y = current.baseY + dy;
    body.s = 1;
    body.r =
      Math.max(-1, Math.min(1, body.x / current.width)) * MAX_DRAG_ROTATION * current.lever;
    body.vx = 0;
    body.vy = 0;
    body.vr = 0;
    body.vs = 0;
    progress.current = Math.min(
      Math.hypot(body.x, body.y) / (current.width * THROW_DISTANCE),
      1
    );
    kick();
  };

  const handlePointerUp = (e, cancelled = false) => {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    drag.current = null;
    progress.current = 0;
    const body = bodies.current[current.index];
    if (!body || !current.moved) {
      kick();
      return;
    }
    if (cancelled) {
      body.phase = 'rest';
      kick();
      return;
    }
    const { vx, vy } = releaseVelocity(current.samples);
    const speed = Math.hypot(vx, vy);
    const distance = Math.hypot(body.x, body.y);
    const heading = distance > 0 ? (vx * body.x + vy * body.y) / distance : 0;
    const fast = speed > THROW_VELOCITY && heading > -0.2;
    const far = distance > current.width * THROW_DISTANCE && heading > -0.3;
    if (fast || far) {
      throwTop(vx, vy, body.x / (distance || 1), body.y / (distance || 1));
      return;
    }
    body.phase = 'rest';
    body.vx = vx * 1000;
    body.vy = vy * 1000;
    body.vr = ((vx * 1000) / current.width) * MAX_DRAG_ROTATION * current.lever;
    kick();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      cycle(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      cycle(-1);
    }
  };

  const topIndex = order[0] ?? 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col items-center justify-center py-4 select-none">
        <div className="mb-4 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-venn-muted">
          <MoveHorizontal className="w-3.5 h-3.5 text-venn-cobalt" />
          Drag or flick card to cycle finalists
        </div>

        {/* Stacked Cards */}
        <div className="relative w-66.25 sm:w-71.25 h-85">
          {candidates.map((c, index) => {
            const depth = order.indexOf(index);
            const isTop = depth === 0;
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={isTop ? 0 : -1}
                aria-label={`Finalist #${c.rank} ${c.name}, ${c.role}. Drag or use arrow keys to cycle.`}
                data-state="rest"
                onKeyDown={handleKeyDown}
                onPointerDown={(e) => handlePointerDown(e, index)}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => handlePointerUp(e)}
                onPointerCancel={(e) => handlePointerUp(e, true)}
                onLostPointerCapture={(e) => handlePointerUp(e, true)}
                ref={(node) => {
                  nodes.current[index] = node;
                }}
                style={{
                  transform: poseTransform(slotPose(index)),
                  zIndex: count - index,
                }}
                className={`absolute inset-0 origin-bottom touch-pan-y rounded-2xl will-change-transform outline-none transition-shadow duration-200 border border-venn-border bg-venn-surface p-5 flex flex-col justify-between shadow-[0_8px_24px_-12px_rgba(15,17,21,0.18)] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)] data-[state=drag]:shadow-[0_28px_50px_-16px_rgba(0,71,255,0.28)] data-[state=fly]:shadow-[0_28px_50px_-16px_rgba(15,17,21,0.3)] focus-visible:ring-2 focus-visible:ring-venn-cobalt ${
                  isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-venn-muted">
                    FINALIST #0{c.rank}
                  </span>
                  <span className="font-mono text-xs tabular-nums font-semibold bg-venn-cobalt-tint text-venn-cobalt px-2 py-0.5 rounded-md">
                    {c.overall} / 10
                  </span>
                </div>

                <div className="my-3 relative rounded-xl bg-venn-canvas border border-venn-border p-4 overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-venn-cobalt/10 blur-xl"
                  />
                  <div className="flex items-center gap-3.5 relative z-10">
                    <div className="w-12 h-12 rounded-xl bg-venn-ink text-venn-canvas font-display font-semibold text-base flex items-center justify-center shrink-0">
                      {c.initials}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-display font-semibold text-base text-venn-ink truncate">
                        {c.name}
                      </h4>
                      <p className="text-xs text-venn-muted truncate">{c.role}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 relative z-10">
                    {c.stack.map((tool) => (
                      <span
                        key={tool}
                        className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-venn-surface border border-venn-border text-venn-ink"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-venn-muted">{c.city}</span>
                    <span className="font-mono tabular-nums font-medium text-venn-ink">
                      {c.salary}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-venn-border flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <Check className="w-3 h-3" /> {c.badge}
                    </span>
                    <span className="font-mono text-[10px] text-venn-muted tabular-nums">
                      CLIP {c.clipDuration}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-7 flex items-center justify-between w-66.25 sm:w-71.25">
          <button
            type="button"
            onClick={() => cycle(-1)}
            aria-label="Previous finalist"
            className="w-9 h-9 rounded-full border border-venn-border bg-venn-surface hover:border-venn-cobalt text-venn-ink flex items-center justify-center transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <p className="font-mono text-xs tabular-nums text-venn-muted">
            <span className="text-venn-ink font-semibold">
              {String(topIndex + 1).padStart(2, '0')}
            </span>{' '}
            / {String(count).padStart(2, '0')}
          </p>
          <button
            type="button"
            onClick={() => cycle(1)}
            aria-label="Next finalist"
            className="w-9 h-9 rounded-full border border-venn-border bg-venn-surface hover:border-venn-cobalt text-venn-ink flex items-center justify-center transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
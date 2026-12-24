import { useEffect, useRef } from 'react';
import { LANE_INFO, LANES } from '../core/lanes.ts';
import { KAWUNG_PETAL } from './kawungPetal.ts';

interface Petal {
  x: number;
  y: number;
  /** Pixels per second. */
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  color: string;
}

/** Lets the score card land first. */
const DELAY_MS = 450;
const GRAVITY = 900;
/** Share of its speed a petal keeps each second. Petals flutter down rather than drop. */
const DRAG = 0.3;

/** Throws kawung petals up from both bottom corners of the window, once. */
export function PetalBurst({ count }: { count: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { innerWidth: width, innerHeight: height, devicePixelRatio: ratio } = window;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.scale(ratio, ratio);

    const shape = new Path2D(KAWUNG_PETAL);
    let petals = Array.from({ length: count }, (_, index) => createPetal(index, width, height));
    let last = performance.now() + DELAY_MS;

    let frame = requestAnimationFrame(function draw(now) {
      const seconds = Math.min(0.05, Math.max(0, now - last) / 1000);
      if (now > last) last = now;
      context.clearRect(0, 0, width, height);
      for (const petal of petals) {
        move(petal, seconds);
        context.save();
        context.translate(petal.x, petal.y);
        context.rotate(petal.angle);
        context.scale(petal.size / 40, petal.size / 40);
        context.translate(-28, -28);
        context.fillStyle = petal.color;
        context.fill(shape);
        context.restore();
      }
      petals = petals.filter(({ y, vy }) => y < height + 60 || vy < 0);
      if (petals.length > 0) frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [count]);

  return <canvas ref={canvasRef} className="petal-burst" />;
}

function createPetal(index: number, width: number, height: number): Petal {
  const fromLeft = index % 2 === 0;
  const lane = LANES[index % LANES.length] ?? 0;
  const between = (low: number, high: number) => low + Math.random() * (high - low);
  return {
    x: fromLeft ? -20 : width + 20,
    y: height + 20,
    vx: between(0.1, 1.1) * width * (fromLeft ? 1 : -1),
    vy: -between(1, 2.1) * Math.max(height, 600),
    angle: between(0, Math.PI * 2),
    spin: between(-7, 7),
    size: between(14, 30),
    color: LANE_INFO[lane].color,
  };
}

function move(petal: Petal, seconds: number): void {
  const kept = DRAG ** seconds;
  petal.vx *= kept;
  petal.vy = petal.vy * kept + GRAVITY * seconds;
  petal.x += petal.vx * seconds;
  petal.y += petal.vy * seconds;
  petal.angle += petal.spin * seconds;
}

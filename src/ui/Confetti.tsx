/**
 * Pluie de confettis de fin de seance.
 *
 * Dessinee a la main sur un canvas : une bibliotheque pour trois secondes
 * d'animation alourdirait l'app pour rien. Deux salves partent des coins bas
 * de l'ecran et se croisent, puis les confettis retombent en tournoyant.
 * Couleurs de la marque, pas d'arc-en-ciel criard.
 *
 * Rien du tout si l'utilisateur a demande moins d'animations au systeme.
 */

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const COLORS = ['#0A84FF', '#4DA3FF', '#10B981', '#F59E0B', '#FBBF24', '#8B5CF6', '#F472B6'];
const COUNT = 150;
const DURATION_MS = 3600;
/** Resistance de l'air, par milliseconde : la salve ralentit en un quart de seconde. */
const DRAG = 0.004;
/** Gravite : avec la resistance, les confettis tombent a ~180 px/s, en flottant. */
const GRAVITY = 0.00072;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  /** Phase du retournement : le confetti montre sa tranche puis sa face. */
  flip: number;
  flipSpeed: number;
  round: boolean;
}

function burst(width: number, height: number): Piece[] {
  return Array.from({ length: COUNT }, (_, i) => {
    const left = i % 2 === 0;
    // Vers le haut et vers le centre, avec de l'ecart pour que ca s'ouvre en eventail.
    const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9;
    // Monte d'environ la moitie de l'ecran : la distance parcourue vaut vitesse / resistance.
    const speed = (0.7 + Math.random() * 0.45) * height * 0.55 * DRAG;
    return {
      x: left ? -10 : width + 10,
      y: height * 0.82,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.012,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 0.006 + Math.random() * 0.01,
      round: Math.random() < 0.25,
    };
  });
}

export default function Confetti({ fire }: { fire: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (fire === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const pieces = burst(width, height);
    const start = performance.now();
    let last = start;
    let frame = 0;

    const draw = (t: number) => {
      const dt = Math.min(32, t - last);
      last = t;
      const elapsed = t - start;
      ctx.clearRect(0, 0, width, height);
      // Les dernieres 800 ms, tout s'efface en douceur plutot que de disparaitre net.
      ctx.globalAlpha = Math.max(0, Math.min(1, (DURATION_MS - elapsed) / 800));

      for (const p of pieces) {
        p.vx -= p.vx * DRAG * dt;
        p.vy += (GRAVITY - p.vy * DRAG) * dt;
        p.x += p.vx * dt + Math.sin(p.flip) * 0.25;
        p.y += p.vy * dt;
        p.rotation += p.spin * dt;
        p.flip += p.flipSpeed * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(1, Math.cos(p.flip));
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }

      if (elapsed < DURATION_MS) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [fire]);

  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[60]"
      style={{ width: '100vw', height: '100vh' }}
    />,
    document.body,
  );
}

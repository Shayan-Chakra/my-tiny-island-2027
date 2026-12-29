import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import { TROPHIES_CATALOG } from '../../utils/xp';

export interface ToastDetail {
  title: string;
  subtitle?: string;
  kind?: 'info' | 'success' | 'warn';
}

export interface XpFloatDetail {
  amount: number;
  label?: string;
  x?: number;
  y?: number;
}

interface ActiveToast extends ToastDetail {
  id: number;
}

interface ActiveXp extends XpFloatDetail {
  id: number;
  x: number;
  y: number;
}

interface ConfettiPiece {
  id: number;
  left: number;
  top: number;
  color: string;
  dx: number;
  dy: number;
  rot: number;
  size: number;
}

const CONFETTI_COLORS = ['#ffd15c', '#ff8a5c', '#8ec5ff', '#5be0a5', '#b9a2ff', '#ff7eb6'];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const FeedbackOverlays: React.FC = () => {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const [xpFloats, setXpFloats] = useState<ActiveXp[]>([]);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);

  const idCounter = useRef(1);
  const tapSoundsOn = useIslandStore((s) => s.settings.tapSoundsOn);
  const lastAwardedTrophies = useIslandStore((s) => s.lastAwardedTrophies);
  const lastLeveledUpTo = useIslandStore((s) => s.lastLeveledUpTo);
  const prevTrophiesShown = useRef<Set<string>>(new Set());

  const tapSoundsRef = useRef(tapSoundsOn);
  tapSoundsRef.current = tapSoundsOn;

  useEffect(() => {
    const pushToast = (detail: ToastDetail) => {
      const id = idCounter.current++;
      setToasts((prev) => [...prev.slice(-2), { ...detail, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    };

    const onToast = (event: Event) => {
      const ce = event as CustomEvent<ToastDetail>;
      if (!ce.detail?.title) return;
      pushToast(ce.detail);
    };

    const onXp = (event: Event) => {
      const ce = event as CustomEvent<XpFloatDetail>;
      const amount = ce.detail?.amount ?? 0;
      if (!amount) return;

      const id = idCounter.current++;
      const x = ce.detail?.x ?? Math.round(window.innerWidth * 0.5);
      const y = ce.detail?.y ?? Math.round(window.innerHeight * 0.24);

      setXpFloats((prev) => [
        ...prev.slice(-5),
        { id, amount, label: ce.detail?.label, x, y },
      ]);

      if (tapSoundsRef.current) {
        audioEngine.playNote(amount >= 20 ? 783.99 : 659.25, 0, 0.2, 0.05);
      }

      window.setTimeout(() => {
        setXpFloats((prev) => prev.filter((item) => item.id !== id));
      }, 1100);
    };

    const onConfetti = () => {
      if (prefersReducedMotion()) return;
      const baseId = idCounter.current;
      idCounter.current += 30;
      const pieces: ConfettiPiece[] = Array.from({ length: 28 }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / 28 + Math.random() * 0.3;
        const speed = 90 + Math.random() * 140;
        return {
          id: baseId + idx,
          left: 50 + (Math.random() - 0.5) * 16,
          top: 38 + (Math.random() - 0.5) * 10,
          color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
          dx: Math.round(Math.cos(angle) * speed),
          dy: Math.round(Math.sin(angle) * speed + 70),
          rot: Math.round((Math.random() - 0.5) * 520),
          size: 7 + Math.round(Math.random() * 5),
        };
      });
      setConfetti((prev) => [...prev.slice(-30), ...pieces]);
      window.setTimeout(() => {
        const ids = new Set(pieces.map((p) => p.id));
        setConfetti((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 1450);
    };

    window.addEventListener('island:toast', onToast);
    window.addEventListener('island:xp', onXp);
    window.addEventListener('island:confetti', onConfetti);
    return () => {
      window.removeEventListener('island:toast', onToast);
      window.removeEventListener('island:xp', onXp);
      window.removeEventListener('island:confetti', onConfetti);
    };
  }, []);

  // Announce newly unlocked trophies automatically
  useEffect(() => {
    if (!lastAwardedTrophies || lastAwardedTrophies.length === 0) return;
    for (const trophyId of lastAwardedTrophies) {
      if (prevTrophiesShown.current.has(trophyId)) continue;
      prevTrophiesShown.current.add(trophyId);
      const def = TROPHIES_CATALOG.find((t) => t.id === trophyId);
      if (def) {
        window.dispatchEvent(
          new CustomEvent<ToastDetail>('island:toast', {
            detail: {
              title: `${def.icon} Trophy unlocked: ${def.name}`,
              subtitle: def.description,
              kind: 'success',
            },
          })
        );
      }
    }
  }, [lastAwardedTrophies]);

  // Trigger confetti automatically on level up
  useEffect(() => {
    if (lastLeveledUpTo !== null) {
      window.dispatchEvent(new CustomEvent('island:confetti'));
    }
  }, [lastLeveledUpTo]);

  const currentToast = toasts[toasts.length - 1] ?? null;

  return (
    <>
      {/* Toast region */}
      {currentToast && (
        <div
          id="toast"
          role="status"
          aria-live="polite"
          style={{
            borderColor:
              currentToast.kind === 'warn'
                ? 'rgba(255, 209, 92, 0.55)'
                : currentToast.kind === 'success'
                  ? 'rgba(91, 224, 165, 0.55)'
                  : 'var(--line)',
          }}
        >
          {currentToast.kind === 'success' ? (
            <CheckCircle2 size={18} color="var(--ok)" style={{ flexShrink: 0 }} />
          ) : currentToast.kind === 'warn' ? (
            <AlertTriangle size={18} color="var(--warn)" style={{ flexShrink: 0 }} />
          ) : (
            <Info size={18} color="var(--acc)" style={{ flexShrink: 0 }} />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{currentToast.title}</div>
            {currentToast.subtitle && (
              <div className="mut xs" style={{ marginTop: 1 }}>
                {currentToast.subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToasts((prev) => prev.filter((t) => t.id !== currentToast.id))}
            style={{
              marginLeft: 4,
              opacity: 0.7,
              display: 'inline-flex',
              padding: 2,
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Floating +XP labels */}
      {xpFloats.map((xp) => (
        <div
          key={xp.id}
          className="float-xp"
          style={{
            left: xp.x,
            top: xp.y,
            fontSize: 16,
            textAlign: 'center',
          }}
        >
          <div>{xp.amount > 0 ? `+${xp.amount} XP` : `${xp.amount} XP`}</div>
          {xp.label && (
            <div
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--ink)',
              }}
            >
              {xp.label}
            </div>
          )}
        </div>
      ))}

      {/* Confetti */}
      {confetti.length > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 9998,
            overflow: 'hidden',
          }}
        >
          {confetti.map((p) => (
            <span
              key={p.id}
              style={
                {
                  position: 'fixed',
                  left: `${p.left}%`,
                  top: `${p.top}%`,
                  width: p.size,
                  height: Math.max(5, Math.round(p.size * 0.65)),
                  borderRadius: 2,
                  background: p.color,
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}px`,
                  '--rot': `${p.rot}deg`,
                  animation: 'confetti-fall 1.35s cubic-bezier(0.18, 0.8, 0.3, 1) forwards',
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </>
  );
};

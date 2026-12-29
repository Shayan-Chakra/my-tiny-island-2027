import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Wind, Droplets, Minus, Plus } from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import type { MoodLevel } from '../../types/island';
import { XP_AWARDS } from '../../utils/xp';

export function emitIslandFeedback(opts: {
  toast?: { title: string; subtitle?: string; kind?: 'info' | 'success' | 'warn' };
  xp?: { amount: number; label?: string };
  confetti?: boolean;
}) {
  if (typeof window === 'undefined') return;
  if (opts.toast) {
    window.dispatchEvent(new CustomEvent('island:toast', { detail: opts.toast }));
  }
  if (opts.xp && opts.xp.amount > 0) {
    window.dispatchEvent(new CustomEvent('island:xp', { detail: opts.xp }));
  }
  if (opts.confetti) {
    window.dispatchEvent(new CustomEvent('island:confetti'));
  }
}

/* =========================================================
 * WATER TRACKER CARD
 * ========================================================= */
export const WaterTrackerCard: React.FC = () => {
  const water = useIslandStore((s) => s.today.water);
  const pourWater = useIslandStore((s) => s.pourWater);
  const removeWater = useIslandStore((s) => s.removeWater);
  const [pouring, setPouring] = useState(false);

  const handlePour = () => {
    if (water >= 8) return;
    setPouring(true);
    setTimeout(() => setPouring(false), 550);
    pourWater();
    const next = water + 1;
    emitIslandFeedback({
      xp: { amount: XP_AWARDS.WATER_GLASS, label: 'Hydration' },
      toast:
        next === 8
          ? { title: 'Hydrated!', subtitle: 'All 8 glasses logged today (+14 warmth)', kind: 'success' }
          : undefined,
      confetti: next === 8,
    });
  };

  const handleRemove = () => {
    if (water <= 0) return;
    removeWater();
  };

  const fillPct = (water / 8) * 100;

  return (
    <section className="card c4" aria-label="Water tracker">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: 18, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Droplets size={18} color="#8ec5ff" />
            Water
          </h3>
          <p className="xs mut">{water}/8 glasses • +{XP_AWARDS.WATER_GLASS} XP each</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn q sm"
            onClick={handleRemove}
            disabled={water <= 0}
            aria-label="Remove one glass of water"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="btn sm"
            onClick={handlePour}
            disabled={water >= 8}
            aria-label="Pour one glass of water"
          >
            <Plus size={14} />
            Pour
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* SVG Water Jug */}
        <svg viewBox="0 0 90 105" width="78" height="90" aria-hidden="true" style={{ flexShrink: 0 }}>
          <defs>
            <clipPath id="jugClip">
              <path d="M22 28 Q16 32 16 46 L14 86 Q14 96 26 96 L58 96 Q70 96 70 86 L68 46 Q68 32 62 28 Z" />
            </clipPath>
          </defs>
          {/* Handle */}
          <path
            d="M66 38 Q82 38 82 56 Q82 74 68 74"
            fill="none"
            stroke="var(--mut)"
            strokeOpacity="0.45"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Pour stream */}
          {pouring && (
            <path
              d="M22 20 Q12 10 8 36"
              fill="none"
              stroke="#8ec5ff"
              strokeWidth="4"
              strokeLinecap="round"
              style={{ animation: 'pop 500ms ease' }}
            />
          )}
          {/* Jug outline */}
          <path
            d="M20 22 L22 28 Q16 32 16 46 L14 86 Q14 96 26 96 L58 96 Q70 96 70 86 L68 46 Q68 32 62 28 L64 22 Z"
            fill="var(--in)"
            stroke="var(--line)"
            strokeWidth="2"
          />
          {/* Animated liquid */}
          <g clipPath="url(#jugClip)">
            <rect
              x="12"
              y={96 - (fillPct / 100) * 68}
              width="62"
              height="74"
              fill="#5bb5ff"
              fillOpacity="0.82"
              style={{ transition: 'y 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            <ellipse
              cx="42"
              cy={96 - (fillPct / 100) * 68}
              rx="28"
              ry="4"
              fill="#9fd6ff"
              fillOpacity={water > 0 ? 0.9 : 0}
              style={{ transition: 'cy 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </g>
          <text
            x="42"
            y="66"
            textAnchor="middle"
            fontSize="15"
            fontWeight="700"
            fill="var(--ink)"
          >
            {water}/8
          </text>
        </svg>

        {/* 8 Glass indicators */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, flex: 1 }}>
          {Array.from({ length: 8 }, (_, idx) => {
            const filled = idx < water;
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Glass ${idx + 1}${filled ? ' filled' : ' empty'}`}
                onClick={() => {
                  if (filled && idx === water - 1) {
                    handleRemove();
                  } else if (!filled) {
                    handlePour();
                  }
                }}
                style={{
                  height: 36,
                  borderRadius: 10,
                  background: filled ? 'rgba(91, 181, 255, 0.25)' : 'var(--in)',
                  border: filled ? '1px solid #8ec5ff' : '1px solid var(--line)',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 16,
                  transition: 'transform 140ms ease, background 200ms ease',
                }}
              >
                {filled ? '💧' : '🥛'}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/* =========================================================
 * MOOD TRACKER CARD
 * ========================================================= */
const MOOD_OPTIONS: Array<{ level: MoodLevel; label: string; emoji: string; color: string }> = [
  { level: 0, label: 'Rough', emoji: '😞', color: '#ff7a7a' },
  { level: 1, label: 'Low', emoji: '😕', color: '#ff9e6d' },
  { level: 2, label: 'Okay', emoji: '😐', color: '#ffd15c' },
  { level: 3, label: 'Good', emoji: '🙂', color: '#5be0a5' },
  { level: 4, label: 'Great', emoji: '😄', color: '#8ec5ff' },
];

export const MoodTrackerCard: React.FC = () => {
  const mood = useIslandStore((s) => s.today.mood);
  const setMood = useIslandStore((s) => s.setMood);

  const handleSelect = (level: MoodLevel) => {
    const wasNull = mood === null;
    if (mood === level) {
      setMood(null);
      return;
    }
    setMood(level);
    const chosen = MOOD_OPTIONS.find((m) => m.level === level);
    emitIslandFeedback({
      xp: wasNull ? { amount: XP_AWARDS.MOOD_LOG, label: 'Mood logged' } : undefined,
      toast: {
        title: `Feeling ${chosen?.label ?? 'checked in'}`,
        subtitle: wasNull ? `+${XP_AWARDS.MOOD_LOG} XP • +4 warmth` : 'Mood updated',
        kind: 'info',
      },
    });
  };

  return (
    <section className="card c6" aria-label="Mood tracker">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: 18 }}>Mood check-in</h3>
          <p className="xs mut">+{XP_AWARDS.MOOD_LOG} XP • +4 warmth</p>
        </div>
        {mood !== null && (
          <span className="chip" style={{ fontSize: 12 }}>
            {MOOD_OPTIONS[mood].emoji} {MOOD_OPTIONS[mood].label}
          </span>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
        {MOOD_OPTIONS.map((opt) => {
          const active = mood === opt.level;
          return (
            <button
              key={opt.level}
              type="button"
              onClick={() => handleSelect(opt.level)}
              aria-pressed={active}
              style={{
                padding: '10px 4px',
                borderRadius: 16,
                background: active ? `${opt.color}28` : 'var(--in)',
                border: active ? `2px solid ${opt.color}` : '1px solid var(--line)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                transform: active ? 'translateY(-2px)' : 'none',
                transition: 'all 160ms ease',
              }}
            >
              <span style={{ fontSize: 22 }}>{opt.emoji}</span>
              <span className="xs" style={{ fontWeight: active ? 700 : 500 }}>
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/* =========================================================
 * SLEEP TRACKER CARD
 * ========================================================= */
export const SleepTrackerCard: React.FC = () => {
  const sleep = useIslandStore((s) => s.today.sleep);
  const setSleep = useIslandStore((s) => s.setSleep);

  const handleChange = (hours: number) => {
    const wasZero = sleep <= 0;
    setSleep(hours);
    if (wasZero && hours > 0) {
      emitIslandFeedback({
        xp: { amount: XP_AWARDS.SLEEP_LOG, label: 'Sleep logged' },
        toast: {
          title: `Sleep logged: ${hours}h`,
          subtitle: hours >= 8 ? 'Well rested trophy unlocked!' : `+${XP_AWARDS.SLEEP_LOG} XP • +8 warmth`,
          kind: 'success',
        },
        confetti: hours >= 8,
      });
    } else if (sleep < 8 && hours >= 8) {
      emitIslandFeedback({
        toast: { title: 'Well rested!', subtitle: '8+ hours of sleep logged', kind: 'success' },
        confetti: true,
      });
    }
  };

  const moonFillRatio = Math.min(1, Math.max(0, sleep / 10));

  return (
    <section className="card c6" aria-label="Sleep tracker">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: 18 }}>Sleep</h3>
          <p className="xs mut">+{XP_AWARDS.SLEEP_LOG} XP • +8 warmth</p>
        </div>
        <span
          className="chip"
          style={{
            fontSize: 13,
            borderColor: sleep >= 8 ? 'var(--ok)' : undefined,
          }}
        >
          {sleep > 0 ? `${sleep} hrs` : 'Not logged'}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        {/* Animated Moon SVG fill */}
        <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true" style={{ flexShrink: 0 }}>
          <defs>
            <clipPath id="moonClip">
              <path d="M46 12 A26 26 0 1 0 68 54 A20 20 0 1 1 46 12 Z" />
            </clipPath>
          </defs>
          <path
            d="M46 12 A26 26 0 1 0 68 54 A20 20 0 1 1 46 12 Z"
            fill="var(--in)"
            stroke="var(--line)"
            strokeWidth="2"
          />
          <g clipPath="url(#moonClip)">
            <rect
              x="10"
              y={72 - moonFillRatio * 62}
              width="62"
              height="66"
              fill="#ffd15c"
              style={{ transition: 'y 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </g>
        </svg>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            type="range"
            min={0}
            max={14}
            step={0.5}
            value={sleep}
            aria-label="Hours of sleep"
            onChange={(e) => handleChange(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--gold)' }}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[6, 7, 8, 9].map((hrs) => (
              <button
                key={hrs}
                type="button"
                className={sleep === hrs ? 'btn sm' : 'btn q sm'}
                onClick={() => handleChange(hrs)}
              >
                {hrs}h
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/* =========================================================
 * FOCUS TIMER (LOCK IN) CARD
 * ========================================================= */
export const FocusTimerCard: React.FC = () => {
  const focusTimer = useIslandStore((s) => s.today.focusTimer);
  const startFocusTimer = useIslandStore((s) => s.startFocusTimer);
  const pauseFocusTimer = useIslandStore((s) => s.pauseFocusTimer);
  const resetFocusTimer = useIslandStore((s) => s.resetFocusTimer);
  const tickFocusTimer = useIslandStore((s) => s.tickFocusTimer);
  const lockedInTrophy = useIslandStore((s) => s.progression.trophies.lockedIn);

  const prevCompletedRef = useRef(focusTimer.completedCount);

  useEffect(() => {
    tickFocusTimer();
    if (!focusTimer.running) return;
    const id = window.setInterval(() => {
      tickFocusTimer(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [focusTimer.running, focusTimer.endTimestamp, tickFocusTimer]);

  useEffect(() => {
    if (focusTimer.completedCount > prevCompletedRef.current) {
      emitIslandFeedback({
        toast: {
          title: 'Locked in! Focus session complete',
          subtitle: 'Locked In trophy & Headphones unlocked',
          kind: 'success',
        },
        confetti: true,
      });
    }
    prevCompletedRef.current = focusTimer.completedCount;
  }, [focusTimer.completedCount]);

  const mins = Math.floor(focusTimer.remainingSeconds / 60);
  const secs = focusTimer.remainingSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const pct =
    focusTimer.durationSeconds > 0
      ? Math.max(0, Math.min(1, 1 - focusTimer.remainingSeconds / focusTimer.durationSeconds))
      : 0;
  const circumference = 2 * Math.PI * 34;

  const isPausedMidway =
    !focusTimer.running &&
    focusTimer.remainingSeconds > 0 &&
    focusTimer.remainingSeconds < focusTimer.durationSeconds;

  return (
    <section className="card c6" aria-label="Focus timer Lock In">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ fontSize: 18 }}>Lock in — Focus Timer</h3>
          <p className="xs mut">25-min Pomodoro • Persists across reloads</p>
        </div>
        <span className="chip" style={{ fontSize: 12, borderColor: lockedInTrophy ? 'var(--gold)' : undefined }}>
          🎧 {lockedInTrophy ? 'Locked in trophy earned' : `${focusTimer.completedCount} completed`}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: 84, height: 84, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <svg width="84" height="84" viewBox="0 0 84 84">
            <circle cx="42" cy="42" r="34" fill="none" stroke="var(--in)" strokeWidth="7" />
            <circle
              cx="42"
              cy="42"
              r="34"
              fill="none"
              stroke="var(--acc)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - pct)}
              transform="rotate(-90 42 42)"
              style={{ transition: 'stroke-dashoffset 300ms linear' }}
            />
          </svg>
          <span style={{ position: 'absolute', fontWeight: 700, fontSize: 16, fontVariantNumeric: 'tabular-nums' }}>
            {formatted}
          </span>
        </div>

        <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!focusTimer.running ? (
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  audioEngine.playTap();
                  startFocusTimer();
                }}
              >
                <Play size={14} />
                {isPausedMidway ? 'Resume' : 'Start 25m'}
              </button>
            ) : (
              <button
                type="button"
                className="btn q sm"
                onClick={() => {
                  audioEngine.playTap();
                  pauseFocusTimer();
                }}
              >
                <Pause size={14} />
                Pause
              </button>
            )}
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                audioEngine.playTap();
                resetFocusTimer();
              }}
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>

          {!focusTimer.running && !isPausedMidway && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { label: '15m', sec: 900 },
                { label: '25m', sec: 1500 },
                { label: '50m', sec: 3000 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={focusTimer.durationSeconds === preset.sec ? 'chip' : 'btn ghost sm'}
                  style={{ fontSize: 12, minHeight: 28, padding: '2px 10px' }}
                  onClick={() => startFocusTimer(preset.sec)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Focus History */}
      {focusTimer.history.length > 0 && (
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
          <div className="xs mut" style={{ marginBottom: 6 }}>Recent focus sessions</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 110, overflowY: 'auto' }}>
            {focusTimer.history.slice(0, 5).map((ses) => {
              const dt = new Date(ses.endedAt);
              const label = dt.toLocaleTimeString('en-IN', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={ses.id}
                  className="xs"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '5px 10px',
                    borderRadius: 10,
                    background: 'var(--in)',
                  }}
                >
                  <span>🎧 {Math.round(ses.durationSeconds / 60)}m Lock In</span>
                  <span className="mut">{label} IST</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

/* =========================================================
 * BREATHING EXERCISE (1-MIN GUIDED) CARD
 * ========================================================= */
export const BreathingCard: React.FC = () => {
  const TOTAL_SECONDS = 60;
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [completedTimes, setCompletedTimes] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompletedTimes((c) => c + 1);
          audioEngine.playComplete();
          emitIslandFeedback({
            toast: {
              title: '1-minute breath complete',
              subtitle: 'Steady mind, steady island.',
              kind: 'success',
            },
            confetti: true,
          });
          return TOTAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsed = TOTAL_SECONDS - secondsLeft;
  const cyclePos = elapsed % 12; // 4s Inhale, 4s Hold, 4s Exhale
  const phase = !running
    ? 'Ready'
    : cyclePos < 4
      ? 'Inhale'
      : cyclePos < 8
        ? 'Hold'
        : 'Exhale';

  const circleScale = !running
    ? 0.72
    : phase === 'Inhale'
      ? 0.65 + ((cyclePos + 1) / 4) * 0.45
      : phase === 'Hold'
        ? 1.1
        : 1.1 - ((cyclePos - 7) / 4) * 0.45;

  return (
    <section className="card c6" aria-label="Breathing exercise">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: 18, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Wind size={18} color="#4fc1b2" />
            Breathe
          </h3>
          <p className="xs mut">1-minute guided calm reset (4s inhale • 4s hold • 4s exhale)</p>
        </div>
        {completedTimes > 0 && (
          <span className="chip" style={{ fontSize: 12 }}>
            🌿 {completedTimes} done
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 92,
            height: 92,
            display: 'grid',
            placeItems: 'center',
            position: 'relative',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 74,
              height: 74,
              borderRadius: 999,
              background: 'radial-gradient(circle, rgba(79,193,178,0.55), rgba(142,197,255,0.22))',
              border: '2px solid #4fc1b2',
              transform: `scale(${circleScale})`,
              transition: 'transform 950ms ease-in-out',
              display: 'grid',
              placeItems: 'center',
            }}
          />
          <span style={{ position: 'absolute', fontWeight: 700, fontSize: 13 }}>
            {running ? phase : '60s'}
          </span>
        </div>

        <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
            {secondsLeft}s <span className="sm mut" style={{ fontWeight: 400 }}>{running ? `— ${phase} gently` : '— Press start to begin'}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                audioEngine.playTap();
                setRunning((r) => !r);
              }}
            >
              {running ? <Pause size={14} /> : <Play size={14} />}
              {running ? 'Pause' : secondsLeft < TOTAL_SECONDS ? 'Resume' : 'Start 1m'}
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                audioEngine.playTap();
                setRunning(false);
                setSecondsLeft(TOTAL_SECONDS);
              }}
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  FlaskConical,
  Hand,
  Heart,
  NotebookPen,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import { PetSvg } from '../../island/fallbacks/PetSvg';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import type { AppTab } from '../../types/island';
import { addDaysToDateKey, formatInr, formatShortDate, get2027DayIndex } from '../../utils/date';
import { computeWarmth } from '../../utils/warmth';
import { XP_AWARDS } from '../../utils/xp';
import { LinkedHabitsList } from './LinkedHabitsList';

/* =========================================================
 * 5. THE OBSERVATORY — 28-night starry SVG warmth constellation
 * ========================================================= */
export const SkyInterior: React.FC<{ onNavigateTab: (tab: AppTab) => void }> = ({
  onNavigateTab,
}) => {
  const today = useIslandStore((s) => s.today);
  const habits = useIslandStore((s) => s.habits);
  const progression = useIslandStore((s) => s.progression);
  const dailyLogs = useIslandStore((s) => s.dailyLogs);

  const liveWarmth = computeWarmth(today, habits);

  const points = useMemo(() => {
    const arr: Array<{ x: number; y: number; warmth: number; dateKey: string }> = [];
    for (let i = 0; i < 28; i++) {
      const offset = i - 27;
      const dk = addDaysToDateKey(today.dateKey, offset);
      const dayIdx = get2027DayIndex(dk);
      const w =
        offset === 0
          ? liveWarmth
          : dayIdx >= 1 && progression.log[dayIdx] !== undefined
            ? progression.log[dayIdx]
            : dailyLogs[dk]?.warmth ?? 0;

      const x = 16 + (i / 27) * 308;
      const y = 104 - (w / 100) * 76;
      arr.push({ x, y, warmth: w, dateKey: dk });
    }
    return arr;
  }, [today.dateKey, liveWarmth, progression.log, dailyLogs]);

  const polylinePts = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="sky" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Sparkles size={16} color="#b9a2ff" />
            28-Night Warmth Constellation
          </h4>
          <span className="xs mut">Last 28 days</span>
        </div>

        <svg
          viewBox="0 0 340 124"
          style={{
            width: '100%',
            height: 132,
            borderRadius: 14,
            background: 'radial-gradient(circle at 50% 25%, #282252, #0b1220)',
            border: '1px solid var(--line)',
          }}
          role="img"
          aria-label="28-night warmth constellation chart"
        >
          {/* Reference horizon line */}
          <line x1="12" y1="66" x2="328" y2="66" stroke="#ffffff" strokeOpacity="0.1" strokeDasharray="4 4" />
          <polyline
            fill="none"
            stroke="#b9a2ff"
            strokeOpacity="0.6"
            strokeWidth="1.8"
            points={polylinePts}
          />
          {points.map((pt, idx) => {
            const bright = pt.warmth >= 50;
            return (
              <g key={pt.dateKey}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === 27 ? 4.5 : bright ? 3.2 : 2.1}
                  fill={pt.warmth >= 80 ? '#ffd15c' : bright ? '#8ec5ff' : '#6e7e99'}
                >
                  <title>{`${formatShortDate(pt.dateKey)}: ${pt.warmth} warmth`}</title>
                </circle>
              </g>
            );
          })}
          <text x="16" y="118" fontSize="9" fill="#9fb0c8">{formatShortDate(points[0].dateKey)}</text>
          <text x="324" y="118" textAnchor="end" fontSize="9" fill="#ffd15c">Tonight ({liveWarmth})</text>
        </svg>

        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn q sm"
            style={{ flex: 1 }}
            onClick={() => {
              audioEngine.playTap();
              onNavigateTab('notes');
            }}
          >
            <NotebookPen size={14} />
            Open Reflection &amp; Journal
          </button>
          <button
            type="button"
            className="btn q sm"
            style={{ flex: 1 }}
            onClick={() => {
              audioEngine.playTap();
              onNavigateTab('research');
            }}
          >
            <FlaskConical size={14} />
            Open Research Lab
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
 * 6. THE GREENHOUSE — Animated INR Savings Jar
 * ========================================================= */
export const MoneyInterior: React.FC = () => {
  const buildingData = useIslandStore((s) => s.buildingData);
  const addSavings = useIslandStore((s) => s.addSavings);
  const setSavingsGoal = useIslandStore((s) => s.setSavingsGoal);
  const setQuickAddAmounts = useIslandStore((s) => s.setQuickAddAmounts);

  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(String(buildingData.saveGoal));
  const [editingQuick, setEditingQuick] = useState(false);
  const [quickInput, setQuickInput] = useState(buildingData.quickAddAmounts.join(', '));
  const [customAmt, setCustomAmt] = useState('');
  const [customNote, setCustomNote] = useState('');

  const ratio = Math.min(1, buildingData.savedAmount / Math.max(1, buildingData.saveGoal));
  const pct = Math.round(ratio * 100);

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(targetInput);
    if (Number.isFinite(val) && val >= 100) {
      setSavingsGoal(val);
      setEditingTarget(false);
    }
  };

  const handleSaveQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const nums = quickInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0)
      .slice(0, 4);
    if (nums.length > 0) {
      setQuickAddAmounts(nums);
      setEditingQuick(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmt);
    if (!Number.isFinite(val) || val === 0) return;
    addSavings(val, customNote);
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: val > 0 ? `Saved ${formatInr(val)}` : `Withdrew ${formatInr(Math.abs(val))}`,
          subtitle: `Total: ${formatInr(Math.max(0, buildingData.savedAmount + val))}`,
          kind: 'success',
        },
      })
    );
    setCustomAmt('');
    setCustomNote('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="money" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <PiggyBank size={16} color="#4fc1b2" />
            INR Savings Jar
          </h4>
          <button
            type="button"
            className="btn ghost sm"
            style={{ minHeight: 28, padding: '2px 8px' }}
            onClick={() => {
              setTargetInput(String(buildingData.saveGoal));
              setEditingTarget((v) => !v);
            }}
          >
            <Edit3 size={12} /> Target
          </button>
        </div>

        {editingTarget && (
          <form onSubmit={handleSaveTarget} style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <input
              type="number"
              min={100}
              className="field"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
            />
            <button type="submit" className="btn sm">Save</button>
          </form>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
          {/* Animated SVG Savings Jar */}
          <svg viewBox="0 0 96 112" width="84" height="98" aria-hidden="true" style={{ flexShrink: 0 }}>
            <defs>
              <clipPath id="jarClip">
                <rect x="20" y="26" width="56" height="74" rx="14" />
              </clipPath>
            </defs>
            {/* Lid */}
            <rect x="27" y="12" width="42" height="10" rx="4" fill="#c78b4b" />
            <rect x="24" y="20" width="48" height="6" rx="3" fill="#e0a96d" />
            {/* Glass body */}
            <rect
              x="20"
              y="26"
              width="56"
              height="74"
              rx="14"
              fill="var(--card)"
              stroke="rgba(168, 228, 208, 0.55)"
              strokeWidth="2.2"
            />
            <g clipPath="url(#jarClip)">
              <rect
                x="18"
                y={100 - ratio * 72}
                width="60"
                height="78"
                fill="#4fc1b2"
                fillOpacity="0.65"
                style={{ transition: 'y 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
              <ellipse
                cx="48"
                cy={100 - ratio * 72}
                rx="28"
                ry="4"
                fill="#a8e4d0"
                fillOpacity={ratio > 0 ? 0.85 : 0}
                style={{ transition: 'cy 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </g>
            <text x="48" y="66" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--ink)">
              ₹ {pct}%
            </text>
          </svg>

          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--gold)' }}>
              {formatInr(buildingData.savedAmount)}
            </div>
            <div className="xs mut">of {formatInr(buildingData.saveGoal)} goal</div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {buildingData.quickAddAmounts.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className="btn sm"
                  style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }}
                  onClick={() => {
                    addSavings(amt, 'Quick deposit');
                    window.dispatchEvent(
                      new CustomEvent('island:toast', {
                        detail: { title: `Added ${formatInr(amt)}`, kind: 'success' },
                      })
                    );
                  }}
                >
                  +{formatInr(amt)}
                </button>
              ))}
              <button
                type="button"
                className="btn ghost sm"
                style={{ minHeight: 30, padding: '3px 8px', fontSize: 11 }}
                onClick={() => {
                  setQuickInput(buildingData.quickAddAmounts.join(', '));
                  setEditingQuick((v) => !v);
                }}
              >
                Edit quick
              </button>
            </div>
          </div>
        </div>

        {editingQuick && (
          <form onSubmit={handleSaveQuick} style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <input
              type="text"
              className="field"
              placeholder="100, 500, 1000"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
            />
            <button type="submit" className="btn sm">Apply</button>
          </form>
        )}

        <form onSubmit={handleCustomSubmit} style={{ display: 'grid', gridTemplateColumns: '110px 1fr auto', gap: 6 }}>
          <input
            type="number"
            className="field"
            placeholder="₹ Amount"
            value={customAmt}
            onChange={(e) => setCustomAmt(e.target.value)}
          />
          <input
            type="text"
            className="field"
            placeholder="Note (e.g., Stipend)"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
          />
          <button type="submit" className="btn q sm">
            <Plus size={14} />
          </button>
        </form>

        {buildingData.savingsHistory.length > 0 && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 130, overflowY: 'auto' }}>
            <div className="xs mut">Recent contributions</div>
            {buildingData.savingsHistory.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="xs"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderRadius: 10,
                  background: 'var(--card)',
                }}
              >
                <span>{entry.note ?? 'Savings entry'}</span>
                <strong style={{ color: entry.amount >= 0 ? 'var(--ok)' : 'var(--err)' }}>
                  {entry.amount >= 0 ? '+' : ''}{formatInr(entry.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================
 * 7. THE LIGHTHOUSE — Primary 2027 Goal
 * ========================================================= */
export const GoalInterior: React.FC<{ onNavigateTab: (tab: AppTab) => void }> = ({
  onNavigateTab,
}) => {
  const goals = useIslandStore((s) => s.goals);
  const toggleGoalStep = useIslandStore((s) => s.toggleGoalStep);
  const adjustGoalNumber = useIslandStore((s) => s.adjustGoalNumber);

  const primary = goals[0];

  const pct = useMemo(() => {
    if (!primary) return 0;
    if (primary.measureMode === 'steps') {
      if (primary.steps.length === 0) return primary.completedAt ? 100 : 0;
      return Math.round((primary.steps.filter((s) => s.done).length / primary.steps.length) * 100);
    }
    return Math.min(100, Math.round((primary.numberTarget.have / Math.max(1, primary.numberTarget.goal)) * 100));
  }, [primary]);

  const circumference = 2 * Math.PI * 36;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="goal" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Target size={16} color="var(--gold)" />
            Primary 2027 Lighthouse Goal
          </h4>
          <button
            type="button"
            className="btn ghost sm"
            style={{ minHeight: 28, padding: '2px 8px' }}
            onClick={() => {
              audioEngine.playTap();
              onNavigateTab('goals');
            }}
          >
            Open all goals
          </button>
        </div>

        {!primary ? (
          <div style={{ textAlign: 'center', padding: 16 }}>
            <p className="sm mut" style={{ marginBottom: 10 }}>
              Set your first 2027 goal to ignite the Lighthouse beam!
            </p>
            <button type="button" className="btn sm" onClick={() => onNavigateTab('goals')}>
              Create primary goal
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <svg width="86" height="86" viewBox="0 0 86 86" style={{ flexShrink: 0 }}>
                <circle cx="43" cy="43" r="36" fill="none" stroke="var(--card)" strokeWidth="8" />
                <circle
                  cx="43"
                  cy="43"
                  r="36"
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - pct / 100)}
                  transform="rotate(-90 43 43)"
                />
                <text x="43" y="48" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">
                  {pct}%
                </text>
              </svg>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  {primary.icon} {primary.title}
                </div>
                <div className="xs mut">
                  {primary.category} • Due {primary.deadline}
                </div>
                {primary.why && <div className="xs mut" style={{ marginTop: 4 }}>{primary.why}</div>}
              </div>
            </div>

            {primary.measureMode === 'steps' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {primary.steps.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      const wasDone = st.done;
                      toggleGoalStep(primary.id, st.id);
                      if (!wasDone) {
                        window.dispatchEvent(
                          new CustomEvent('island:xp', {
                            detail: { amount: XP_AWARDS.GOAL_MILESTONE, label: 'Lighthouse step' },
                          })
                        );
                        window.dispatchEvent(new CustomEvent('island:confetti'));
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: 'var(--card)',
                      border: '1px solid var(--line)',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        background: st.done ? 'var(--ok)' : 'transparent',
                        border: st.done ? 'none' : '1.5px solid var(--mut)',
                        color: '#07121f',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {st.done && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="sm" style={{ flex: 1, textDecoration: st.done ? 'line-through' : 'none' }}>
                      {st.text}
                    </span>
                    <span className="xs mut">{st.done ? 'Done' : '+100 XP'}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="sm">
                  <strong>{primary.numberTarget.have}</strong> / {primary.numberTarget.goal}{' '}
                  {primary.numberTarget.unit}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([-1, 1, 5] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={d > 0 ? 'btn q sm' : 'btn ghost sm'}
                      onClick={() => adjustGoalNumber(primary.id, d)}
                    >
                      {d > 0 ? `+${d}` : d}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================
 * 8. FRIEND ISLAND DRAWER INTERIOR
 * ========================================================= */
export const FriendInterior: React.FC<{
  friendId: string;
  onNavigateTab: (tab: AppTab) => void;
}> = ({ friendId, onNavigateTab }) => {
  const friend = useIslandStore((s) => s.friends.list.find((f) => f.id === friendId));
  const waveAtFriend = useIslandStore((s) => s.waveAtFriend);
  const sendWarmthToFriend = useIslandStore((s) => s.sendWarmthToFriend);

  if (!friend) {
    return (
      <div className="sm mut" style={{ padding: 16, borderRadius: 16, background: 'var(--in)' }}>
        Friend island not found.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          padding: 18,
          borderRadius: 20,
          background: 'var(--in)',
          border: `1.5px solid ${friend.avatarColor}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          textAlign: 'center',
        }}
      >
        <PetSvg petType={friend.petType} warmth={friend.todayWarmth} size={86} />
        <div>
          <h3 style={{ fontSize: 22 }}>{friend.name}&apos;s Island</h3>
          <div className="xs mut">
            Code <code>{friend.code}</code> • Level {friend.level} • {friend.xp.toLocaleString()} XP
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: '100%', marginTop: 4 }}>
          <div style={{ padding: 10, borderRadius: 14, background: 'var(--card)' }}>
            <div className="xs mut">Today&apos;s Warmth</div>
            <strong style={{ fontSize: 20, color: 'var(--gold)' }}>{friend.todayWarmth}/100</strong>
          </div>
          <div style={{ padding: 10, borderRadius: 14, background: 'var(--card)' }}>
            <div className="xs mut">Weekly Warmth</div>
            <strong style={{ fontSize: 20, color: 'var(--acc)' }}>{friend.weeklyWarmth}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, width: '100%', marginTop: 4 }}>
          <button
            type="button"
            className="btn q"
            style={{ flex: 1 }}
            onClick={() => {
              waveAtFriend(friend.id);
              window.dispatchEvent(
                new CustomEvent('island:toast', {
                  detail: { title: `Waved at ${friend.name}!`, kind: 'info' },
                })
              );
            }}
          >
            <Hand size={15} />
            Wave
          </button>
          <button
            type="button"
            className="btn"
            style={{ flex: 1 }}
            onClick={() => {
              sendWarmthToFriend(friend.id);
              window.dispatchEvent(
                new CustomEvent('island:toast', {
                  detail: { title: `Sent +5 warmth to ${friend.name}`, kind: 'success' },
                })
              );
              window.dispatchEvent(new CustomEvent('island:confetti'));
            }}
          >
            <Heart size={15} />
            Send warmth
          </button>
        </div>
      </div>

      <button
        type="button"
        className="btn ghost"
        onClick={() => {
          audioEngine.playTap();
          onNavigateTab('pals');
        }}
      >
        View all friends
      </button>
    </div>
  );
};

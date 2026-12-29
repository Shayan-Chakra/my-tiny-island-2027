import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Target, Trash2, Upload, X } from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import {
  LIFE_CATEGORIES,
  type Goal,
  type GoalStep,
  type LifeCategory,
} from '../../types/island';
import { XP_AWARDS } from '../../utils/xp';
import { CATEGORY_ACCENTS, LifeWheelSvg } from './LifeWheelSvg';

const GOAL_ICONS_32 = [
  '🚨', '🎯', '🏦', '🔬', '🛡️', '🎓', '💰', '📚',
  '🏃', '💪', '🧠', '🌿', '☀️', '🚀', '🏔️', '🌸',
  '💻', '🏆', '✍️', '🧘', '🍎', '🛏️', '✈️', '🎨',
  '🎸', '🤝', '💛', '⏳', '🔑', '🌟', '📈', '🔥',
];

interface GoalPreset {
  title: string;
  category: LifeCategory;
  icon: string;
  measureMode: 'steps' | 'number';
  visual: 'flower' | 'mountain' | 'rocket';
  why: string;
  steps: string[];
  numberGoal: number;
  unit: string;
}

const GOAL_PRESETS: GoalPreset[] = [
  {
    title: 'Crack Banking Officer Exam',
    category: 'Work',
    icon: '🏦',
    measureMode: 'steps',
    visual: 'mountain',
    why: 'Financial independence and a stable career foundation.',
    steps: ['Master Quant & Reasoning fundamentals', 'Complete 25 full-length mocks', 'Clear Prelims & Mains'],
    numberGoal: 25,
    unit: 'mocks',
  },
  {
    title: 'Complete SQLiteVerify Dissertation',
    category: 'School',
    icon: '🔬',
    measureMode: 'steps',
    visual: 'rocket',
    why: 'Deliver rigorous Android SQLite forensic verification research.',
    steps: ['Emulator & synthetic seeding', 'WAL/SHM/Journal diff analysis', 'Hash verification & thesis defense'],
    numberGoal: 8,
    unit: 'milestones',
  },
  {
    title: 'Land Cybersecurity / DFIR Role',
    category: 'Work',
    icon: '🛡️',
    measureMode: 'number',
    visual: 'rocket',
    why: 'Transition MSc Digital Forensics into impactful security work.',
    steps: [],
    numberGoal: 30,
    unit: 'applications',
  },
  {
    title: 'Build ₹1,00,000 Emergency Buffer',
    category: 'Money',
    icon: '💰',
    measureMode: 'number',
    visual: 'flower',
    why: 'Peace of mind and room to choose the right opportunities.',
    steps: [],
    numberGoal: 100000,
    unit: 'INR',
  },
];

function computeGoalPercent(g: Goal): number {
  if (g.measureMode === 'steps') {
    if (g.steps.length === 0) return g.completedAt ? 100 : 0;
    const done = g.steps.filter((s) => s.done).length;
    return Math.round((done / g.steps.length) * 100);
  }
  const target = Math.max(1, g.numberTarget.goal);
  return Math.min(100, Math.round((g.numberTarget.have / target) * 100));
}

const GrowthMetaphorSvg: React.FC<{ visual: Goal['visual']; pct: number }> = ({ visual, pct }) => {
  const ratio = Math.max(0.05, Math.min(1, pct / 100));

  if (visual === 'flower') {
    const stemTop = 58 - ratio * 30;
    const bloomScale = 0.4 + ratio * 0.7;
    return (
      <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect x="20" y="54" width="24" height="8" rx="3" fill="#c77a52" />
        <line x1="32" y1="54" x2="32" y2={stemTop} stroke="#5be0a5" strokeWidth="3.5" strokeLinecap="round" />
        <g transform={`translate(32, ${stemTop}) scale(${bloomScale})`}>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-9"
              rx="4.5"
              ry="7.5"
              fill={pct >= 100 ? '#ffd15c' : '#ff7eb6'}
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="5" fill="#ffd15c" />
        </g>
      </svg>
    );
  }

  if (visual === 'rocket') {
    const rocketY = 44 - ratio * 28;
    return (
      <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <line x1="12" y1="56" x2="52" y2="56" stroke="var(--mut)" strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round" />
        <g transform={`translate(32, ${rocketY})`}>
          <path d="M0 -14 C6 -6, 7 4, 5 10 L-5 10 C-7 4, -6 -6, 0 -14 Z" fill="#eef3fb" />
          <circle cx="0" cy="-2" r="3" fill="#8ec5ff" />
          <polygon points="-5,5 -10,12 -4,10" fill="#e8604c" />
          <polygon points="5,5 10,12 4,10" fill="#e8604c" />
          <polygon points="-3,10 0,18 3,10" fill="#ffd15c" opacity={pct > 0 ? 0.95 : 0.3} />
        </g>
      </svg>
    );
  }

  // Mountain
  const flagX = 14 + ratio * 22;
  const flagY = 52 - ratio * 34;
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
      <polygon points="8,56 36,16 58,56" fill="#5b83c9" opacity="0.65" />
      <polygon points="28,27 36,16 43,27 38,24 34,28" fill="#ffffff" opacity="0.88" />
      <circle cx={flagX} cy={flagY} r="3.5" fill="#ffd15c" />
      {pct >= 100 && (
        <g>
          <line x1="36" y1="16" x2="36" y2="5" stroke="#ffd15c" strokeWidth="2" />
          <polygon points="36,5 47,8 36,12" fill="#e8604c" />
        </g>
      )}
    </svg>
  );
};

export const GoalsView: React.FC = () => {
  const goals = useIslandStore((s) => s.goals);
  const lifeWheel = useIslandStore((s) => s.lifeWheel);
  const setLifeWheelScore = useIslandStore((s) => s.setLifeWheelScore);
  const addGoal = useIslandStore((s) => s.addGoal);
  const updateGoal = useIslandStore((s) => s.updateGoal);
  const deleteGoal = useIslandStore((s) => s.deleteGoal);
  const toggleGoalStep = useIslandStore((s) => s.toggleGoalStep);
  const adjustGoalNumber = useIslandStore((s) => s.adjustGoalNumber);

  const [tab, setTab] = useState<'my' | 'board'>('my');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);

  // Builder state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LifeCategory>('Work');
  const [icon, setIcon] = useState('🎯');
  const [customImage, setCustomImage] = useState<string | undefined>(undefined);
  const [deadline, setDeadline] = useState('2027-12-31');
  const [measureMode, setMeasureMode] = useState<'steps' | 'number'>('steps');
  const [stepsText, setStepsText] = useState('First milestone\nSecond milestone\nFinal milestone');
  const [numGoal, setNumGoal] = useState(10);
  const [numUnit, setNumUnit] = useState('items');
  const [visual, setVisual] = useState<'flower' | 'mountain' | 'rocket'>('mountain');
  const [why, setWhy] = useState('');
  const [formError, setFormError] = useState('');

  const openNewModal = () => {
    audioEngine.playTap();
    setEditingGoalId(null);
    setTitle('');
    setCategory('Work');
    setIcon('🎯');
    setCustomImage(undefined);
    setDeadline('2027-12-31');
    setMeasureMode('steps');
    setStepsText('First milestone\nSecond milestone\nFinal milestone');
    setNumGoal(10);
    setNumUnit('items');
    setVisual('mountain');
    setWhy('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (g: Goal) => {
    audioEngine.playTap();
    setEditingGoalId(g.id);
    setTitle(g.title);
    setCategory(g.category);
    setIcon(g.icon);
    setCustomImage(g.customImage);
    setDeadline(g.deadline);
    setMeasureMode(g.measureMode);
    setStepsText(g.steps.map((s) => s.text).join('\n'));
    setNumGoal(g.numberTarget.goal);
    setNumUnit(g.numberTarget.unit);
    setVisual(g.visual);
    setWhy(g.why);
    setFormError('');
    setModalOpen(true);
  };

  const applyPreset = (p: GoalPreset) => {
    audioEngine.playTap();
    setTitle(p.title);
    setCategory(p.category);
    setIcon(p.icon);
    setMeasureMode(p.measureMode);
    setVisual(p.visual);
    setWhy(p.why);
    setStepsText(p.steps.length > 0 ? p.steps.join('\n') : 'Step 1\nStep 2');
    setNumGoal(p.numberGoal);
    setNumUnit(p.unit);
    setFormError('');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setFormError('Image must be under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImage(reader.result);
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Goal title is required.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      setFormError('Enter a valid deadline (YYYY-MM-DD).');
      return;
    }

    const parsedSteps: GoalStep[] = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        id: `step-${Date.now().toString(36)}-${idx}`,
        text,
        done: false,
      }));

    if (measureMode === 'steps' && parsedSteps.length === 0) {
      setFormError('Add at least one step (one per line).');
      return;
    }
    if (measureMode === 'number' && (!Number.isFinite(numGoal) || numGoal <= 0)) {
      setFormError('Numeric target must be greater than 0.');
      return;
    }

    if (editingGoalId) {
      const prev = goals.find((g) => g.id === editingGoalId);
      const mergedSteps: GoalStep[] = parsedSteps.map((st) => {
        const old = prev?.steps.find((o) => o.text === st.text);
        return old ? old : st;
      });
      updateGoal(editingGoalId, {
        title: title.trim(),
        category,
        icon,
        customImage,
        deadline,
        measureMode,
        steps: mergedSteps,
        numberTarget: {
          have: prev?.numberTarget.have ?? 0,
          goal: Math.max(1, Math.round(numGoal)),
          unit: numUnit.trim() || 'items',
        },
        visual,
        why: why.trim(),
      });
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Goal updated', subtitle: title.trim(), kind: 'success' },
        })
      );
    } else {
      addGoal({
        title: title.trim(),
        category,
        icon,
        customImage,
        deadline,
        measureMode,
        steps: parsedSteps,
        numberTarget: {
          have: 0,
          goal: Math.max(1, Math.round(numGoal)),
          unit: numUnit.trim() || 'items',
        },
        visual,
        why: why.trim(),
      });
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'New 2027 goal created', subtitle: title.trim(), kind: 'success' },
        })
      );
    }
    audioEngine.playComplete();
    setModalOpen(false);
  };

  const overallPercent = useMemo(() => {
    if (goals.length === 0) return 0;
    const total = goals.reduce((acc, g) => acc + computeGoalPercent(g), 0);
    return Math.round(total / goals.length);
  }, [goals]);

  const wheelAvg = useMemo(() => {
    const sum = LIFE_CATEGORIES.reduce((acc, c) => acc + (lifeWheel[c] ?? 0), 0);
    return (sum / LIFE_CATEGORIES.length).toFixed(1);
  }, [lifeWheel]);

  return (
    <>
      <div className="grid" aria-label="Goals view">
        {/* Header Bar */}
        <section className="card c12">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Target size={20} color="var(--gold)" />
                2027 Goals &amp; Life Wheel
              </h2>
              <p className="xs mut">
                {goals.length} goals • {overallPercent}% overall progress • Life Wheel avg {wheelAvg}/10
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={tab === 'my' ? 'btn sm' : 'btn q sm'}
                onClick={() => {
                  audioEngine.playTap();
                  setTab('my');
                }}
              >
                My goals
              </button>
              <button
                type="button"
                className={tab === 'board' ? 'btn sm' : 'btn q sm'}
                onClick={() => {
                  audioEngine.playTap();
                  setTab('board');
                }}
              >
                2027 board
              </button>
              <button type="button" className="btn sm" onClick={openNewModal}>
                <Plus size={15} />
                New goal
              </button>
            </div>
          </div>
        </section>

        {tab === 'my' ? (
          <>
            {/* Interactive Life Wheel */}
            <section className="card c5" aria-label="Interactive Life Wheel">
              <div>
                <h3 style={{ fontSize: 18 }}>Life Wheel</h3>
                <p className="xs mut">Click any slice ring (1–10) to rate where life stands right now.</p>
              </div>
              <LifeWheelSvg
                scores={lifeWheel}
                onSelectScore={(cat, score) => {
                  audioEngine.playTap();
                  setLifeWheelScore(cat, score);
                }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {LIFE_CATEGORIES.map((cat) => (
                  <div
                    key={cat}
                    style={{
                      padding: '6px 8px',
                      borderRadius: 10,
                      background: 'var(--in)',
                      borderLeft: `3px solid ${CATEGORY_ACCENTS[cat]}`,
                      fontSize: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>{cat}</span>
                    <strong>{lifeWheel[cat]}</strong>
                  </div>
                ))}
              </div>
            </section>

            {/* Goal Cards */}
            <section className="card c7" aria-label="Goal cards">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ fontSize: 18 }}>Your goals</h3>
                <span className="xs mut">First goal lights The Lighthouse</span>
              </div>

              {goals.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', background: 'var(--in)', borderRadius: 18 }}>
                  <p className="sm mut" style={{ marginBottom: 12 }}>
                    No goals added yet. Add your primary 2027 Lighthouse goal to see it shine on the island summit!
                  </p>
                  <button type="button" className="btn sm" onClick={openNewModal}>
                    <Plus size={14} />
                    Create first goal
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {goals.map((g, idx) => {
                    const pct = computeGoalPercent(g);
                    const isLighthouse = idx === 0;
                    const accent = CATEGORY_ACCENTS[g.category] ?? 'var(--acc)';

                    return (
                      <div
                        key={g.id}
                        style={{
                          padding: 14,
                          borderRadius: 18,
                          background: 'var(--in)',
                          border: isLighthouse ? '1.5px solid var(--gold)' : '1px solid var(--line)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <GrowthMetaphorSvg visual={g.visual} pct={pct} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              {g.customImage ? (
                                <img
                                  src={g.customImage}
                                  alt=""
                                  style={{ width: 22, height: 22, borderRadius: 6, objectFit: 'cover' }}
                                />
                              ) : (
                                <span>{g.icon}</span>
                              )}
                              <strong style={{ fontSize: 16 }}>{g.title}</strong>
                              {isLighthouse && (
                                <span
                                  className="chip"
                                  style={{
                                    fontSize: 11,
                                    minHeight: 24,
                                    padding: '1px 8px',
                                    borderColor: 'var(--gold)',
                                    color: 'var(--gold)',
                                  }}
                                >
                                  🚨 Lighthouse goal
                                </span>
                              )}
                            </div>
                            <div className="xs mut" style={{ marginTop: 2 }}>
                              <span style={{ color: accent, fontWeight: 600 }}>{g.category}</span> • Due {g.deadline} •{' '}
                              <strong>{pct}%</strong>
                            </div>
                            {g.why && (
                              <div className="xs mut" style={{ marginTop: 4, fontStyle: 'italic' }}>
                                &ldquo;{g.why}&rdquo;
                              </div>
                            )}
                          </div>

                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn ghost sm"
                              style={{ minHeight: 30, padding: '2px 8px' }}
                              aria-label={`Edit ${g.title}`}
                              onClick={() => openEditModal(g)}
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn ghost sm"
                              style={{ minHeight: 30, padding: '2px 8px', color: 'var(--err)' }}
                              aria-label={`Delete ${g.title}`}
                              onClick={() => {
                                audioEngine.playUndo();
                                deleteGoal(g.id);
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div style={{ height: 7, borderRadius: 999, background: 'var(--card)', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: pct >= 100 ? 'var(--ok)' : accent,
                              transition: 'width 260ms ease',
                            }}
                          />
                        </div>

                        {/* Steps or Numeric Controls */}
                        {g.measureMode === 'steps' ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {g.steps.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  const wasDone = st.done;
                                  toggleGoalStep(g.id, st.id);
                                  if (!wasDone) {
                                    window.dispatchEvent(
                                      new CustomEvent('island:xp', {
                                        detail: { amount: XP_AWARDS.GOAL_MILESTONE, label: 'Goal milestone' },
                                      })
                                    );
                                    window.dispatchEvent(new CustomEvent('island:confetti'));
                                  }
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  padding: '6px 10px',
                                  borderRadius: 10,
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
                                <span
                                  className="sm"
                                  style={{
                                    flex: 1,
                                    textDecoration: st.done ? 'line-through' : 'none',
                                    opacity: st.done ? 0.68 : 1,
                                  }}
                                >
                                  {st.text}
                                </span>
                                <span className="xs mut">{st.done ? 'Done' : '+100 XP'}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <span className="sm">
                              <strong>{g.numberTarget.have.toLocaleString()}</strong> /{' '}
                              {g.numberTarget.goal.toLocaleString()} {g.numberTarget.unit}
                            </span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              {([-1, 1, 5] as const).map((delta) => (
                                <button
                                  key={delta}
                                  type="button"
                                  className={delta > 0 ? 'btn q sm' : 'btn ghost sm'}
                                  onClick={() => {
                                    const prevHave = g.numberTarget.have;
                                    adjustGoalNumber(g.id, delta);
                                    if (prevHave < g.numberTarget.goal && prevHave + delta >= g.numberTarget.goal) {
                                      window.dispatchEvent(
                                        new CustomEvent('island:xp', {
                                          detail: { amount: XP_AWARDS.GOAL_MILESTONE, label: 'Goal completed!' },
                                        })
                                      );
                                      window.dispatchEvent(new CustomEvent('island:confetti'));
                                    }
                                  }}
                                >
                                  {delta > 0 ? `+${delta}` : delta}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          /* 2027 Board View */
          <>
            <section className="card c4" aria-label="Overall 2027 goal progress">
              <h3 style={{ fontSize: 18 }}>2027 Vision Ring</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <svg width="108" height="108" viewBox="0 0 108 108">
                  <circle cx="54" cy="54" r="44" fill="none" stroke="var(--in)" strokeWidth="10" />
                  <circle
                    cx="54"
                    cy="54"
                    r="44"
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 44}
                    strokeDashoffset={2 * Math.PI * 44 * (1 - overallPercent / 100)}
                    transform="rotate(-90 54 54)"
                    style={{ transition: 'stroke-dashoffset 450ms ease' }}
                  />
                  <text x="54" y="58" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--ink)">
                    {overallPercent}%
                  </text>
                </svg>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{goals.length} Active Goals</div>
                  <p className="xs mut">
                    {goals.filter((g) => computeGoalPercent(g) >= 100).length} completed • Life Wheel {wheelAvg}/10
                  </p>
                </div>
              </div>
            </section>

            <section className="card c8" aria-label="8 Category progress cards">
              <h3 style={{ fontSize: 18 }}>8 Life Pillars</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
                {LIFE_CATEGORIES.map((cat) => {
                  const catGoals = goals.filter((g) => g.category === cat);
                  const catPct =
                    catGoals.length > 0
                      ? Math.round(catGoals.reduce((a, g) => a + computeGoalPercent(g), 0) / catGoals.length)
                      : 0;
                  const col = CATEGORY_ACCENTS[cat];
                  return (
                    <div
                      key={cat}
                      style={{
                        padding: 12,
                        borderRadius: 16,
                        background: 'var(--in)',
                        borderTop: `3px solid ${col}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{cat}</strong>
                        <span className="xs mut">Wheel {lifeWheel[cat]}/10</span>
                      </div>
                      <div className="xs mut">
                        {catGoals.length} goal{catGoals.length === 1 ? '' : 's'} • {catPct}%
                      </div>
                      <div style={{ height: 6, borderRadius: 999, background: 'var(--card)', overflow: 'hidden' }}>
                        <div style={{ width: `${catPct}%`, height: '100%', background: col }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      {/* New / Edit Goal Modal */}
      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingGoalId ? 'Edit goal' : 'New goal'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal-card" style={{ width: 'min(640px, 100%)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: 22 }}>{editingGoalId ? 'Edit goal' : 'Create 2027 goal'}</h2>
              <button
                type="button"
                className="chip"
                onClick={() => setModalOpen(false)}
                style={{ width: 38, height: 38, padding: 0, justifyContent: 'center' }}
              >
                <X size={18} />
              </button>
            </div>

            {!editingGoalId && (
              <div style={{ marginBottom: 12 }}>
                <div className="xs mut" style={{ marginBottom: 6 }}>Quick presets</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {GOAL_PRESETS.map((p) => (
                    <button
                      key={p.title}
                      type="button"
                      className="chip"
                      style={{ fontSize: 12, minHeight: 30, padding: '2px 10px' }}
                      onClick={() => applyPreset(p)}
                    >
                      {p.icon} {p.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveGoal} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                <input
                  type="text"
                  className="field"
                  placeholder="Goal title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <label className="btn q" style={{ cursor: 'pointer' }}>
                  <Upload size={15} />
                  Icon
                  <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Category</div>
                  <select
                    className="field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as LifeCategory)}
                  >
                    {LIFE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Deadline</div>
                  <input
                    type="date"
                    className="field"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
              </div>

              {/* 32 Icons */}
              <div>
                <div className="xs mut" style={{ marginBottom: 4 }}>Icon (32 choices)</div>
                <div className="ics" style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 5 }}>
                  {GOAL_ICONS_32.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => {
                        setIcon(ic);
                        setCustomImage(undefined);
                      }}
                      style={{
                        height: 32,
                        borderRadius: 9,
                        background: icon === ic && !customImage ? 'var(--acc)' : 'var(--in)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Metaphor & Measure Mode */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Visual growth metaphor</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(
                      [
                        { id: 'flower', label: '🌸 Flower' },
                        { id: 'mountain', label: '🏔️ Mountain' },
                        { id: 'rocket', label: '🚀 Rocket' },
                      ] as const
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        className={visual === v.id ? 'btn sm' : 'btn q sm'}
                        style={{ flex: 1, padding: '4px 6px', fontSize: 12 }}
                        onClick={() => setVisual(v.id)}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Measurement</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={measureMode === 'steps' ? 'btn sm' : 'btn q sm'}
                      style={{ flex: 1 }}
                      onClick={() => setMeasureMode('steps')}
                    >
                      Steps
                    </button>
                    <button
                      type="button"
                      className={measureMode === 'number' ? 'btn sm' : 'btn q sm'}
                      style={{ flex: 1 }}
                      onClick={() => setMeasureMode('number')}
                    >
                      Number
                    </button>
                  </div>
                </div>
              </div>

              {measureMode === 'steps' ? (
                <div>
                  <div className="xs mut" style={{ marginBottom: 4 }}>Milestone steps (one per line)</div>
                  <textarea
                    className="field"
                    value={stepsText}
                    onChange={(e) => setStepsText(e.target.value)}
                  />
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Target number</div>
                    <input
                      type="number"
                      min={1}
                      className="field"
                      value={numGoal}
                      onChange={(e) => setNumGoal(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Unit</div>
                    <input
                      type="text"
                      className="field"
                      value={numUnit}
                      onChange={(e) => setNumUnit(e.target.value)}
                      placeholder="mocks, INR, books"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="xs mut" style={{ marginBottom: 4 }}>Why it matters</div>
                <textarea
                  className="field"
                  style={{ minHeight: 68 }}
                  placeholder="Remind future you why this goal matters..."
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                />
              </div>

              {formError && (
                <div className="xs" role="alert" style={{ color: 'var(--err)', fontWeight: 600 }}>
                  {formError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn">
                  {editingGoalId ? 'Save goal' : 'Create goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

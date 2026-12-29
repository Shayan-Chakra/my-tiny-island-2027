import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import { AvatarPreview } from '../../island/AvatarPreview';
import { PetSvg } from '../../island/fallbacks/PetSvg';
import {
  AVATAR_EXTRAS,
  AVATAR_HAIR_STYLES,
  AVATAR_HATS,
  AVATAR_OUTFITS,
} from '../../island/types';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import {
  clearOnboardingDraft,
  readOnboardingDraft,
  writeOnboardingDraft,
} from '../../storage/localStorage';
import type { AvatarAndPetState, BuildingId, Habit, PetType } from '../../types/island';
import { BUILDINGS_CATALOG, PETS_CATALOG, XP_AWARDS } from '../../utils/xp';

export interface OnboardingWizardProps {
  onComplete: () => void;
  onBackToLanding: () => void;
}

const IDENTITY_OPTIONS = [
  'Academic growth',
  'Career growth',
  'Financial independence',
  'Physical wellbeing',
  'Consistency',
  'Research excellence',
  'Personal development',
  'Better relationships',
  'Happiness & balance',
];

const OBSTACLE_OPTIONS = [
  'Procrastination',
  'Burnout & fatigue',
  'Too many tabs / context switching',
  'Perfectionism',
  'Unclear priorities',
  'Phone distractions',
  'Irregular sleep',
  'Fear of falling behind',
];

const PRESET_HABITS: Array<Omit<Habit, 'streak'>> = [
  {
    id: 'hab-bed',
    name: 'Make my bed',
    icon: '🛏️',
    color: '#ff8a5c',
    rewardIcon: '✨',
    buildingId: 'home',
    mode: 'check',
    target: 1,
    unit: 'done',
    step: 1,
  },
  {
    id: 'hab-phone',
    name: 'Phone down by 11',
    icon: '🌙',
    color: '#b9a2ff',
    rewardIcon: '⭐',
    buildingId: 'sky',
    mode: 'check',
    target: 1,
    unit: 'done',
    step: 1,
  },
  {
    id: 'hab-walk',
    name: 'Go for a walk',
    icon: '🚶',
    color: '#4fc1b2',
    rewardIcon: '🔥',
    buildingId: 'gym',
    mode: 'check',
    target: 1,
    unit: 'done',
    step: 1,
  },
  {
    id: 'hab-cook',
    name: 'Cook at home',
    icon: '🍳',
    color: '#ffd15c',
    rewardIcon: '💛',
    buildingId: 'home',
    mode: 'check',
    target: 1,
    unit: 'done',
    step: 1,
  },
  {
    id: 'hab-read',
    name: 'Read 20 pages',
    icon: '📚',
    color: '#8ec5ff',
    rewardIcon: '📖',
    buildingId: 'library',
    mode: 'count',
    target: 20,
    unit: 'pages',
    step: 5,
  },
  {
    id: 'hab-bank',
    name: 'Banking study block',
    icon: '🧮',
    color: '#5be0a5',
    rewardIcon: '🏆',
    buildingId: 'money',
    mode: 'check',
    target: 1,
    unit: 'done',
    step: 1,
  },
];

const HABIT_ICONS = ['✨', '📚', '🚶', '💧', '🧘', '💻', '🔬', '🛡️', '🛏️', '🌙', '🍳', '🎯'];
const REWARD_ICONS = ['✨', '⭐', '🔥', '💛', '🏆', '🌱', '💎', '🚀'];
const HABIT_COLORS = ['#ff8a5c', '#ffd15c', '#4fc1b2', '#8ec5ff', '#b9a2ff', '#5be0a5', '#ff7eb6'];

const SKIN_TONES = ['#fde0c8', '#f2c1a0', '#e8b999', '#d69973', '#ad724c', '#7a4b31'];
const HAIR_COLORS = ['#1e1817', '#4b3224', '#8b5a2b', '#d9a441', '#a63a2b', '#6d7b92'];
const OUTFIT_COLORS = ['#e8604c', '#5b83c9', '#3f9a9a', '#8c6bd9', '#e5a93b', '#3a455e', '#d65c8a'];

const FACIAL_HAIR_OPTIONS = [
  { id: 'none', label: 'Clean' },
  { id: 'mustache', label: 'Mustache' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'full', label: 'Full beard' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onComplete,
  onBackToLanding,
}) => {
  const storeProfile = useIslandStore((s) => s.profile);
  const storeHabits = useIslandStore((s) => s.habits);
  const storeAvatar = useIslandStore((s) => s.avatarAndPet);
  const storeStep = useIslandStore((s) => s.onboarding.step);
  const setOnboardingStep = useIslandStore((s) => s.setOnboardingStep);
  const completeOnboarding = useIslandStore((s) => s.completeOnboarding);

  const initialDraft = readOnboardingDraft();
  const savedAnswers = (initialDraft?.answers ?? {}) as Record<string, unknown>;

  const [step, setStep] = useState<number>(() =>
    Math.max(1, Math.min(8, initialDraft?.step ?? storeStep ?? 1))
  );
  const [name, setName] = useState<string>(
    typeof savedAnswers.name === 'string' ? savedAnswers.name : storeProfile.name || 'Shayan'
  );
  const [identities, setIdentities] = useState<string[]>(
    Array.isArray(savedAnswers.identities)
      ? (savedAnswers.identities as string[])
      : storeProfile.identities
  );
  const [customIdentity, setCustomIdentity] = useState('');

  const [obstacles, setObstacles] = useState<string[]>(
    Array.isArray(savedAnswers.obstacles)
      ? (savedAnswers.obstacles as string[])
      : storeProfile.obstacles
  );
  const [customObstacle, setCustomObstacle] = useState('');

  const [mainGoalTitle, setMainGoalTitle] = useState<string>(
    typeof savedAnswers.mainGoalTitle === 'string' ? savedAnswers.mainGoalTitle : ''
  );

  const [habits, setHabits] = useState<Habit[]>(
    Array.isArray(savedAnswers.habits) ? (savedAnswers.habits as Habit[]) : storeHabits
  );
  const [showCustomHabit, setShowCustomHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitIcon, setNewHabitIcon] = useState('🎯');
  const [newHabitColor, setNewHabitColor] = useState('#8ec5ff');
  const [newHabitReward, setNewHabitReward] = useState('✨');
  const [newHabitMode, setNewHabitMode] = useState<'check' | 'count'>('check');
  const [newHabitTarget, setNewHabitTarget] = useState(1);
  const [newHabitUnit, setNewHabitUnit] = useState('mins');
  const [newHabitBuilding, setNewHabitBuilding] = useState<BuildingId>('home');

  const [petType, setPetType] = useState<PetType>(
    (savedAnswers.petType as PetType) ?? storeAvatar.petType ?? 'fox'
  );
  const [petName, setPetName] = useState<string>(
    typeof savedAnswers.petName === 'string' ? savedAnswers.petName : storeAvatar.petName || 'Maple'
  );

  const [avatar, setAvatar] = useState<AvatarAndPetState>(() => ({
    ...storeAvatar,
    ...((savedAnswers.avatar as Partial<AvatarAndPetState>) ?? {}),
  }));
  const [wavePreview, setWavePreview] = useState(false);

  // Auto-save answers & current step automatically
  useEffect(() => {
    writeOnboardingDraft({
      step,
      updatedAt: Date.now(),
      answers: {
        name,
        identities,
        obstacles,
        mainGoalTitle,
        habits,
        petType,
        petName,
        avatar,
      },
    });
    setOnboardingStep(step);
  }, [step, name, identities, obstacles, mainGoalTitle, habits, petType, petName, avatar, setOnboardingStep]);

  const toggleItem = (list: string[], setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    audioEngine.playTap();
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const addCustomIdentity = () => {
    const clean = customIdentity.trim();
    if (!clean) return;
    if (!identities.includes(clean)) setIdentities([...identities, clean]);
    setCustomIdentity('');
  };

  const addCustomObstacle = () => {
    const clean = customObstacle.trim();
    if (!clean) return;
    if (!obstacles.includes(clean)) setObstacles([...obstacles, clean]);
    setCustomObstacle('');
  };

  const togglePresetHabit = (preset: Omit<Habit, 'streak'>) => {
    audioEngine.playTap();
    const exists = habits.some((h) => h.id === preset.id || h.name === preset.name);
    if (exists) {
      setHabits(habits.filter((h) => h.id !== preset.id && h.name !== preset.name));
    } else {
      setHabits([...habits, { ...preset, streak: 0 }]);
    }
  };

  const handleAddCustomHabit = () => {
    const clean = newHabitName.trim();
    if (!clean) return;
    const target = newHabitMode === 'check' ? 1 : Math.max(1, Number(newHabitTarget) || 1);
    const created: Habit = {
      id: `hab-custom-${Date.now().toString(36)}`,
      name: clean,
      icon: newHabitIcon,
      color: newHabitColor,
      rewardIcon: newHabitReward,
      buildingId: newHabitBuilding,
      mode: newHabitMode,
      target,
      unit: newHabitMode === 'check' ? 'done' : newHabitUnit.trim() || 'times',
      step: 1,
      streak: 0,
    };
    setHabits([...habits, created]);
    setNewHabitName('');
    setShowCustomHabit(false);
    audioEngine.playComplete();
  };

  const handleSelectPet = (nextPet: PetType) => {
    audioEngine.playTap();
    const prevDefault = PETS_CATALOG.find((p) => p.id === petType)?.defaultName ?? '';
    const nextDefault = PETS_CATALOG.find((p) => p.id === nextPet)?.defaultName ?? '';
    setPetType(nextPet);
    if (nextPet === 'none') {
      setPetName('');
    } else if (!petName.trim() || petName === prevDefault) {
      setPetName(nextDefault);
    }
  };

  const handleFinish = () => {
    audioEngine.unlockFromGesture();
    audioEngine.playLevelUp();
    completeOnboarding({
      name: name.trim() || 'Shayan',
      identities,
      obstacles,
      mainGoalTitle,
      habits,
      petType,
      petName: petType === 'none' ? '' : petName.trim() || 'Maple',
      avatar,
    });
    clearOnboardingDraft();
    onComplete();
  };

  const goNext = () => {
    audioEngine.playTap();
    setStep((s) => Math.min(8, s + 1));
  };

  const goBack = () => {
    audioEngine.playTap();
    if (step === 1) {
      onBackToLanding();
    } else {
      setStep((s) => Math.max(1, s - 1));
    }
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'radial-gradient(circle at 50% 0%, rgba(142, 197, 255, 0.12), var(--bg) 55%)',
        padding: '24px 16px 40px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <div style={{ width: 'min(760px, 100%)', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* 8-Segment Gold Progress Bar */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <button type="button" className="btn ghost sm" onClick={goBack}>
              <ArrowLeft size={15} />
              {step === 1 ? 'Preview' : 'Back'}
            </button>
            <span className="xs mut" style={{ fontWeight: 700 }}>
              Step {step} of 8
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={8}
            aria-label={`Onboarding step ${step} of 8`}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 6 }}
          >
            {Array.from({ length: 8 }, (_, idx) => {
              const filled = idx + 1 <= step;
              return (
                <div
                  key={idx}
                  style={{
                    height: 6,
                    borderRadius: 999,
                    background: filled ? 'var(--gold)' : 'rgba(255, 255, 255, 0.14)',
                    transition: 'background-color 0.25s ease',
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Step Card */}
        <div className="card anim-dg" style={{ padding: '26px 24px' }}>
          {/* STEP 1: Name */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 1 • NAME
                </div>
                <h1 style={{ fontSize: 28, marginTop: 4 }}>First, what should we call you?</h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  Your island greets you every morning in Asia/Kolkata time. You can edit this anytime in Settings.
                </p>
              </div>
              <input
                className="field"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Shayan"
                aria-label="Your name"
                style={{ fontSize: 18, fontWeight: 600 }}
              />
            </div>
          )}

          {/* STEP 2: Who do you want to become? */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 2 • IDENTITY
                </div>
                <h1 style={{ fontSize: 26, marginTop: 4 }}>Who do you want to become in 2027?</h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  Select all areas you want to grow into, or add your own.
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[...new Set([...IDENTITY_OPTIONS, ...identities])].map((item) => {
                  const selected = identities.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleItem(identities, setIdentities, item)}
                      className={`btn sm ${selected ? '' : 'q'}`}
                      aria-pressed={selected}
                    >
                      {selected && <Check size={14} />}
                      {item}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="field"
                  type="text"
                  value={customIdentity}
                  onChange={(e) => setCustomIdentity(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCustomIdentity()}
                  placeholder="Add custom identity (e.g., Digital Forensics Specialist)"
                  aria-label="Custom identity"
                />
                <button type="button" className="btn q" onClick={addCustomIdentity}>
                  <Plus size={16} />
                  Add
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: What usually stops you? */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 3 • OBSTACLES (OPTIONAL)
                </div>
                <h1 style={{ fontSize: 26, marginTop: 4 }}>What usually stops you?</h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  Naming friction makes it easier to design gentle routines around it.
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[...new Set([...OBSTACLE_OPTIONS, ...obstacles])].map((item) => {
                  const selected = obstacles.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleItem(obstacles, setObstacles, item)}
                      className={`btn sm ${selected ? '' : 'q'}`}
                      aria-pressed={selected}
                    >
                      {selected && <Check size={14} />}
                      {item}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="field"
                  type="text"
                  value={customObstacle}
                  onChange={(e) => setCustomObstacle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCustomObstacle()}
                  placeholder="Add another obstacle..."
                  aria-label="Custom obstacle"
                />
                <button type="button" className="btn q" onClick={addCustomObstacle}>
                  <Plus size={16} />
                  Add
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Main Lighthouse Goal */}
          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 4 • LIGHTHOUSE GOAL (OPTIONAL)
                </div>
                <h1 style={{ fontSize: 26, marginTop: 4 }}>Your main 2027 lighthouse goal</h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  When you finish this big goal, the lighthouse at the top of your island lights up.
                </p>
              </div>

              <input
                className="field"
                type="text"
                value={mainGoalTitle}
                onChange={(e) => setMainGoalTitle(e.target.value)}
                placeholder="e.g., Complete MSc Forensic Science & Land a Cybersecurity Role"
                aria-label="Main 2027 lighthouse goal"
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  'Complete SQLiteVerify Thesis & MSc Digital Forensics',
                  'Clear Banking Exam with 85%+ Mock Accuracy',
                  'Land Cybersecurity / InfoSec Role in 2027',
                ].map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setMainGoalTitle(idea)}
                  >
                    + {idea}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5: Daily Habits */}
          {step === 5 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 5 • DAILY HABITS
                </div>
                <h1 style={{ fontSize: 26, marginTop: 4 }}>Pick your daily spark habits</h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  Habits drive 56% of your daily Warmth. Pick presets or build custom binary/numeric habits.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
                {PRESET_HABITS.map((preset) => {
                  const active = habits.some((h) => h.id === preset.id || h.name === preset.name);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => togglePresetHabit(preset)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 14,
                        background: active
                          ? 'color-mix(in srgb, var(--acc) 18%, var(--in))'
                          : 'var(--in)',
                        border: active ? '1px solid var(--acc)' : '1px solid var(--line)',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 18 }}>{preset.icon}</span>
                        <span>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{preset.name}</div>
                          <div className="xs mut">
                            {preset.mode === 'check'
                              ? `+${XP_AWARDS.HABIT_BINARY} XP`
                              : `${preset.target} ${preset.unit} • +${XP_AWARDS.HABIT_INCREMENT} XP/step`}
                          </div>
                        </span>
                      </span>
                      {active && <Check size={16} color="var(--acc)" />}
                    </button>
                  );
                })}
              </div>

              {/* Active Habits List */}
              {habits.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="xs mut" style={{ fontWeight: 700 }}>
                    SELECTED HABITS ({habits.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {habits.map((h) => (
                      <span
                        key={h.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 10px',
                          borderRadius: 999,
                          background: 'var(--in)',
                          border: `1px solid ${h.color}`,
                          fontSize: 13,
                        }}
                      >
                        <span>{h.icon}</span>
                        <span>{h.name}</span>
                        <span className="xs mut">{h.rewardIcon}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${h.name}`}
                          onClick={() => setHabits(habits.filter((x) => x.id !== h.id))}
                          style={{ display: 'inline-flex', opacity: 0.7 }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Habit Builder */}
              {!showCustomHabit ? (
                <button
                  type="button"
                  className="btn q sm"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => setShowCustomHabit(true)}
                >
                  <Plus size={15} />
                  Create custom habit
                </button>
              ) : (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    background: 'var(--in)',
                    border: '1px solid var(--line)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Custom Habit Builder</div>
                  <input
                    className="field"
                    type="text"
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    placeholder="Habit name (e.g., Practice Wireshark 30m)"
                  />

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                    <div>
                      <div className="xs mut" style={{ marginBottom: 4 }}>Type & XP</div>
                      <select
                        className="field"
                        value={newHabitMode}
                        onChange={(e) => setNewHabitMode(e.target.value as 'check' | 'count')}
                      >
                        <option value="check">Binary (+{XP_AWARDS.HABIT_BINARY} XP)</option>
                        <option value="count">Numeric target (+{XP_AWARDS.HABIT_INCREMENT} XP/step)</option>
                      </select>
                    </div>

                    {newHabitMode === 'count' && (
                      <>
                        <div>
                          <div className="xs mut" style={{ marginBottom: 4 }}>Daily target</div>
                          <input
                            className="field"
                            type="number"
                            min={1}
                            value={newHabitTarget}
                            onChange={(e) => setNewHabitTarget(Number(e.target.value))}
                          />
                        </div>
                        <div>
                          <div className="xs mut" style={{ marginBottom: 4 }}>Unit</div>
                          <input
                            className="field"
                            type="text"
                            value={newHabitUnit}
                            onChange={(e) => setNewHabitUnit(e.target.value)}
                            placeholder="mins, pages..."
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <div className="xs mut" style={{ marginBottom: 4 }}>Linked Building</div>
                      <select
                        className="field"
                        value={newHabitBuilding}
                        onChange={(e) => setNewHabitBuilding(e.target.value as BuildingId)}
                      >
                        {BUILDINGS_CATALOG.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Icon</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {HABIT_ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setNewHabitIcon(ic)}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            border: newHabitIcon === ic ? '2px solid var(--acc)' : '1px solid var(--line)',
                            background: 'var(--card)',
                          }}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                    <div>
                      <div className="xs mut" style={{ marginBottom: 4 }}>Color</div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {HABIT_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            aria-label={`Color ${col}`}
                            onClick={() => setNewHabitColor(col)}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 999,
                              background: col,
                              border: newHabitColor === col ? '3px solid #ffffff' : 'none',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="xs mut" style={{ marginBottom: 4 }}>Reward icon</div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {REWARD_ICONS.map((ric) => (
                          <button
                            key={ric}
                            type="button"
                            onClick={() => setNewHabitReward(ric)}
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              border: newHabitReward === ric ? '2px solid var(--gold)' : '1px solid var(--line)',
                              background: 'var(--card)',
                            }}
                          >
                            {ric}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn ghost sm" onClick={() => setShowCustomHabit(false)}>
                      Cancel
                    </button>
                    <button type="button" className="btn sm" onClick={handleAddCustomHabit}>
                      Save habit
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 6: Companion Pet */}
          {step === 6 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 6 • COMPANION PET
                </div>
                <h1 style={{ fontSize: 26, marginTop: 4 }}>Choose your island companion</h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  They curl up when your island is cold and hop with excitement as your Warmth rises.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                {PETS_CATALOG.map((p) => {
                  const selected = petType === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPet(p.id)}
                      style={{
                        padding: 12,
                        borderRadius: 18,
                        background: selected
                          ? 'color-mix(in srgb, var(--acc) 18%, var(--in))'
                          : 'var(--in)',
                        border: selected ? '2px solid var(--acc)' : '1px solid var(--line)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <PetSvg petType={p.id} size={64} warmth={80} />
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
                    </button>
                  );
                })}
              </div>

              {petType !== 'none' && (
                <div>
                  <label className="xs mut" htmlFor="pet-name-input" style={{ display: 'block', marginBottom: 6 }}>
                    Companion name
                  </label>
                  <input
                    id="pet-name-input"
                    className="field"
                    type="text"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                    placeholder="Maple"
                  />
                </div>
              )}
            </div>
          )}

          {/* STEP 7: Avatar Customization */}
          {step === 7 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 7 • AVATAR
                </div>
                <h1 style={{ fontSize: 26, marginTop: 4 }}>Make your islander look like you</h1>
              </div>

              <div
                className="you"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '200px 1fr',
                  gap: 18,
                  alignItems: 'start',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10,
                    padding: 12,
                    borderRadius: 20,
                    background: 'var(--in)',
                    border: '1px solid var(--line)',
                  }}
                >
                  <AvatarPreview avatar={avatar} size={172} waving={wavePreview} />
                  <button
                    type="button"
                    className="btn q sm"
                    onClick={() => {
                      setWavePreview(true);
                      window.setTimeout(() => setWavePreview(false), 1400);
                    }}
                  >
                    Wave 👋
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Gender */}
                  <div style={{ display: 'flex', gap: 8 }}>
                    {(['guy', 'girl'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`btn sm ${avatar.gender === g ? '' : 'q'}`}
                        onClick={() => setAvatar({ ...avatar, gender: g })}
                      >
                        {g === 'guy' ? 'Guy' : 'Girl'}
                      </button>
                    ))}
                  </div>

                  {/* Skin Tone */}
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Skin tone</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {SKIN_TONES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-label={`Skin tone ${s}`}
                          onClick={() => setAvatar({ ...avatar, skin: s })}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 999,
                            background: s,
                            border: avatar.skin === s ? '3px solid var(--gold)' : '1px solid var(--line)',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Hair Color */}
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Hair color</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {HAIR_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Hair color ${c}`}
                          onClick={() => setAvatar({ ...avatar, hairColor: c })}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 999,
                            background: c,
                            border: avatar.hairColor === c ? '3px solid var(--gold)' : '1px solid var(--line)',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Outfit Color */}
                  <div>
                    <div className="xs mut" style={{ marginBottom: 4 }}>Outfit color</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {OUTFIT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Outfit color ${c}`}
                          onClick={() => setAvatar({ ...avatar, outfitColor: c })}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 999,
                            background: c,
                            border: avatar.outfitColor === c ? '3px solid var(--gold)' : '1px solid var(--line)',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Selectors for Hair, Face, Beard, Outfit, Hat, Extra */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
                    <label>
                      <span className="xs mut">Hairstyle</span>
                      <select
                        className="field"
                        value={avatar.hair}
                        onChange={(e) => setAvatar({ ...avatar, hair: e.target.value })}
                      >
                        {AVATAR_HAIR_STYLES.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      <span className="xs mut">Expression</span>
                      <select
                        className="field"
                        value={avatar.face}
                        onChange={(e) => setAvatar({ ...avatar, face: e.target.value })}
                      >
                        <option value="smile">Smile</option>
                        <option value="wink">Wink</option>
                      </select>
                    </label>

                    <label>
                      <span className="xs mut">Facial hair</span>
                      <select
                        className="field"
                        value={avatar.beard}
                        onChange={(e) => setAvatar({ ...avatar, beard: e.target.value })}
                      >
                        {FACIAL_HAIR_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>{b.label}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      <span className="xs mut">Outfit</span>
                      <select
                        className="field"
                        value={avatar.outfit}
                        onChange={(e) => setAvatar({ ...avatar, outfit: e.target.value })}
                      >
                        {AVATAR_OUTFITS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      <span className="xs mut">Hat</span>
                      <select
                        className="field"
                        value={avatar.hat}
                        onChange={(e) => setAvatar({ ...avatar, hat: e.target.value })}
                      >
                        {AVATAR_HATS.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      <span className="xs mut">Accessory</span>
                      <select
                        className="field"
                        value={avatar.extra}
                        onChange={(e) => setAvatar({ ...avatar, extra: e.target.value })}
                      >
                        {AVATAR_EXTRAS.map((x) => (
                          <option key={x} value={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 8: Ready Summary */}
          {step === 8 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="xs" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  STEP 8 • READY TO LAUNCH
                </div>
                <h1 style={{ fontSize: 28, marginTop: 4 }}>
                  Your 2027 island is ready, {name.trim() || 'Shayan'}
                </h1>
                <p className="mut sm" style={{ marginTop: 6 }}>
                  Everything saves locally and stays private on your device.
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 16,
                  alignItems: 'center',
                  padding: 16,
                  borderRadius: 20,
                  background: 'var(--in)',
                  border: '1px solid var(--line)',
                }}
              >
                <AvatarPreview avatar={avatar} size={120} waving />
                <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div>
                    <span className="xs mut">Identities: </span>
                    <strong>{identities.length > 0 ? identities.join(', ') : 'Balanced 2027 growth'}</strong>
                  </div>
                  {mainGoalTitle.trim() && (
                    <div>
                      <span className="xs mut">Lighthouse Goal: </span>
                      <strong>{mainGoalTitle.trim()}</strong>
                    </div>
                  )}
                  <div>
                    <span className="xs mut">Daily Habits: </span>
                    <strong>{habits.length} active</strong>
                  </div>
                  <div>
                    <span className="xs mut">Companion: </span>
                    <strong>
                      {petType === 'none'
                        ? 'Solo explorer'
                        : `${petName.trim() || 'Companion'} (${petType})`}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step Footer Actions */}
          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: '1px solid var(--line)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div>
              {(step === 3 || step === 4) && (
                <button type="button" className="btn ghost sm" onClick={goNext}>
                  Skip for now
                </button>
              )}
            </div>

            {step < 8 ? (
              <button type="button" className="btn" onClick={goNext}>
                Continue
                <ArrowRight size={16} />
              </button>
            ) : (
              <button type="button" className="btn" onClick={handleFinish}>
                <Sparkles size={16} />
                Step onto the island
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

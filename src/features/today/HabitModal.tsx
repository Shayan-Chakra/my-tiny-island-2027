import React, { useState } from 'react';
import { Trash2, Upload, X, Plus, RotateCcw } from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import type { BuildingId, Habit } from '../../types/island';
import { BUILDINGS_CATALOG } from '../../utils/xp';

export const HABIT_ICONS_32 = [
  '🛏️', '🌙', '🚶', '🍳', '💧', '📚', '🏋️', '🧘',
  '✍️', '🧹', '💊', '🥗', '☕', '🎧', '💻', '🧠',
  '🎯', '🌱', '🎨', '🎸', '🐕', '☀️', '📵', '🦷',
  '🧴', '🏃', '🚴', '📖', '🔬', '🛡️', '🏦', '✨',
];

export const HABIT_COLORS_9 = [
  '#ff8a5c',
  '#ffd15c',
  '#4fc1b2',
  '#8ec5ff',
  '#b9a2ff',
  '#ff7eb6',
  '#5be0a5',
  '#e8604c',
  '#5b83c9',
];

export const REWARD_ICONS_11 = [
  '✨', '⭐', '🔥', '💛', '🏆', '💎', '🌸', '🍀', '☀️', '⚡', '🎖️',
];

interface HabitModalProps {
  open: boolean;
  onClose: () => void;
}

interface DraftHabit {
  id?: string;
  name: string;
  icon: string;
  customImage?: string;
  color: string;
  rewardIcon: string;
  buildingId: BuildingId;
  mode: 'check' | 'count';
  target: number;
  unit: string;
  step: number;
}

const DEFAULT_DRAFT: DraftHabit = {
  name: '',
  icon: '✨',
  customImage: undefined,
  color: '#8ec5ff',
  rewardIcon: '⭐',
  buildingId: 'home',
  mode: 'check',
  target: 1,
  unit: 'done',
  step: 1,
};

export const HabitModal: React.FC<HabitModalProps> = ({ open, onClose }) => {
  const habits = useIslandStore((s) => s.habits);
  const habitProgress = useIslandStore((s) => s.today.habitProgress);
  const addHabit = useIslandStore((s) => s.addHabit);
  const updateHabit = useIslandStore((s) => s.updateHabit);
  const removeHabit = useIslandStore((s) => s.removeHabit);
  const decrementHabit = useIslandStore((s) => s.decrementHabit);

  const [draft, setDraft] = useState<DraftHabit>(DEFAULT_DRAFT);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!open) return null;

  const startEdit = (h: Habit) => {
    audioEngine.playTap();
    setEditingId(h.id);
    setDraft({
      id: h.id,
      name: h.name,
      icon: h.icon,
      customImage: h.customImage,
      color: h.color,
      rewardIcon: h.rewardIcon,
      buildingId: h.buildingId,
      mode: h.mode,
      target: h.target,
      unit: h.unit,
      step: h.step,
    });
    setError('');
  };

  const resetForm = () => {
    setEditingId(null);
    setDraft(DEFAULT_DRAFT);
    setError('');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setError('Image must be under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, customImage: reader.result as string }));
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draft.name.trim();
    if (!cleanName) {
      setError('Give your habit a short name.');
      return;
    }
    const target = draft.mode === 'check' ? 1 : Math.max(1, Math.round(draft.target || 1));
    const step = draft.mode === 'check' ? 1 : Math.max(1, Math.round(draft.step || 1));
    const unit = draft.mode === 'check' ? 'done' : draft.unit.trim() || 'times';

    if (editingId) {
      updateHabit(editingId, {
        name: cleanName,
        icon: draft.icon,
        customImage: draft.customImage,
        color: draft.color,
        rewardIcon: draft.rewardIcon,
        buildingId: draft.buildingId,
        mode: draft.mode,
        target,
        step,
        unit,
      });
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Habit updated', subtitle: cleanName, kind: 'success' },
        })
      );
    } else {
      addHabit({
        name: cleanName,
        icon: draft.icon,
        customImage: draft.customImage,
        color: draft.color,
        rewardIcon: draft.rewardIcon,
        buildingId: draft.buildingId,
        mode: draft.mode,
        target,
        step,
        unit,
      });
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Habit added', subtitle: cleanName, kind: 'success' },
        })
      );
    }
    audioEngine.playComplete();
    resetForm();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Edit daily habits"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card" style={{ width: 'min(660px, 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 22 }}>Edit daily habits</h2>
            <p className="sm mut">Customize icons, colors, numeric targets, and island building links.</p>
          </div>
          <button
            type="button"
            className="chip"
            onClick={onClose}
            aria-label="Close habit editor"
            style={{ width: 38, height: 38, padding: 0, justifyContent: 'center' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Existing Habits List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18, maxHeight: 210, overflowY: 'auto' }}>
          {habits.length === 0 && (
            <div className="mut sm" style={{ padding: 12, textAlign: 'center', background: 'var(--in)', borderRadius: 14 }}>
              No habits yet. Add your first habit below.
            </div>
          )}
          {habits.map((h) => {
            const prog = habitProgress[h.id] ?? 0;
            return (
              <div
                key={h.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 14,
                  background: 'var(--in)',
                  border: editingId === h.id ? '1px solid var(--acc)' : '1px solid var(--line)',
                }}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: `${h.color}26`,
                    border: `1px solid ${h.color}66`,
                    display: 'grid',
                    placeItems: 'center',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  {h.customImage ? (
                    <img src={h.customImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span>{h.icon}</span>
                  )}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {h.name} {h.rewardIcon}
                  </div>
                  <div className="xs mut">
                    {h.mode === 'check' ? 'Binary check (+20 XP)' : `${h.target} ${h.unit} (+5 XP/step)`} •{' '}
                    {BUILDINGS_CATALOG.find((b) => b.id === h.buildingId)?.name ?? h.buildingId} • Streak {h.streak}
                  </div>
                </div>
                {prog > 0 && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    title="Undo today's progress"
                    onClick={() => decrementHabit(h.id)}
                  >
                    <RotateCcw size={13} />
                    Undo
                  </button>
                )}
                <button type="button" className="btn q sm" onClick={() => startEdit(h)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  aria-label={`Delete ${h.name}`}
                  onClick={() => {
                    audioEngine.playUndo();
                    removeHabit(h.id);
                    if (editingId === h.id) resetForm();
                  }}
                  style={{ color: 'var(--err)' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Add / Edit Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ fontSize: 16 }}>{editingId ? 'Update habit' : 'Add a new habit'}</h3>
            {editingId && (
              <button type="button" className="xs mut" onClick={resetForm} style={{ textDecoration: 'underline' }}>
                Cancel edit
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
            <input
              type="text"
              className="field"
              placeholder="e.g., Revise Quantitative Aptitude, Drink herbal tea"
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
            />
            <label className="btn q" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <Upload size={15} />
              Upload
              <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
            </label>
          </div>

          {draft.customImage && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src={draft.customImage}
                alt="Custom habit icon"
                style={{ width: 38, height: 38, borderRadius: 10, objectFit: 'cover' }}
              />
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setDraft((p) => ({ ...p, customImage: undefined }))}
              >
                Remove uploaded image
              </button>
            </div>
          )}

          {/* 32 Icons */}
          <div>
            <div className="xs mut" style={{ marginBottom: 6 }}>Icon (32 choices)</div>
            <div
              className="ics"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
                gap: 6,
              }}
            >
              {HABIT_ICONS_32.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, icon: ic, customImage: undefined }))}
                  style={{
                    height: 34,
                    borderRadius: 10,
                    background: draft.icon === ic && !draft.customImage ? 'var(--acc)' : 'var(--in)',
                    border: '1px solid var(--line)',
                    fontSize: 17,
                  }}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          {/* 9 Colors & 11 Reward Icons */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <div className="xs mut" style={{ marginBottom: 6 }}>Color (9 swatches)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {HABIT_COLORS_9.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Color ${col}`}
                    onClick={() => setDraft((p) => ({ ...p, color: col }))}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      background: col,
                      border: draft.color === col ? '3px solid var(--ink)' : '2px solid transparent',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="xs mut" style={{ marginBottom: 6 }}>Reward badge (11 icons)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {REWARD_ICONS_11.map((rw) => (
                  <button
                    key={rw}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, rewardIcon: rw }))}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: draft.rewardIcon === rw ? 'var(--acc)' : 'var(--in)',
                      border: '1px solid var(--line)',
                    }}
                  >
                    {rw}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mode + Building Link */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <div>
              <div className="xs mut" style={{ marginBottom: 6 }}>Tracking type</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={draft.mode === 'check' ? 'btn sm' : 'btn q sm'}
                  style={{ flex: 1 }}
                  onClick={() => setDraft((p) => ({ ...p, mode: 'check', target: 1, step: 1, unit: 'done' }))}
                >
                  Check (Binary)
                </button>
                <button
                  type="button"
                  className={draft.mode === 'count' ? 'btn sm' : 'btn q sm'}
                  style={{ flex: 1 }}
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      mode: 'count',
                      target: p.target <= 1 ? 10 : p.target,
                      unit: p.unit === 'done' ? 'pages' : p.unit,
                    }))
                  }
                >
                  Count (Numeric)
                </button>
              </div>
            </div>

            <div>
              <div className="xs mut" style={{ marginBottom: 6 }}>Linked island building</div>
              <select
                className="field"
                value={draft.buildingId}
                onChange={(e) => setDraft((p) => ({ ...p, buildingId: e.target.value as BuildingId }))}
              >
                {BUILDINGS_CATALOG.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {draft.mode === 'count' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <div>
                <div className="xs mut" style={{ marginBottom: 4 }}>Daily target</div>
                <input
                  type="number"
                  min={1}
                  max={500}
                  className="field"
                  value={draft.target}
                  onChange={(e) => setDraft((p) => ({ ...p, target: Number(e.target.value) }))}
                />
              </div>
              <div>
                <div className="xs mut" style={{ marginBottom: 4 }}>Step per tap</div>
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="field"
                  value={draft.step}
                  onChange={(e) => setDraft((p) => ({ ...p, step: Number(e.target.value) }))}
                />
              </div>
              <div>
                <div className="xs mut" style={{ marginBottom: 4 }}>Unit</div>
                <input
                  type="text"
                  className="field"
                  placeholder="pages, min, reps"
                  value={draft.unit}
                  onChange={(e) => setDraft((p) => ({ ...p, unit: e.target.value }))}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="xs" style={{ color: 'var(--err)', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn ghost" onClick={onClose}>
              Done
            </button>
            <button type="submit" className="btn">
              <Plus size={16} />
              {editingId ? 'Save habit' : 'Add habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import type { BuildingId } from '../../types/island';
import { XP_AWARDS } from '../../utils/xp';

export const LinkedHabitsList: React.FC<{ buildingId: BuildingId }> = ({ buildingId }) => {
  const habits = useIslandStore((s) => s.habits);
  const habitProgress = useIslandStore((s) => s.today.habitProgress);
  const toggleHabit = useIslandStore((s) => s.toggleHabit);
  const incrementHabit = useIslandStore((s) => s.incrementHabit);
  const decrementHabit = useIslandStore((s) => s.decrementHabit);

  const linked = habits.filter((h) => h.buildingId === buildingId);
  if (linked.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="xs mut" style={{ fontWeight: 600 }}>Linked daily habits</div>
      {linked.map((h) => {
        const val = habitProgress[h.id] ?? 0;
        const done = val >= h.target;

        return (
          <div
            key={h.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '8px 10px',
              borderRadius: 14,
              background: done ? `${h.color}20` : 'var(--in)',
              border: done ? `1px solid ${h.color}` : '1px solid var(--line)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span>{h.icon}</span>
              <div style={{ minWidth: 0 }}>
                <div className="sm" style={{ fontWeight: 600 }}>{h.name}</div>
                <div className="xs mut">
                  {h.mode === 'check' ? (done ? 'Completed' : '+20 XP') : `${val}/${h.target} ${h.unit}`}
                </div>
              </div>
            </div>

            {h.mode === 'check' ? (
              <button
                type="button"
                className={done ? 'btn sm' : 'btn q sm'}
                onClick={() => {
                  toggleHabit(h.id);
                  if (!done) {
                    window.dispatchEvent(
                      new CustomEvent('island:xp', {
                        detail: { amount: XP_AWARDS.HABIT_BINARY, label: h.name },
                      })
                    );
                  }
                }}
              >
                {done ? <Check size={14} /> : 'Check'}
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="btn ghost sm"
                  disabled={val <= 0}
                  onClick={() => decrementHabit(h.id)}
                >
                  <Minus size={13} />
                </button>
                <button
                  type="button"
                  className="btn sm"
                  disabled={done}
                  onClick={() => {
                    incrementHabit(h.id);
                    window.dispatchEvent(
                      new CustomEvent('island:xp', {
                        detail: { amount: XP_AWARDS.HABIT_INCREMENT, label: h.name },
                      })
                    );
                  }}
                >
                  <Plus size={13} />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

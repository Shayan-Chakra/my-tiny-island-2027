import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Coffee, Dumbbell, Moon, Plus, Trash2 } from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import { addDaysToDateKey, formatShortDate } from '../../utils/date';
import { XP_AWARDS } from '../../utils/xp';
import { LinkedHabitsList } from './LinkedHabitsList';

/* =========================================================
 * 1. YOUR HOME — Sleep 7-day bar chart + linked habits
 * ========================================================= */
export const HomeInterior: React.FC = () => {
  const today = useIslandStore((s) => s.today);
  const dailyLogs = useIslandStore((s) => s.dailyLogs);
  const setSleep = useIslandStore((s) => s.setSleep);

  const sleepBars = useMemo(() => {
    const out: Array<{ dateKey: string; label: string; hours: number; isToday: boolean }> = [];
    for (let offset = -6; offset <= 0; offset++) {
      const dk = addDaysToDateKey(today.dateKey, offset);
      const isToday = offset === 0;
      const hours = isToday ? today.sleep : dailyLogs[dk]?.sleep ?? 0;
      out.push({
        dateKey: dk,
        label: isToday ? 'Today' : formatShortDate(dk),
        hours,
        isToday,
      });
    }
    return out;
  }, [today.dateKey, today.sleep, dailyLogs]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="home" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Moon size={16} color="var(--gold)" />
            7-Day Sleep Log
          </h4>
          <span className="xs mut">{today.sleep > 0 ? `${today.sleep}h tonight` : 'Not logged today'}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, height: 112, alignItems: 'end', paddingTop: 10 }}>
          {sleepBars.map((bar) => {
            const pct = Math.min(100, (bar.hours / 10) * 100);
            return (
              <div key={bar.dateKey} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
                <span className="xs" style={{ fontSize: 10, color: bar.hours >= 8 ? 'var(--ok)' : 'var(--mut)' }}>
                  {bar.hours > 0 ? `${bar.hours}h` : '—'}
                </span>
                <div
                  style={{
                    width: '100%',
                    height: 66,
                    borderRadius: 8,
                    background: 'var(--card)',
                    display: 'flex',
                    alignItems: 'flex-end',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${pct}%`,
                      background: bar.hours >= 8 ? 'var(--ok)' : bar.isToday ? 'var(--gold)' : 'var(--acc)',
                      borderRadius: 8,
                      transition: 'height 260ms ease',
                    }}
                  />
                </div>
                <span className="xs mut" style={{ fontSize: 10 }}>{bar.label}</span>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 12 }}>
          <div className="xs mut" style={{ marginBottom: 4 }}>Adjust today&apos;s sleep ({today.sleep} hrs)</div>
          <input
            type="range"
            min={0}
            max={14}
            step={0.5}
            value={today.sleep}
            onChange={(e) => setSleep(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--gold)' }}
          />
        </div>
      </div>
    </div>
  );
};

/* =========================================================
 * 2. THE LIBRARY — Interactive Bookshelf (+60 XP & Bookworm)
 * ========================================================= */
const BOOK_SPINE_COLORS = ['#5b83c9', '#e8604c', '#4fc1b2', '#b9a2ff', '#ffd15c', '#ff7eb6'];

export const LibraryInterior: React.FC = () => {
  const books = useIslandStore((s) => s.buildingData.books);
  const addBook = useIslandStore((s) => s.addBook);
  const toggleBookFinished = useIslandStore((s) => s.toggleBookFinished);
  const removeBook = useIslandStore((s) => s.removeBook);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [color, setColor] = useState(BOOK_SPINE_COLORS[0]);

  const finishedCount = books.filter((b) => b.finished).length;
  const readingBooks = books.filter((b) => !b.finished);
  const finishedBooks = books.filter((b) => b.finished);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    audioEngine.playTap();
    addBook(title, author, color);
    setTitle('');
    setAuthor('');
  };

  const handleToggleBook = (bookId: string, wasFinished: boolean, bookTitle: string) => {
    toggleBookFinished(bookId);
    if (!wasFinished) {
      window.dispatchEvent(
        new CustomEvent('island:xp', {
          detail: { amount: XP_AWARDS.BOOK_FINISHED, label: `Finished ${bookTitle}` },
        })
      );
      if (finishedCount + 1 >= 5) {
        window.dispatchEvent(new CustomEvent('island:confetti'));
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="library" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <BookOpen size={16} color="#8ec5ff" />
            Bookshelf
          </h4>
          <span className="chip" style={{ fontSize: 11, minHeight: 26, padding: '2px 9px' }}>
            📚 {finishedCount}/5 Bookworm
          </span>
        </div>

        <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
          <input
            type="text"
            className="field"
            placeholder="Book title (e.g., SQLite Forensics, Quantitative Aptitude)..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="text"
              className="field"
              placeholder="Author (optional)"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              style={{ flex: 1 }}
            />
            <div style={{ display: 'flex', gap: 4 }}>
              {BOOK_SPINE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Spine color ${c}`}
                  onClick={() => setColor(c)}
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 999,
                    background: c,
                    border: color === c ? '2px solid var(--ink)' : '1px solid transparent',
                  }}
                />
              ))}
            </div>
            <button type="submit" className="btn sm">
              <Plus size={14} />
              Add
            </button>
          </div>
        </form>

        {/* Visual Bookshelf Spines */}
        {books.length > 0 && (
          <div
            style={{
              display: 'flex',
              gap: 6,
              alignItems: 'flex-end',
              padding: '10px 10px 0',
              borderBottom: '4px solid #7d563c',
              minHeight: 74,
              overflowX: 'auto',
              marginBottom: 12,
            }}
          >
            {books.map((b) => (
              <button
                key={b.id}
                type="button"
                title={`${b.title} — Click to ${b.finished ? 'mark reading' : 'finish (+60 XP)'}`}
                onClick={() => handleToggleBook(b.id, b.finished, b.title)}
                style={{
                  width: 26,
                  height: b.finished ? 60 : 50,
                  borderRadius: '4px 4px 0 0',
                  background: b.color,
                  color: '#0b1220',
                  fontSize: 10,
                  fontWeight: 700,
                  writingMode: 'vertical-rl',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  padding: '4px 2px',
                  opacity: b.finished ? 1 : 0.72,
                  border: b.finished ? '1.5px solid var(--gold)' : '1px solid rgba(0,0,0,0.2)',
                  flexShrink: 0,
                }}
              >
                {b.finished ? '✓ ' : ''}{b.title.slice(0, 10)}
              </button>
            ))}
          </div>
        )}

        {/* Reading now & Finished lists */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="xs mut">Reading now ({readingBooks.length})</div>
          {readingBooks.length === 0 && (
            <div className="xs mut" style={{ padding: 8, background: 'var(--card)', borderRadius: 10 }}>
              No active books. Add one above!
            </div>
          )}
          {readingBooks.map((b) => (
            <div
              key={b.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 12,
                background: 'var(--card)',
                borderLeft: `4px solid ${b.color}`,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div className="sm" style={{ fontWeight: 600 }}>{b.title}</div>
                {b.author && <div className="xs mut">{b.author}</div>}
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => handleToggleBook(b.id, false, b.title)}
                >
                  Finish (+60 XP)
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => removeBook(b.id)}
                  style={{ color: 'var(--err)' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}

          {finishedBooks.length > 0 && (
            <>
              <div className="xs mut" style={{ marginTop: 6 }}>Finished ({finishedBooks.length})</div>
              {finishedBooks.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 12,
                    background: 'var(--card)',
                    borderLeft: `4px solid ${b.color}`,
                    opacity: 0.85,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="sm" style={{ fontWeight: 600 }}>✓ {b.title}</div>
                    <div className="xs mut">Finished {b.finishedAt ?? ''}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      type="button"
                      className="btn q sm"
                      onClick={() => handleToggleBook(b.id, true, b.title)}
                    >
                      Re-read
                    </button>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => removeBook(b.id)}
                      style={{ color: 'var(--err)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================
 * 3. THE GYM — 7-day Mon-Sun interactive workout grid
 * ========================================================= */
const GYM_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const GymInterior: React.FC = () => {
  const weeklyWorkouts = useIslandStore((s) => s.buildingData.weeklyWorkouts);
  const toggleWeeklyWorkout = useIslandStore((s) => s.toggleWeeklyWorkout);

  const count = weeklyWorkouts.filter(Boolean).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="gym" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Dumbbell size={16} color="#4fc1b2" />
            Weekly Workout Grid
          </h4>
          <span className="chip" style={{ fontSize: 12, minHeight: 26, padding: '2px 10px' }}>
            {count}/7 days active
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
          {GYM_DAYS.map((day, idx) => {
            const active = weeklyWorkouts[idx];
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  audioEngine.playTap();
                  toggleWeeklyWorkout(idx as 0 | 1 | 2 | 3 | 4 | 5 | 6);
                }}
                style={{
                  padding: '12px 4px',
                  borderRadius: 14,
                  background: active ? 'rgba(79, 193, 178, 0.25)' : 'var(--card)',
                  border: active ? '1.5px solid #4fc1b2' : '1px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span className="xs" style={{ fontWeight: 700 }}>{day}</span>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    background: active ? '#4fc1b2' : 'var(--in)',
                    color: active ? '#07121f' : 'var(--mut)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {active ? <Check size={14} strokeWidth={3} /> : '·'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* =========================================================
 * 4. THE CAFÉ — People checked on pastel pills
 * ========================================================= */
export const CafeInterior: React.FC = () => {
  const peopleCheckedOn = useIslandStore((s) => s.buildingData.peopleCheckedOn);
  const checkOnPerson = useIslandStore((s) => s.checkOnPerson);

  const [nameInput, setNameInput] = useState('');

  const handleAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    checkOnPerson(nameInput);
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: `Checked in on ${nameInput.trim()}`,
          subtitle: peopleCheckedOn.length + 1 >= 5 ? 'Good friend trophy unlocked!' : 'Warmth shared ☕',
          kind: 'success',
        },
      })
    );
    setNameInput('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LinkedHabitsList buildingId="cafe" />

      <div style={{ padding: 14, borderRadius: 18, background: 'var(--in)', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Coffee size={16} color="#ff8a5c" />
            People You Checked On
          </h4>
          <span className="chip" style={{ fontSize: 11, minHeight: 26, padding: '2px 9px' }}>
            ☕ {peopleCheckedOn.length}/5 Good friend
          </span>
        </div>

        <form onSubmit={handleAddPerson} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            type="text"
            className="field"
            placeholder="Friend or family member name..."
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
          />
          <button type="submit" className="btn sm">
            <Plus size={14} />
            Check in
          </button>
        </form>

        {peopleCheckedOn.length === 0 ? (
          <div className="xs mut" style={{ padding: 12, borderRadius: 12, background: 'var(--card)', textAlign: 'center' }}>
            Add someone you messaged or called today. Tap their pill anytime to log another check-in!
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 12 }}>
              {peopleCheckedOn.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    checkOnPerson(p.name);
                    window.dispatchEvent(
                      new CustomEvent('island:toast', {
                        detail: { title: `Checked in with ${p.name}`, subtitle: `${p.count + 1} check-ins total`, kind: 'info' },
                      })
                    );
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    background: p.color,
                    color: '#2b1e28',
                    fontWeight: 600,
                    fontSize: 13,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>{p.name}</span>
                  <span style={{ opacity: 0.75, fontSize: 11 }}>×{p.count}</span>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div className="xs mut">Check-in history</div>
              {peopleCheckedOn.map((p) => (
                <div
                  key={`hist-${p.id}`}
                  className="xs"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderRadius: 10,
                    background: 'var(--card)',
                  }}
                >
                  <span>{p.name}</span>
                  <span className="mut">Last: {p.lastCheckedAt} ({p.count}×)</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Bell, CalendarPlus, Sparkles } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { audioEngine } from '../services/audio';
import { useIslandStore } from '../state/useIslandStore';
import { LIFE_CATEGORIES, type LifeCategory } from '../types/island';
import { formatDisplayDate, formatTime12h } from '../utils/date';
import { parseNaturalEvent } from '../utils/nlp';

export interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({ open, onClose }) => {
  const addCalendarEvent = useIslandStore((s) => s.addCalendarEvent);
  const [text, setText] = useState('');
  const [category, setCategory] = useState<LifeCategory>('School');
  const [reminder, setReminder] = useState(true);
  const [submittedError, setSubmittedError] = useState<string | null>(null);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    return parseNaturalEvent(text);
  }, [text]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseNaturalEvent(text);
    if (!res.ok) {
      setSubmittedError(res.error);
      return;
    }

    addCalendarEvent({
      title: res.event.title,
      date: res.event.date,
      time: res.event.time,
      rrule: res.event.rrule,
      category,
      source: 'nlp',
      reminder,
    });

    audioEngine.playComplete();
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: 'Event added to calendar',
          subtitle: res.event.summary,
          kind: 'success',
        },
      })
    );

    setText('');
    setSubmittedError(null);
    onClose();
  };

  const inlineError = submittedError ?? (parsed && !parsed.ok ? parsed.error : null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick add event"
      subtitle='Natural language anchored to Asia/Kolkata (e.g., "Banking mock test tomorrow at 6pm")'
      maxWidth={520}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <input
            className="field"
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (submittedError) setSubmittedError(null);
            }}
            placeholder='Try "SQLiteVerify review Friday at 5pm" or "Gym every weekday at 7am"'
            aria-label="Natural language event input"
            autoFocus
          />
          {inlineError && (
            <div
              role="alert"
              style={{
                marginTop: 6,
                fontSize: 13,
                color: 'var(--err)',
                fontWeight: 600,
              }}
            >
              {inlineError}
            </div>
          )}
        </div>

        {parsed?.ok && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 14,
              background: 'var(--in)',
              border: '1px solid rgba(91, 224, 165, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div className="xs" style={{ color: 'var(--ok)', fontWeight: 700 }}>
              <Sparkles size={12} style={{ display: 'inline', marginRight: 4 }} />
              PARSED PREVIEW
            </div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{parsed.event.title}</div>
            <div className="xs mut">
              {formatDisplayDate(parsed.event.date)}
              {parsed.event.time ? ` • ${formatTime12h(parsed.event.time)}` : ''}
              {parsed.event.rrule ? ' • Recurring' : ''}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="xs mut">Category</span>
            <select
              className="field"
              value={category}
              onChange={(e) => setCategory(e.target.value as LifeCategory)}
              style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }}
            >
              {LIFE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={reminder}
              onChange={(e) => setReminder(e.target.checked)}
            />
            <Bell size={14} color="var(--acc)" />
            <span className="xs">Reminder alert</span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn ghost sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn">
            <CalendarPlus size={16} />
            Add to Calendar
          </button>
        </div>
      </form>
    </Modal>
  );
};

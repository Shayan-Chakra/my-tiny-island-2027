import React, { useMemo, useState } from 'react';
import {
  BookHeart,
  Edit3,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import type { JournalEntry, MoodLevel, NoteLinkTarget, PlannerNote } from '../../types/island';
import { formatDisplayDate, formatShortDate } from '../../utils/date';
import { XP_AWARDS } from '../../utils/xp';
import { notifyActionSuccess, playTapFeedback } from '../workbench/workbenchUtils';

const MOOD_OPTIONS: Array<{ value: MoodLevel; emoji: string; label: string }> = [
  { value: 0, emoji: '🌧️', label: 'Heavy' },
  { value: 1, emoji: '☁️', label: 'Low' },
  { value: 2, emoji: '🌤️', label: 'Steady' },
  { value: 3, emoji: '☀️', label: 'Bright' },
  { value: 4, emoji: '✨', label: 'Radiant' },
];

const TRACK_OPTIONS: Array<NonNullable<JournalEntry['linkedTrack']>> = [
  'General',
  'SQLiteVerify',
  'Banking',
  'College',
  'Career',
];

const NOTE_CATEGORIES: Array<{ value: NoteLinkTarget; label: string }> = [
  { value: 'General', label: 'Quick / General' },
  { value: 'College', label: 'Subject (College)' },
  { value: 'SQLiteVerify', label: 'Research (SQLiteVerify)' },
  { value: 'Banking', label: 'Banking' },
  { value: 'Career', label: 'Career' },
];

export const JournalAndNotes: React.FC = () => {
  const journal = useIslandStore((s) => s.journal);
  const notes = useIslandStore((s) => s.notes);
  const todayKey = useIslandStore((s) => s.today.dateKey);
  const academic = useIslandStore((s) => s.academic);
  const banking = useIslandStore((s) => s.banking);
  const research = useIslandStore((s) => s.research);
  const career = useIslandStore((s) => s.career);

  const addJournalEntry = useIslandStore((s) => s.addJournalEntry);
  const updateJournalEntry = useIslandStore((s) => s.updateJournalEntry);
  const deleteJournalEntry = useIslandStore((s) => s.deleteJournalEntry);
  const addPlannerNote = useIslandStore((s) => s.addPlannerNote);
  const updatePlannerNote = useIslandStore((s) => s.updatePlannerNote);
  const deletePlannerNote = useIslandStore((s) => s.deletePlannerNote);

  const [tab, setTab] = useState<'journal' | 'notes'>('journal');

  // Journal state
  const [jSearch, setJSearch] = useState('');
  const [jTrackFilter, setJTrackFilter] = useState<string>('all');
  const [jMoodFilter, setJMoodFilter] = useState<string>('all');
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [jDate, setJDate] = useState(todayKey);
  const [jTitle, setJTitle] = useState('');
  const [jBody, setJBody] = useState('');
  const [jMood, setJMood] = useState<MoodLevel | null>(3);
  const [jTrack, setJTrack] = useState<NonNullable<JournalEntry['linkedTrack']>>('General');
  const [jTags, setJTags] = useState('');

  // Notes state
  const [nSearch, setNSearch] = useState('');
  const [nCatFilter, setNCatFilter] = useState<'all' | 'pinned' | NoteLinkTarget>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [nTitle, setNTitle] = useState('');
  const [nContent, setNContent] = useState('');
  const [nLinkedTo, setNLinkedTo] = useState<NoteLinkTarget>('General');
  const [nLinkedItem, setNLinkedItem] = useState('');
  const [nTags, setNTags] = useState('');
  const [nPinned, setNPinned] = useState(false);

  const filteredJournal = useMemo(() => {
    const q = jSearch.trim().toLowerCase();
    return [...journal]
      .filter((entry) => {
        if (jTrackFilter !== 'all' && entry.linkedTrack !== jTrackFilter) return false;
        if (jMoodFilter !== 'all' && String(entry.mood) !== jMoodFilter) return false;
        if (!q) return true;
        return (
          entry.title.toLowerCase().includes(q) ||
          entry.body.toLowerCase().includes(q) ||
          entry.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.updatedAt - a.updatedAt);
  }, [journal, jSearch, jTrackFilter, jMoodFilter]);

  // Exclude internal research dossier JSON notes from user-facing Notes Vault unless edited manually
  const userVisibleNotes = useMemo(
    () => notes.filter((n) => !n.tags.some((t) => t.startsWith('research-meta:'))),
    [notes]
  );

  const filteredNotes = useMemo(() => {
    const q = nSearch.trim().toLowerCase();
    return [...userVisibleNotes]
      .filter((note) => {
        if (nCatFilter === 'pinned' && !note.pinned) return false;
        if (nCatFilter !== 'all' && nCatFilter !== 'pinned' && note.linkedTo !== nCatFilter) {
          return false;
        }
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [userVisibleNotes, nSearch, nCatFilter]);

  const linkableSubItems = useMemo(() => {
    if (nLinkedTo === 'College') {
      return academic.subjects.map((s) => `${s.code} — ${s.name}`);
    }
    if (nLinkedTo === 'Banking') {
      return banking.subjects.map((s) => s.name);
    }
    if (nLinkedTo === 'SQLiteVerify') {
      return research.projects.map((p) => p.title);
    }
    if (nLinkedTo === 'Career') {
      return career.pipeline.map((j) => `${j.company} (${j.role})`);
    }
    return [];
  }, [nLinkedTo, academic.subjects, banking.subjects, research.projects, career.pipeline]);

  const resetJournalForm = () => {
    setEditingJournalId(null);
    setJDate(todayKey);
    setJTitle('');
    setJBody('');
    setJMood(3);
    setJTrack('General');
    setJTags('');
  };

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jBody.trim()) return;
    const tags = jTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingJournalId) {
      updateJournalEntry(editingJournalId, {
        dateKey: jDate,
        title: jTitle.trim() || `Reflection · ${formatShortDate(jDate)}`,
        body: jBody.trim(),
        mood: jMood,
        linkedTrack: jTrack,
        tags,
      });
      notifyActionSuccess('Journal entry updated', formatShortDate(jDate));
    } else {
      addJournalEntry({
        dateKey: jDate,
        title: jTitle.trim() || `Reflection · ${formatShortDate(jDate)}`,
        body: jBody.trim(),
        mood: jMood,
        linkedTrack: jTrack,
        tags,
      });
      notifyActionSuccess(
        'Journal entry saved',
        formatDisplayDate(jDate),
        { amount: XP_AWARDS.JOURNAL_ENTRY, label: 'Daily journal reflection' }
      );
    }
    resetJournalForm();
  };

  const handleEditJournal = (entry: JournalEntry) => {
    playTapFeedback();
    setEditingJournalId(entry.id);
    setJDate(entry.dateKey);
    setJTitle(entry.title);
    setJBody(entry.body);
    setJMood(entry.mood);
    setJTrack(entry.linkedTrack ?? 'General');
    setJTags(entry.tags.join(', '));
  };

  const resetNoteForm = () => {
    setEditingNoteId(null);
    setNTitle('');
    setNContent('');
    setNLinkedTo('General');
    setNLinkedItem('');
    setNTags('');
    setNPinned(false);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nTitle.trim() || !nContent.trim()) return;
    const parsedTags = nTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (nLinkedItem.trim() && !parsedTags.includes(nLinkedItem.trim())) {
      parsedTags.unshift(nLinkedItem.trim());
    }

    if (editingNoteId) {
      updatePlannerNote(editingNoteId, {
        title: nTitle.trim(),
        content: nContent.trim(),
        linkedTo: nLinkedTo,
        pinned: nPinned,
        tags: parsedTags,
      });
      notifyActionSuccess('Note updated', nTitle.trim());
    } else {
      addPlannerNote({
        title: nTitle.trim(),
        content: nContent.trim(),
        linkedTo: nLinkedTo,
        pinned: nPinned,
        tags: parsedTags,
      });
      notifyActionSuccess('Note saved', nTitle.trim());
    }
    resetNoteForm();
  };

  const handleEditNote = (note: PlannerNote) => {
    playTapFeedback();
    setEditingNoteId(note.id);
    setNTitle(note.title);
    setNContent(note.content);
    setNLinkedTo(note.linkedTo);
    setNLinkedItem('');
    setNTags(note.tags.join(', '));
    setNPinned(note.pinned);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookHeart size={22} color="var(--acc)" />
              <h2 style={{ fontSize: 22 }}>Personal Journal &amp; Notes Vault</h2>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              Freeform date-based reflections with mood tags + searchable notes linked to SQLiteVerify, Banking, College, and Career
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn sm ${tab === 'journal' ? '' : 'q'}`}
              onClick={() => {
                playTapFeedback();
                setTab('journal');
              }}
            >
              Daily Journal ({journal.length})
            </button>
            <button
              type="button"
              className={`btn sm ${tab === 'notes' ? '' : 'q'}`}
              onClick={() => {
                playTapFeedback();
                setTab('notes');
              }}
            >
              Notes Vault ({userVisibleNotes.length})
            </button>
          </div>
        </div>
      </div>

      {/* DAILY JOURNAL */}
      {tab === 'journal' && (
        <div className="grid">
          <form className="card c5" onSubmit={handleSaveJournal}>
            <h3 style={{ fontSize: 18 }}>
              {editingJournalId ? 'Edit Journal Entry' : 'Write Today’s Journal Entry'}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input
                className="field"
                type="date"
                value={jDate}
                onChange={(e) => setJDate(e.target.value)}
                required
              />
              <select
                className="field"
                value={jTrack}
                onChange={(e) =>
                  setJTrack(e.target.value as NonNullable<JournalEntry['linkedTrack']>)
                }
              >
                {TRACK_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    Track: {t}
                  </option>
                ))}
              </select>
            </div>
            <input
              className="field"
              placeholder="Entry title (optional)"
              value={jTitle}
              onChange={(e) => setJTitle(e.target.value)}
            />
            <div>
              <span className="xs mut">Mood Tag</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    className={`btn sm ${jMood === m.value ? '' : 'q'}`}
                    onClick={() => setJMood(jMood === m.value ? null : m.value)}
                  >
                    {m.emoji} {m.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              className="field"
              style={{ minHeight: 140 }}
              placeholder="What happened today? What worked, what felt heavy, and what matters tomorrow?"
              value={jBody}
              onChange={(e) => setJBody(e.target.value)}
              required
            />
            <input
              className="field"
              placeholder="Tags (comma-separated, e.g. focus, forensics, gratitude)"
              value={jTags}
              onChange={(e) => setJTags(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn" style={{ flex: 1 }}>
                <Plus size={16} />
                {editingJournalId ? 'Update Entry' : `Save Entry (+${XP_AWARDS.JOURNAL_ENTRY} XP)`}
              </button>
              {editingJournalId && (
                <button type="button" className="btn q" onClick={resetJournalForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="card c7">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1 1 200px' }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--mut)' }}
                />
                <input
                  className="field"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search journal entries..."
                  value={jSearch}
                  onChange={(e) => setJSearch(e.target.value)}
                />
              </div>
              <select
                className="field"
                style={{ width: 'auto' }}
                value={jTrackFilter}
                onChange={(e) => setJTrackFilter(e.target.value)}
              >
                <option value="all">All Tracks</option>
                {TRACK_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                className="field"
                style={{ width: 'auto' }}
                value={jMoodFilter}
                onChange={(e) => setJMoodFilter(e.target.value)}
              >
                <option value="all">All Moods</option>
                {MOOD_OPTIONS.map((m) => (
                  <option key={m.value} value={String(m.value)}>
                    {m.emoji} {m.label}
                  </option>
                ))}
              </select>
            </div>

            {filteredJournal.length === 0 ? (
              <p className="mut sm">No journal entries match yet. Start writing your first reflection on the left.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 520, overflowY: 'auto' }}>
                {filteredJournal.map((entry) => {
                  const moodDef = MOOD_OPTIONS.find((m) => m.value === entry.mood);
                  return (
                    <div
                      key={entry.id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--r-in)',
                        background: 'var(--in)',
                        border: '1px solid var(--line)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {moodDef ? `${moodDef.emoji} ` : ''}
                            {entry.title}
                          </div>
                          <div className="xs mut">
                            {formatDisplayDate(entry.dateKey)}
                            {entry.linkedTrack ? ` · ${entry.linkedTrack}` : ''}
                            {entry.tags.length > 0 ? ` · #${entry.tags.join(' #')}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => handleEditJournal(entry)}
                            aria-label={`Edit ${entry.title}`}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => deleteJournalEntry(entry.id)}
                            aria-label={`Delete ${entry.title}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <p className="sm" style={{ whiteSpace: 'pre-wrap' }}>
                        {entry.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* NOTES VAULT */}
      {tab === 'notes' && (
        <div className="grid">
          <form className="card c5" onSubmit={handleSaveNote}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: 18 }}>{editingNoteId ? 'Edit Note' : 'Create Linked Note'}</h3>
              <button
                type="button"
                className={`btn sm ${nPinned ? '' : 'q'}`}
                onClick={() => setNPinned((p) => !p)}
              >
                <Pin size={14} />
                {nPinned ? 'Pinned' : 'Pin Note'}
              </button>
            </div>

            <input
              className="field"
              placeholder="Note title"
              value={nTitle}
              onChange={(e) => setNTitle(e.target.value)}
              required
            />

            <select
              className="field"
              value={nLinkedTo}
              onChange={(e) => {
                setNLinkedTo(e.target.value as NoteLinkTarget);
                setNLinkedItem('');
              }}
            >
              {NOTE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  Category: {c.label}
                </option>
              ))}
            </select>

            {linkableSubItems.length > 0 && (
              <select
                className="field"
                value={nLinkedItem}
                onChange={(e) => setNLinkedItem(e.target.value)}
              >
                <option value="">Link to specific item (optional)</option>
                {linkableSubItems.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            )}

            <textarea
              className="field"
              style={{ minHeight: 140 }}
              placeholder="Write commands, forensic findings, formulas, interview prep, or quick ideas..."
              value={nContent}
              onChange={(e) => setNContent(e.target.value)}
              required
            />

            <input
              className="field"
              placeholder="Tags (comma-separated)"
              value={nTags}
              onChange={(e) => setNTags(e.target.value)}
            />

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn" style={{ flex: 1 }}>
                <StickyNote size={16} />
                {editingNoteId ? 'Update Note' : 'Save Note'}
              </button>
              {editingNoteId && (
                <button type="button" className="btn q" onClick={resetNoteForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="card c7">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1 1 200px' }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--mut)' }}
                />
                <input
                  className="field"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search notes & tags..."
                  value={nSearch}
                  onChange={(e) => setNSearch(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn sm ${nCatFilter === 'all' ? '' : 'q'}`}
                onClick={() => setNCatFilter('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`btn sm ${nCatFilter === 'pinned' ? '' : 'q'}`}
                onClick={() => setNCatFilter('pinned')}
              >
                Pinned
              </button>
              {NOTE_CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`btn sm ${nCatFilter === c.value ? '' : 'q'}`}
                  onClick={() => setNCatFilter(c.value)}
                >
                  {c.value}
                </button>
              ))}
            </div>

            {filteredNotes.length === 0 ? (
              <p className="mut sm">No notes found for this filter.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 500, overflowY: 'auto' }}>
                {filteredNotes.map((note) => (
                  <div
                    key={note.id}
                    style={{
                      padding: 14,
                      borderRadius: 'var(--r-in)',
                      background: 'var(--in)',
                      border: `1px solid ${note.pinned ? 'var(--gold)' : 'var(--line)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                          {note.pinned && <Pin size={13} color="var(--gold)" />}
                          {note.title}
                        </div>
                        <div className="xs mut">
                          Linked: <strong>{note.linkedTo}</strong>
                          {note.tags.length > 0 ? ` · ${note.tags.join(' · ')}` : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => updatePlannerNote(note.id, { pinned: !note.pinned })}
                          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                        >
                          {note.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => handleEditNote(note)}
                          aria-label={`Edit ${note.title}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => deletePlannerNote(note.id)}
                          aria-label={`Delete ${note.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <p className="sm" style={{ whiteSpace: 'pre-wrap' }}>
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Flame,
  Landmark,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import { exportBankingCsv, triggerFileDownload } from '../../storage/backup';
import { addDaysToDateKey, diffDaysDateKey, formatShortDate } from '../../utils/date';
import { XP_AWARDS } from '../../utils/xp';
import {
  computeBankingOverview,
  formatMinutesAsHoursMinutes,
  notifyActionSuccess,
  playTapFeedback,
} from '../workbench/workbenchUtils';

const TIMER_STORAGE_KEY = 'island-banking-quick-timer-v1';

interface QuickTimerState {
  subjectId: string;
  running: boolean;
  accumulatedSeconds: number;
  lastResumedAt: number | null;
}

function readTimerStorage(fallbackSubjectId: string): QuickTimerState {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) {
      return {
        subjectId: fallbackSubjectId,
        running: false,
        accumulatedSeconds: 0,
        lastResumedAt: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<QuickTimerState>;
    return {
      subjectId: parsed.subjectId || fallbackSubjectId,
      running: Boolean(parsed.running),
      accumulatedSeconds: Number(parsed.accumulatedSeconds) || 0,
      lastResumedAt: parsed.lastResumedAt ?? null,
    };
  } catch {
    return {
      subjectId: fallbackSubjectId,
      running: false,
      accumulatedSeconds: 0,
      lastResumedAt: null,
    };
  }
}

export const BankingCentre: React.FC = () => {
  const banking = useIslandStore((s) => s.banking);
  const todayKey = useIslandStore((s) => s.today.dateKey);

  const renameBankingSubject = useIslandStore((s) => s.renameBankingSubject);
  const setBankingDailyTarget = useIslandStore((s) => s.setBankingDailyTarget);
  const logBankingSession = useIslandStore((s) => s.logBankingSession);
  const deleteBankingSession = useIslandStore((s) => s.deleteBankingSession);

  // Subject renaming state
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Quick study timer state (persisted in localStorage)
  const [timer, setTimer] = useState<QuickTimerState>(() =>
    readTimerStorage(banking.subjects[0]?.id ?? 'bank-1')
  );
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // ignore storage quota errors
    }
  }, [timer]);

  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer.running]);

  const elapsedSeconds = useMemo(() => {
    if (!timer.running || !timer.lastResumedAt) return timer.accumulatedSeconds;
    return timer.accumulatedSeconds + Math.max(0, Math.floor((nowTick - timer.lastResumedAt) / 1000));
  }, [timer, nowTick]);

  // Session log form state
  const [formSubjectId, setFormSubjectId] = useState(banking.subjects[0]?.id ?? 'bank-1');
  const [formDate, setFormDate] = useState(todayKey);
  const [formDuration, setFormDuration] = useState(60);
  const [formTopics, setFormTopics] = useState('');
  const [formChapters, setFormChapters] = useState('');
  const [formAttempted, setFormAttempted] = useState(25);
  const [formCorrect, setFormCorrect] = useState(20);
  const [formPyqs, setFormPyqs] = useState(0);
  const [formMocks, setFormMocks] = useState(0);
  const [formMistakes, setFormMistakes] = useState(5);
  const [formMistakeNotes, setFormMistakeNotes] = useState('');
  const [formRevisions, setFormRevisions] = useState(0);
  const [formNotes, setFormNotes] = useState('');

  // History filter & monthly summary selector
  const [historyFilterSubject, setHistoryFilterSubject] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState(todayKey.slice(0, 7));

  const overview = useMemo(() => computeBankingOverview(banking, todayKey), [banking, todayKey]);

  const subjectById = useMemo(
    () => new Map(banking.subjects.map((s) => [s.id, s])),
    [banking.subjects]
  );

  // Per-subject comprehensive stats
  const subjectStats = useMemo(() => {
    return banking.subjects.map((sub) => {
      const subSessions = banking.sessions.filter((s) => s.subjectId === sub.id);
      const totalMinutes = subSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
      const todayMinutes = overview.todayBySubject[sub.id] ?? 0;
      const chaptersSet = new Set<string>();
      const topicsSet = new Set<string>();
      let attempted = 0;
      let correct = 0;
      let pyqs = 0;
      let mocks = 0;
      let mistakes = 0;
      let revisions = 0;
      let lastStudiedDate = '';

      for (const s of subSessions) {
        s.chapters.forEach((c) => chaptersSet.add(c));
        s.topics.forEach((t) => topicsSet.add(t));
        attempted += s.questionsAttempted;
        correct += s.questionsCorrect;
        pyqs += s.pyqsSolved;
        mocks += s.mocksCompleted;
        mistakes += s.mistakesCount;
        revisions += s.revisionsCount;
        if (!lastStudiedDate || s.dateKey > lastStudiedDate) {
          lastStudiedDate = s.dateKey;
        }
      }

      const avgAccuracy =
        attempted > 0
          ? Math.round((correct / attempted) * 1000) / 10
          : subSessions.length > 0
            ? Math.round(
                (subSessions.reduce((a, b) => a + b.accuracyPercent, 0) / subSessions.length) * 10
              ) / 10
            : null;

      const daysSinceStudied = lastStudiedDate ? diffDaysDateKey(lastStudiedDate, todayKey) : null;
      const isWeak =
        (avgAccuracy !== null && avgAccuracy < 70) ||
        (banking.sessions.length >= 3 && totalMinutes < banking.dailyTargetMinutes);
      const revisionDue =
        subSessions.length > 0 &&
        (revisions === 0 || mistakes >= 10 || (daysSinceStudied !== null && daysSinceStudied >= 7));

      return {
        subject: sub,
        sessionsCount: subSessions.length,
        totalMinutes,
        todayMinutes,
        chaptersCount: chaptersSet.size,
        topicsCount: topicsSet.size,
        attempted,
        correct,
        pyqs,
        mocks,
        mistakes,
        revisions,
        avgAccuracy,
        lastStudiedDate,
        isWeak,
        revisionDue,
      };
    });
  }, [banking, overview.todayBySubject, todayKey]);

  const weakSubjects = useMemo(() => subjectStats.filter((s) => s.isWeak), [subjectStats]);
  const revisionDueSubjects = useMemo(
    () => subjectStats.filter((s) => s.revisionDue),
    [subjectStats]
  );

  // Weekly 7-day SVG chart data
  const weeklyChartDays = useMemo(() => {
    const days: Array<{
      dateKey: string;
      label: string;
      totalMinutes: number;
      bySubject: Record<string, number>;
    }> = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const dk = addDaysToDateKey(todayKey, offset);
      const bySubject: Record<string, number> = {};
      let totalMinutes = 0;
      for (const s of banking.subjects) bySubject[s.id] = 0;
      for (const ses of banking.sessions) {
        if (ses.dateKey === dk) {
          bySubject[ses.subjectId] = (bySubject[ses.subjectId] ?? 0) + ses.durationMinutes;
          totalMinutes += ses.durationMinutes;
        }
      }
      days.push({
        dateKey: dk,
        label: formatShortDate(dk),
        totalMinutes,
        bySubject,
      });
    }
    return days;
  }, [banking.sessions, banking.subjects, todayKey]);

  // Monthly summary
  const monthlyStats = useMemo(() => {
    const monthSessions = banking.sessions.filter((s) => s.dateKey.startsWith(selectedMonth));
    const totalMinutes = monthSessions.reduce((a, b) => a + b.durationMinutes, 0);
    const attempted = monthSessions.reduce((a, b) => a + b.questionsAttempted, 0);
    const correct = monthSessions.reduce((a, b) => a + b.questionsCorrect, 0);
    const pyqs = monthSessions.reduce((a, b) => a + b.pyqsSolved, 0);
    const mocks = monthSessions.reduce((a, b) => a + b.mocksCompleted, 0);
    const mistakes = monthSessions.reduce((a, b) => a + b.mistakesCount, 0);
    const revisions = monthSessions.reduce((a, b) => a + b.revisionsCount, 0);
    const activeDays = new Set(monthSessions.map((s) => s.dateKey)).size;

    const perSubject = banking.subjects.map((sub) => {
      const list = monthSessions.filter((s) => s.subjectId === sub.id);
      const mins = list.reduce((a, b) => a + b.durationMinutes, 0);
      const att = list.reduce((a, b) => a + b.questionsAttempted, 0);
      const cor = list.reduce((a, b) => a + b.questionsCorrect, 0);
      return {
        subject: sub,
        sessions: list.length,
        minutes: mins,
        accuracy: att > 0 ? Math.round((cor / att) * 1000) / 10 : null,
      };
    });

    return {
      sessionsCount: monthSessions.length,
      totalMinutes,
      attempted,
      accuracy: attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : null,
      pyqs,
      mocks,
      mistakes,
      revisions,
      activeDays,
      perSubject,
    };
  }, [banking.sessions, banking.subjects, selectedMonth]);

  const filteredSessions = useMemo(
    () =>
      banking.sessions.filter(
        (s) => historyFilterSubject === 'all' || s.subjectId === historyFilterSubject
      ),
    [banking.sessions, historyFilterSubject]
  );

  const handleRenameSubmit = (id: string) => {
    if (renameDraft.trim()) {
      renameBankingSubject(id, renameDraft.trim());
      notifyActionSuccess('Subject renamed', renameDraft.trim());
    }
    setEditingSubId(null);
    setRenameDraft('');
  };

  const handleStartTimerFor = (subjectId: string) => {
    playTapFeedback();
    setTimer({
      subjectId,
      running: true,
      accumulatedSeconds: timer.subjectId === subjectId ? timer.accumulatedSeconds : 0,
      lastResumedAt: Date.now(),
    });
    setFormSubjectId(subjectId);
  };

  const handlePauseTimer = () => {
    if (!timer.running || !timer.lastResumedAt) return;
    playTapFeedback();
    const added = Math.max(0, Math.floor((Date.now() - timer.lastResumedAt) / 1000));
    setTimer({
      ...timer,
      running: false,
      accumulatedSeconds: timer.accumulatedSeconds + added,
      lastResumedAt: null,
    });
  };

  const handleResumeTimer = () => {
    if (timer.running) return;
    playTapFeedback();
    setTimer({
      ...timer,
      running: true,
      lastResumedAt: Date.now(),
    });
  };

  const handleResetTimer = () => {
    playTapFeedback();
    setTimer({
      ...timer,
      running: false,
      accumulatedSeconds: 0,
      lastResumedAt: null,
    });
  };

  const handleApplyTimerToForm = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    setFormSubjectId(timer.subjectId);
    setFormDuration(mins);
    handleResetTimer();
    notifyActionSuccess('Timer captured', `${mins} minute(s) filled into session form below.`);
  };

  const handleLogSession = (e: React.FormEvent) => {
    e.preventDefault();
    const attempted = Math.max(0, Number(formAttempted) || 0);
    const correct = Math.max(0, Math.min(attempted || Number.MAX_SAFE_INTEGER, Number(formCorrect) || 0));
    const accuracyPercent =
      attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : 100;

    logBankingSession({
      dateKey: formDate,
      subjectId: formSubjectId,
      durationMinutes: Math.max(1, Number(formDuration) || 1),
      topics: formTopics
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      chapters: formChapters
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      questionsAttempted: attempted,
      questionsCorrect: correct,
      pyqsSolved: Math.max(0, Number(formPyqs) || 0),
      mocksCompleted: Math.max(0, Number(formMocks) || 0),
      accuracyPercent,
      mistakesCount: Math.max(0, Number(formMistakes) || 0),
      mistakeNotes: formMistakeNotes.trim() || undefined,
      revisionsCount: Math.max(0, Number(formRevisions) || 0),
      notes: formNotes.trim() || undefined,
    });

    const sub = subjectById.get(formSubjectId);
    notifyActionSuccess(
      'Banking session logged',
      `${sub?.name ?? 'Subject'} · ${formDuration}m`,
      { amount: XP_AWARDS.BANKING_SESSION, label: 'Banking study session' }
    );

    setFormTopics('');
    setFormChapters('');
    setFormMistakeNotes('');
    setFormNotes('');
  };

  const handleExportCsv = () => {
    const csv = exportBankingCsv(banking);
    triggerFileDownload(`banking-prep-${todayKey}.csv`, csv, 'text/csv;charset=utf-8;');
    notifyActionSuccess('Banking CSV exported', `${banking.sessions.length} study session(s)`);
  };

  const formatHms = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const chartMaxMinutes = Math.max(
    overview.todayTargetTotal,
    ...weeklyChartDays.map((d) => d.totalMinutes),
    60
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Landmark size={22} color="var(--gold)" />
              <h2 style={{ fontSize: 22 }}>Banking Examination Preparation</h2>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              5 configurable subjects · {banking.dailyTargetMinutes}m daily target per subject (
              {formatMinutesAsHoursMinutes(overview.todayTargetTotal)} total/day)
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label
              className="sm"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--in)',
                padding: '6px 12px',
                borderRadius: 'var(--r-pill)',
                border: '1px solid var(--line)',
              }}
            >
              <Target size={14} color="var(--acc)" />
              <span className="mut">Daily Target / Subject</span>
              <input
                type="number"
                min={15}
                max={360}
                step={5}
                value={banking.dailyTargetMinutes}
                onChange={(e) => setBankingDailyTarget(Number(e.target.value) || 60)}
                style={{
                  width: 56,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontWeight: 700,
                  textAlign: 'center',
                }}
                aria-label="Daily target minutes per banking subject"
              />
              <span className="xs mut">min</span>
            </label>
            <button type="button" className="btn q sm" onClick={handleExportCsv}>
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid">
        <div className="card c3">
          <span className="xs mut">Today&apos;s Study</span>
          <strong style={{ fontSize: 24 }}>
            {formatMinutesAsHoursMinutes(overview.todayMinutes)} /{' '}
            {formatMinutesAsHoursMinutes(overview.todayTargetTotal)}
          </strong>
          <span className="xs mut">Across 5 daily targets</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Total Study Hours</span>
          <strong style={{ fontSize: 24 }}>{overview.totalHours}h</strong>
          <span className="xs mut">{banking.sessions.length} logged session(s)</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Overall Accuracy</span>
          <strong style={{ fontSize: 24 }}>
            {overview.overallAccuracy === null ? '—' : `${overview.overallAccuracy}%`}
          </strong>
          <span className="xs mut">
            {weakSubjects.length > 0
              ? `${weakSubjects.length} weak subject alert`
              : 'Balanced accuracy'}
          </span>
        </div>
        <div className="card c3">
          <span className="xs mut">7-Day Consistency</span>
          <strong style={{ fontSize: 24 }}>
            {overview.weeklyActiveDays}/7 days ({Math.round((overview.weeklyActiveDays / 7) * 100)}%)
          </strong>
          <span className="xs mut">
            {revisionDueSubjects.length} subject(s) due for revision
          </span>
        </div>
      </div>

      {/* Today's 5 Configurable Subjects */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ fontSize: 18 }}>Today&apos;s 5 Subjects (Renameable &amp; Individual 60m Targets)</h3>
          <span className="xs mut">Click edit icon to customize subject name</span>
        </div>

        <div className="grid">
          {subjectStats.map((stat) => {
            const pct = Math.min(
              100,
              Math.round((stat.todayMinutes / Math.max(1, banking.dailyTargetMinutes)) * 100)
            );
            const isRenaming = editingSubId === stat.subject.id;

            return (
              <div
                key={stat.subject.id}
                className="c4"
                style={{
                  padding: 14,
                  borderRadius: 'var(--r-in)',
                  background: 'var(--in)',
                  border: '1px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  {isRenaming ? (
                    <div style={{ display: 'flex', gap: 6, flex: 1 }}>
                      <input
                        className="field"
                        style={{ minHeight: 34, padding: '4px 10px' }}
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameSubmit(stat.subject.id);
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => handleRenameSubmit(stat.subject.id)}
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 999,
                            background: stat.subject.color,
                            flexShrink: 0,
                          }}
                        />
                        <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {stat.subject.name}
                        </strong>
                      </div>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => {
                          setEditingSubId(stat.subject.id);
                          setRenameDraft(stat.subject.name);
                        }}
                        aria-label={`Rename ${stat.subject.name}`}
                      >
                        <Edit2 size={13} />
                      </button>
                    </>
                  )}
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }} className="xs">
                    <span>
                      Today: <strong>{stat.todayMinutes}m</strong> / {banking.dailyTargetMinutes}m
                    </span>
                    <span style={{ color: pct >= 100 ? 'var(--ok)' : 'var(--mut)', fontWeight: 700 }}>
                      {pct}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 999,
                      background: 'var(--card)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: pct >= 100 ? 'var(--ok)' : stat.subject.color,
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>

                <div className="xs mut" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                  <span>
                    Total: {formatMinutesAsHoursMinutes(stat.totalMinutes)} · {stat.chaptersCount} ch
                  </span>
                  <span>
                    Acc: {stat.avgAccuracy === null ? '—' : `${stat.avgAccuracy}%`}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {stat.isWeak && (
                      <span
                        className="xs"
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'color-mix(in srgb, var(--err) 20%, transparent)',
                          color: 'var(--err)',
                          fontWeight: 700,
                        }}
                      >
                        Weak
                      </span>
                    )}
                    {stat.revisionDue && (
                      <span
                        className="xs"
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'color-mix(in srgb, var(--warn) 20%, transparent)',
                          color: 'var(--warn)',
                          fontWeight: 700,
                        }}
                      >
                        Revise
                      </span>
                    )}
                    {pct >= 100 && (
                      <span
                        className="xs"
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'color-mix(in srgb, var(--ok) 20%, transparent)',
                          color: 'var(--ok)',
                          fontWeight: 700,
                        }}
                      >
                        Target Hit
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn q sm"
                    onClick={() => handleStartTimerFor(stat.subject.id)}
                  >
                    <Play size={13} />
                    Study
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Study Timer + Session Logger */}
      <div className="grid">
        <div className="card c4">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={18} color="var(--acc)" />
            <h3 style={{ fontSize: 18 }}>Quick Study Timer</h3>
          </div>
          <select
            className="field"
            value={timer.subjectId}
            onChange={(e) =>
              setTimer((t) => ({ ...t, subjectId: e.target.value }))
            }
          >
            {banking.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div
            style={{
              textAlign: 'center',
              padding: '16px 10px',
              borderRadius: 'var(--r-in)',
              background: 'var(--in)',
              border: '1px solid var(--line)',
            }}
          >
            <div style={{ fontSize: 34, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {formatHms(elapsedSeconds)}
            </div>
            <div className="xs mut">
              {timer.running ? 'Recording active banking study...' : 'Ready to track study duration'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!timer.running ? (
              <button
                type="button"
                className="btn"
                style={{ flex: 1 }}
                onClick={elapsedSeconds > 0 ? handleResumeTimer : () => handleStartTimerFor(timer.subjectId)}
              >
                <Play size={15} />
                {elapsedSeconds > 0 ? 'Resume' : 'Start'}
              </button>
            ) : (
              <button type="button" className="btn q" style={{ flex: 1 }} onClick={handlePauseTimer}>
                <Pause size={15} />
                Pause
              </button>
            )}
            <button type="button" className="btn ghost" onClick={handleResetTimer} aria-label="Reset timer">
              <RotateCcw size={15} />
            </button>
          </div>
          <button
            type="button"
            className="btn q"
            disabled={elapsedSeconds < 30}
            onClick={handleApplyTimerToForm}
          >
            <CheckCircle2 size={15} />
            Send Duration to Session Form
          </button>
        </div>

        {/* Manual / Full Session Entry Form */}
        <form className="card c8" onSubmit={handleLogSession}>
          <h3 style={{ fontSize: 18 }}>Log Study Session (Topics, PYQs, Mocks &amp; Mistakes)</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Subject</span>
              <select
                className="field"
                value={formSubjectId}
                onChange={(e) => setFormSubjectId(e.target.value)}
              >
                {banking.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Date</span>
              <input
                className="field"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                required
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Duration (min)</span>
              <input
                className="field"
                type="number"
                min={1}
                max={720}
                value={formDuration}
                onChange={(e) => setFormDuration(Number(e.target.value))}
                required
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <input
              className="field"
              placeholder="Topics (comma-separated)"
              value={formTopics}
              onChange={(e) => setFormTopics(e.target.value)}
            />
            <input
              className="field"
              placeholder="Chapters completed (comma-separated)"
              value={formChapters}
              onChange={(e) => setFormChapters(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Attempted</span>
              <input
                className="field"
                type="number"
                min={0}
                value={formAttempted}
                onChange={(e) => setFormAttempted(Number(e.target.value))}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Correct</span>
              <input
                className="field"
                type="number"
                min={0}
                value={formCorrect}
                onChange={(e) => setFormCorrect(Number(e.target.value))}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">PYQs Solved</span>
              <input
                className="field"
                type="number"
                min={0}
                value={formPyqs}
                onChange={(e) => setFormPyqs(Number(e.target.value))}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Mocks</span>
              <input
                className="field"
                type="number"
                min={0}
                value={formMocks}
                onChange={(e) => setFormMocks(Number(e.target.value))}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Mistakes</span>
              <input
                className="field"
                type="number"
                min={0}
                value={formMistakes}
                onChange={(e) => setFormMistakes(Number(e.target.value))}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Revisions</span>
              <input
                className="field"
                type="number"
                min={0}
                value={formRevisions}
                onChange={(e) => setFormRevisions(Number(e.target.value))}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <input
              className="field"
              placeholder="Mistake tracking notes (error types, weak traps)"
              value={formMistakeNotes}
              onChange={(e) => setFormMistakeNotes(e.target.value)}
            />
            <input
              className="field"
              placeholder="Session notes / takeaways"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="xs mut">
              Computed Accuracy:{' '}
              <strong>
                {formAttempted > 0
                  ? `${Math.round((Math.min(formCorrect, formAttempted) / formAttempted) * 1000) / 10}%`
                  : '100%'}
              </strong>
            </span>
            <button type="submit" className="btn">
              <Plus size={16} />
              Log Session (+{XP_AWARDS.BANKING_SESSION} XP)
            </button>
          </div>
        </form>
      </div>

      {/* Weekly SVG Chart + Weak & Revision Insights */}
      <div className="grid">
        <div className="card c7">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} color="var(--acc)" />
            <h3 style={{ fontSize: 18 }}>Weekly Subject Performance (Last 7 Days)</h3>
          </div>
          <svg
            viewBox="0 0 640 230"
            role="img"
            aria-label="Weekly banking study minutes stacked by subject"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            {/* Target reference line */}
            {(() => {
              const targetY = 185 - Math.min(1, overview.todayTargetTotal / chartMaxMinutes) * 155;
              return (
                <g>
                  <line
                    x1={42}
                    y1={targetY}
                    x2={620}
                    y2={targetY}
                    stroke="var(--gold)"
                    strokeDasharray="5 4"
                    strokeWidth={1.5}
                    opacity={0.75}
                  />
                  <text x={46} y={Math.max(14, targetY - 5)} fill="var(--gold)" fontSize="10" fontWeight="600">
                    Daily Target ({overview.todayTargetTotal}m)
                  </text>
                </g>
              );
            })()}

            {/* Baseline */}
            <line x1={42} y1={185} x2={620} y2={185} stroke="var(--line)" strokeWidth={1.5} />

            {weeklyChartDays.map((day, idx) => {
              const barW = 44;
              const gap = (620 - 42 - 7 * barW) / 8;
              const x = 42 + gap * (idx + 1) + barW * idx;
              let currentY = 185;

              return (
                <g key={day.dateKey}>
                  {banking.subjects.map((sub) => {
                    const mins = day.bySubject[sub.id] ?? 0;
                    if (mins <= 0) return null;
                    const h = Math.max(3, (mins / chartMaxMinutes) * 155);
                    currentY -= h;
                    return (
                      <rect
                        key={sub.id}
                        x={x}
                        y={currentY}
                        width={barW}
                        height={h}
                        rx={4}
                        fill={sub.color}
                      >
                        <title>{`${day.label} — ${sub.name}: ${mins}m`}</title>
                      </rect>
                    );
                  })}
                  <text
                    x={x + barW / 2}
                    y={204}
                    textAnchor="middle"
                    fill="var(--mut)"
                    fontSize="11"
                  >
                    {day.label}
                  </text>
                  {day.totalMinutes > 0 && (
                    <text
                      x={x + barW / 2}
                      y={Math.max(12, currentY - 6)}
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {day.totalMinutes}m
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {banking.subjects.map((s) => (
              <span key={s.id} className="xs" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color }} />
                {s.name}
              </span>
            ))}
          </div>
        </div>

        {/* Weak Subjects, Revision Due & Monthly Summary */}
        <div className="card c5">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h3 style={{ fontSize: 18 }}>Monthly &amp; Diagnostic Summary</h3>
            <input
              className="field"
              type="month"
              style={{ width: 'auto', minHeight: 34, padding: '4px 10px' }}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select summary month"
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              padding: 12,
              borderRadius: 'var(--r-in)',
              background: 'var(--in)',
            }}
          >
            <div className="xs">
              <div className="mut">Month Study</div>
              <strong>{formatMinutesAsHoursMinutes(monthlyStats.totalMinutes)}</strong>
            </div>
            <div className="xs">
              <div className="mut">Month Accuracy</div>
              <strong>{monthlyStats.accuracy === null ? '—' : `${monthlyStats.accuracy}%`}</strong>
            </div>
            <div className="xs">
              <div className="mut">PYQs / Mocks</div>
              <strong>
                {monthlyStats.pyqs} PYQs · {monthlyStats.mocks} mocks
              </strong>
            </div>
            <div className="xs">
              <div className="mut">Mistakes / Revisions</div>
              <strong>
                {monthlyStats.mistakes} err · {monthlyStats.revisions} rev
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="sm" style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertCircle size={15} color="var(--err)" />
              Weak Subjects
            </div>
            {weakSubjects.length === 0 ? (
              <p className="xs mut">No weak subjects flagged yet.</p>
            ) : (
              weakSubjects.map((w) => (
                <div key={w.subject.id} className="xs" style={{ color: 'var(--err)' }}>
                  • {w.subject.name} (
                  {w.avgAccuracy !== null ? `${w.avgAccuracy}% acc` : `${w.totalMinutes}m total`})
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="sm" style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Flame size={15} color="var(--warn)" />
              Revision Due
            </div>
            {revisionDueSubjects.length === 0 ? (
              <p className="xs mut">All studied subjects are recently revised.</p>
            ) : (
              revisionDueSubjects.map((r) => (
                <div key={r.subject.id} className="xs" style={{ color: 'var(--warn)' }}>
                  • {r.subject.name} ({r.revisions} revisions · {r.mistakes} mistakes)
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Session & Mistake Ledger */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpenCheck size={18} color="var(--acc)" />
            <h3 style={{ fontSize: 18 }}>Study, Revision &amp; Mistake Log ({filteredSessions.length})</h3>
          </div>
          <select
            className="field"
            style={{ width: 'auto', minHeight: 36, padding: '4px 12px' }}
            value={historyFilterSubject}
            onChange={(e) => setHistoryFilterSubject(e.target.value)}
          >
            <option value="all">All 5 Subjects</option>
            {banking.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {filteredSessions.length === 0 ? (
          <p className="mut sm">No banking study sessions logged yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
            {filteredSessions.map((ses) => {
              const sub = subjectById.get(ses.subjectId);
              return (
                <div
                  key={ses.id}
                  style={{
                    padding: 12,
                    borderRadius: 'var(--r-in)',
                    background: 'var(--in)',
                    border: '1px solid var(--line)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ fontWeight: 700 }}>
                      {sub?.name ?? ses.subjectId} · {ses.durationMinutes}m ·{' '}
                      <span className="mut sm">{formatShortDate(ses.dateKey)}</span>
                    </div>
                    <div className="xs mut">
                      Q: {ses.questionsCorrect}/{ses.questionsAttempted} ({ses.accuracyPercent}%) ·
                      PYQs: {ses.pyqsSolved} · Mocks: {ses.mocksCompleted} · Mistakes:{' '}
                      {ses.mistakesCount} · Revisions: {ses.revisionsCount}
                    </div>
                    {(ses.topics.length > 0 || ses.chapters.length > 0) && (
                      <div className="xs">
                        {ses.topics.length > 0 && `Topics: ${ses.topics.join(', ')}`}
                        {ses.topics.length > 0 && ses.chapters.length > 0 ? ' · ' : ''}
                        {ses.chapters.length > 0 && `Chapters: ${ses.chapters.join(', ')}`}
                      </div>
                    )}
                    {ses.mistakeNotes && (
                      <div className="xs" style={{ color: 'var(--err)' }}>
                        Mistake note: {ses.mistakeNotes}
                      </div>
                    )}
                    {ses.notes && <div className="xs mut">{ses.notes}</div>}
                  </div>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => {
                      deleteBankingSession(ses.id);
                      notifyActionSuccess('Session deleted', undefined, undefined, 'info');
                    }}
                    aria-label="Delete banking session"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

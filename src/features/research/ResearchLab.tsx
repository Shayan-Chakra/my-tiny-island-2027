import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CalendarPlus,
  CheckSquare,
  Clock,
  Download,
  Edit3,
  FlaskConical,
  History,
  Lock,
  Microscope,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import { exportResearchCsv, triggerFileDownload } from '../../storage/backup';
import type { ResearchAttendanceEntry, ResearchProject } from '../../types/island';
import {
  ACADEMIC_START_DATE,
  addDaysToDateKey,
  diffDaysDateKey,
  formatDisplayDate,
  formatShortDate,
} from '../../utils/date';
import { XP_AWARDS } from '../../utils/xp';
import {
  computeResearchOverview,
  formatMinutesAsHoursMinutes,
  notifyActionSuccess,
  playTapFeedback,
} from '../workbench/workbenchUtils';

interface ResearchRichMeta {
  objective: string;
  researchQuestions: string;
  methodology: string;
  currentPhase: string;
  milestones: string;
  literatureRefs: string[];
  findings: string;
  limitations: string;
  nextSteps: string;
}

const DEFAULT_SQLITE_META: ResearchRichMeta = {
  objective:
    'Verify persistence, consistency, and forensic recoverability of Android SQLite databases across WAL, SHM, and rollback Journal states under controlled transactions.',
  researchQuestions:
    '1. Which deleted or uncommitted SQLite records persist across WAL/SHM/Journal checkpoints?\n2. How reliably do SHA-256 hashes and page-level diffs validate acquisition integrity?',
  methodology:
    'Controlled Android emulator environment -> synthetic user interaction -> ADB/logical extraction -> SQLite/WAL/SHM/Journal byte & page analysis -> before/after state diffing & SHA-256 verification.',
  currentPhase: 'Phase 1 — Pre-Launch Environment Design (Active from Jan 19, 2027)',
  milestones:
    'M1: Emulator Baseline · M2: Synthetic Data Seeding · M3: WAL/SHM/Journal Parsing · M4: Recovery & Dissertation Validation',
  literatureRefs: [
    'SQLite File Format & Write-Ahead Logging Official Specification',
    'NIST Mobile Device Forensics Guidelines (SP 800-101 Rev. 1)',
    'Forensic Analysis of SQLite WAL & Unallocated Pages in Android Artifacts',
  ],
  findings: 'Pending controlled runs starting January 19, 2027.',
  limitations: 'Emulator behavior vs physical hardware wear-leveling / FDE/FBE differences.',
  nextSteps: 'Finalize Android emulator image and synthetic account test script for Jan 19 launch.',
};

const EMPTY_META: ResearchRichMeta = {
  objective: '',
  researchQuestions: '',
  methodology: '',
  currentPhase: 'Planning',
  milestones: '',
  literatureRefs: [],
  findings: '',
  limitations: '',
  nextSteps: '',
};

const OVERRIDE_STORAGE_KEY = 'island-research-prelaunch-override-v1';

function readOverrides(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(OVERRIDE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export const ResearchLab: React.FC = () => {
  const research = useIslandStore((s) => s.research);
  const todayKey = useIslandStore((s) => s.today.dateKey);
  const notes = useIslandStore((s) => s.notes);

  const addResearchProject = useIslandStore((s) => s.addResearchProject);
  const updateResearchProject = useIslandStore((s) => s.updateResearchProject);
  const toggleResearchChecklistItem = useIslandStore((s) => s.toggleResearchChecklistItem);
  const addResearchChecklistItem = useIslandStore((s) => s.addResearchChecklistItem);
  const removeResearchChecklistItem = useIslandStore((s) => s.removeResearchChecklistItem);
  const startResearchStopwatch = useIslandStore((s) => s.startResearchStopwatch);
  const pauseResearchStopwatch = useIslandStore((s) => s.pauseResearchStopwatch);
  const resumeResearchStopwatch = useIslandStore((s) => s.resumeResearchStopwatch);
  const stopAndSaveResearchStopwatch = useIslandStore((s) => s.stopAndSaveResearchStopwatch);
  const addManualResearchAttendance = useIslandStore((s) => s.addManualResearchAttendance);
  const editResearchAttendanceEntry = useIslandStore((s) => s.editResearchAttendanceEntry);
  const addPlannerNote = useIslandStore((s) => s.addPlannerNote);
  const updatePlannerNote = useIslandStore((s) => s.updatePlannerNote);
  const addCalendarEvent = useIslandStore((s) => s.addCalendarEvent);

  const [selectedProjectId, setSelectedProjectId] = useState(
    research.projects[0]?.id ?? 'res-sqliteverify'
  );
  const activeProject = useMemo(
    () =>
      research.projects.find((p) => p.id === selectedProjectId) ?? research.projects[0],
    [research.projects, selectedProjectId]
  );

  // Manual pre-launch override for projects whose startDate > todayKey (e.g. SQLiteVerify before Jan 19, 2027)
  const [prelaunchOverrides, setPrelaunchOverrides] = useState<Record<string, boolean>>(readOverrides);
  const toggleOverride = (projectId: string) => {
    const next = { ...prelaunchOverrides, [projectId]: !prelaunchOverrides[projectId] };
    setPrelaunchOverrides(next);
    try {
      localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    notifyActionSuccess(
      next[projectId] ? 'Pre-launch override enabled' : 'Pre-launch lock restored',
      activeProject?.title,
      undefined,
      next[projectId] ? 'warn' : 'info'
    );
  };

  const isBeforeStart = activeProject ? todayKey < activeProject.startDate : false;
  const isScheduleAllowed = !isBeforeStart || Boolean(activeProject && prelaunchOverrides[activeProject.id]);

  // Live stopwatch ticker
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (!research.activeSession?.running) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [research.activeSession?.running]);

  const activeStopwatchSeconds = useMemo(() => {
    const act = research.activeSession;
    if (!act) return 0;
    if (!act.running || !act.lastResumedAt) return act.accumulatedSeconds;
    return act.accumulatedSeconds + Math.max(0, Math.floor((nowTick - act.lastResumedAt) / 1000));
  }, [research.activeSession, nowTick]);

  // Stopwatch session details
  const [swObjective, setSwObjective] = useState('SQLiteVerify Lab Run');
  const [swWorkCompleted, setSwWorkCompleted] = useState('');
  const [swOutcome, setSwOutcome] = useState('');
  const [swNextAction, setSwNextAction] = useState('');

  // Overview rich metadata stored in PlannerNote tagged `research-meta:${projectId}`
  const metaTag = activeProject ? `research-meta:${activeProject.id}` : '';
  const metaNote = useMemo(
    () => notes.find((n) => n.tags.includes(metaTag)),
    [notes, metaTag]
  );

  const parsedMeta: ResearchRichMeta = useMemo(() => {
    const fallback =
      activeProject?.id === 'res-sqliteverify' ? DEFAULT_SQLITE_META : EMPTY_META;
    if (!metaNote) return fallback;
    try {
      return { ...fallback, ...(JSON.parse(metaNote.content) as Partial<ResearchRichMeta>) };
    } catch {
      return fallback;
    }
  }, [metaNote, activeProject?.id]);

  const [metaDraft, setMetaDraft] = useState<ResearchRichMeta>(parsedMeta);
  const [newLitRef, setNewLitRef] = useState('');
  useEffect(() => {
    setMetaDraft(parsedMeta);
  }, [parsedMeta]);

  const saveRichMeta = (nextMeta: ResearchRichMeta, quiet = false) => {
    if (!activeProject) return;
    const payload = JSON.stringify(nextMeta);
    if (metaNote) {
      updatePlannerNote(metaNote.id, {
        title: `${activeProject.title} — Research Dossier`,
        content: payload,
      });
    } else {
      addPlannerNote({
        title: `${activeProject.title} — Research Dossier`,
        content: payload,
        linkedTo: 'SQLiteVerify',
        pinned: false,
        tags: [metaTag, activeProject.domain],
      });
    }
    if (!quiet) {
      notifyActionSuccess('Research overview saved', activeProject.title);
    }
  };

  // Checklist add & inline edit
  const [newCheckTitle, setNewCheckTitle] = useState('');
  const [newCheckPhase, setNewCheckPhase] = useState('4. Artifacts');
  const [editingCheckId, setEditingCheckId] = useState<string | null>(null);
  const [editCheckTitle, setEditCheckTitle] = useState('');
  const [editCheckPhase, setEditCheckPhase] = useState('');
  const [editCheckNotes, setEditCheckNotes] = useState('');

  // Manual attendance entry & edit history
  const [manualDate, setManualDate] = useState(
    activeProject && todayKey < activeProject.startDate ? activeProject.startDate : todayKey
  );
  const [manualMinutes, setManualMinutes] = useState(60);
  const [manualWorkDone, setManualWorkDone] = useState('');
  const [manualNotes, setManualNotes] = useState('');

  const [editingEntry, setEditingEntry] = useState<ResearchAttendanceEntry | null>(null);
  const [editEntryDate, setEditEntryDate] = useState('');
  const [editEntryMinutes, setEditEntryMinutes] = useState(60);
  const [editEntryWork, setEditEntryWork] = useState('');
  const [editEntryNotes, setEditEntryNotes] = useState('');
  const [editEntryReason, setEditEntryReason] = useState('');

  // Add extra research project modal/panel
  const [showAddProject, setShowAddProject] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjDomain, setNewProjDomain] = useState('Digital Forensics');
  const [newProjStart, setNewProjStart] = useState<string>(ACADEMIC_START_DATE);
  const [newProjSummary, setNewProjSummary] = useState('');

  const overview = useMemo(() => computeResearchOverview(research, todayKey), [research, todayKey]);

  const projectLedger = useMemo(
    () =>
      activeProject
        ? research.attendanceLedger.filter((e) => e.projectId === activeProject.id)
        : [],
    [research.attendanceLedger, activeProject]
  );

  const projectHours = useMemo(() => {
    const mins = projectLedger.reduce((a, b) => a + b.durationMinutes, 0);
    return Math.round((mins / 60) * 10) / 10;
  }, [projectLedger]);

  const checklistDone = activeProject ? activeProject.checklist.filter((c) => c.done).length : 0;
  const checklistTotal = activeProject ? activeProject.checklist.length : 0;
  const checklistPct = checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 0;

  // Weekly timeline data (last 6 weeks)
  const weeklyTimeline = useMemo(() => {
    const weeks: Array<{ label: string; minutes: number }> = [];
    for (let w = 5; w >= 0; w -= 1) {
      const endKey = addDaysToDateKey(todayKey, -w * 7);
      const startKey = addDaysToDateKey(endKey, -6);
      const mins = research.attendanceLedger
        .filter((e) => e.dateKey >= startKey && e.dateKey <= endKey)
        .reduce((a, b) => a + b.durationMinutes, 0);
      weeks.push({ label: formatShortDate(startKey), minutes: mins });
    }
    return weeks;
  }, [research.attendanceLedger, todayKey]);

  const formatHms = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleStartStopwatch = () => {
    if (!activeProject || !isScheduleAllowed) return;
    playTapFeedback();
    startResearchStopwatch(activeProject.id, swObjective.trim() || `${activeProject.title} Session`);
  };

  const handleStopAndSaveStopwatch = () => {
    if (!research.activeSession) return;
    const summaryNotes = [
      swWorkCompleted.trim() ? `Completed: ${swWorkCompleted.trim()}` : '',
      swOutcome.trim() ? `Outcome: ${swOutcome.trim()}` : '',
      swNextAction.trim() ? `Next: ${swNextAction.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    stopAndSaveResearchStopwatch(summaryNotes || undefined);
    notifyActionSuccess(
      'Research session saved',
      `${formatMinutesAsHoursMinutes(Math.max(1, Math.round(activeStopwatchSeconds / 60)))} logged`,
      { amount: XP_AWARDS.RESEARCH_SESSION, label: 'Research lab session' }
    );
    setSwWorkCompleted('');
    setSwOutcome('');
    setSwNextAction('');
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newCheckTitle.trim()) return;
    addResearchChecklistItem(activeProject.id, newCheckTitle.trim(), newCheckPhase.trim() || 'Custom');
    notifyActionSuccess('Experiment item added', newCheckTitle.trim());
    setNewCheckTitle('');
  };

  const handleSplitWalShmJournal = () => {
    if (!activeProject) return;
    const filtered = activeProject.checklist.filter((c) => c.id !== 'sq-4');
    const extras = [
      { id: 'sq-4-wal', phase: '4. Artifacts', title: 'WAL (-wal) examination & frame parsing', done: false },
      { id: 'sq-4-shm', phase: '4. Artifacts', title: 'SHM (-shm) shared-memory index examination', done: false },
      { id: 'sq-4-jrn', phase: '4. Artifacts', title: 'Rollback Journal (-journal) examination', done: false },
    ];
    const existingIds = new Set(filtered.map((c) => c.id));
    const merged = [...filtered, ...extras.filter((e) => !existingIds.has(e.id))];
    updateResearchProject(activeProject.id, { checklist: merged });
    notifyActionSuccess('Expanded WAL, SHM & Journal checks', 'Added individual artifact checklist items');
  };

  const handleSaveChecklistEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !editingCheckId || !editCheckTitle.trim()) return;
    updateResearchProject(activeProject.id, {
      checklist: activeProject.checklist.map((item) =>
        item.id === editingCheckId
          ? {
              ...item,
              title: editCheckTitle.trim(),
              phase: editCheckPhase.trim() || item.phase,
              notes: editCheckNotes.trim() || undefined,
            }
          : item
      ),
    });
    notifyActionSuccess('Checklist item updated', editCheckTitle.trim());
    setEditingCheckId(null);
  };

  const handleManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !manualWorkDone.trim()) return;
    if (manualDate < activeProject.startDate && !prelaunchOverrides[activeProject.id]) {
      notifyActionSuccess(
        'Pre-launch lock active',
        `Enable manual override to log sessions before ${activeProject.startDate}.`,
        undefined,
        'warn'
      );
      return;
    }
    addManualResearchAttendance({
      projectId: activeProject.id,
      dateKey: manualDate,
      durationMinutes: Math.max(5, Number(manualMinutes) || 30),
      workDone: manualWorkDone.trim(),
      notes: manualNotes.trim() || undefined,
    });
    notifyActionSuccess(
      'Manual research session logged',
      `${manualMinutes}m on ${formatShortDate(manualDate)}`,
      { amount: XP_AWARDS.RESEARCH_SESSION, label: 'Manual research attendance' }
    );
    setManualWorkDone('');
    setManualNotes('');
  };

  const handleSaveEntryCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry || !editEntryReason.trim()) return;
    editResearchAttendanceEntry(
      editingEntry.id,
      {
        dateKey: editEntryDate,
        durationMinutes: Math.max(1, Number(editEntryMinutes) || 1),
        workDone: editEntryWork.trim() || editingEntry.workDone,
        notes: editEntryNotes.trim() || undefined,
      },
      editEntryReason.trim()
    );
    notifyActionSuccess('Research ledger corrected', 'Edit recorded in audit history.');
    setEditingEntry(null);
    setEditEntryReason('');
  };

  const handleScheduleToCalendar = () => {
    if (!activeProject || !isScheduleAllowed) return;
    const schedDate = todayKey < activeProject.startDate ? activeProject.startDate : todayKey;
    addCalendarEvent({
      title: `${activeProject.title.split('—')[0].trim()} Lab Session`,
      date: schedDate,
      time: '17:15',
      durationMinutes: 75,
      category: 'Work',
      source: 'research',
      reminder: true,
      notes: metaDraft.nextSteps || activeProject.summary,
    });
    notifyActionSuccess('Research session scheduled', `Added to Calendar on ${formatShortDate(schedDate)}`);
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    const newId = addResearchProject({
      title: newProjTitle.trim(),
      domain: newProjDomain.trim() || 'Digital Forensics',
      startDate: newProjStart || todayKey,
      status: 'planned',
      summary: newProjSummary.trim() || 'Forensic / InfoSec investigation track.',
      checklist: [
        { id: `chk-${Date.now()}-1`, phase: '1. Setup', title: 'Literature survey & threat model', done: false },
        { id: `chk-${Date.now()}-2`, phase: '2. Lab', title: 'Dataset / testbed acquisition', done: false },
        { id: `chk-${Date.now()}-3`, phase: '3. Report', title: 'Validation & documentation', done: false },
      ],
    });
    setSelectedProjectId(newId);
    setShowAddProject(false);
    setNewProjTitle('');
    setNewProjSummary('');
    notifyActionSuccess('Research project created', newProjTitle.trim());
  };

  const handleExportCsv = () => {
    const csv = exportResearchCsv(research);
    triggerFileDownload(`research-ledger-${todayKey}.csv`, csv, 'text/csv;charset=utf-8;');
    notifyActionSuccess('Research CSV exported', `${research.attendanceLedger.length} ledger entry(ies)`);
  };

  if (!activeProject) return null;

  const hasCombinedArtifactItem = activeProject.checklist.some((c) => c.id === 'sq-4');
  const maxWeekMinutes = Math.max(60, ...weeklyTimeline.map((w) => w.minutes));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Project Switcher */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Microscope size={22} color="var(--acc)" />
              <h2 style={{ fontSize: 22 }}>Research Laboratory</h2>
              <span className="chip" style={{ fontSize: 12 }}>
                {research.projects.length} Project{research.projects.length === 1 ? '' : 's'}
              </span>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              Primary Track: <strong>SQLiteVerify — Android SQLite Forensic Verification</strong> (Starts Jan 19, 2027)
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn q sm"
              onClick={() => setShowAddProject((v) => !v)}
            >
              <Plus size={15} />
              New Forensic Project
            </button>
            <button type="button" className="btn q sm" onClick={handleExportCsv}>
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Project Tabs */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
          {research.projects.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn sm ${p.id === activeProject.id ? '' : 'q'}`}
              style={{ flexShrink: 0 }}
              onClick={() => {
                playTapFeedback();
                setSelectedProjectId(p.id);
              }}
            >
              <FlaskConical size={14} />
              {p.title.split('—')[0].trim()}
            </button>
          ))}
        </div>

        {/* Add Extra Forensic/InfoSec Project */}
        {showAddProject && (
          <form
            onSubmit={handleCreateProject}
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
            <strong className="sm">Add Extra Digital Forensics / InfoSec Research Project</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <input
                className="field"
                placeholder="Project title"
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                required
              />
              <input
                className="field"
                placeholder="Domain (e.g. Memory / Network / AppSec)"
                value={newProjDomain}
                onChange={(e) => setNewProjDomain(e.target.value)}
              />
              <input
                className="field"
                type="date"
                value={newProjStart}
                onChange={(e) => setNewProjStart(e.target.value)}
              />
            </div>
            <textarea
              className="field"
              placeholder="Objective & summary"
              value={newProjSummary}
              onChange={(e) => setNewProjSummary(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn sm">
                Create Project
              </button>
              <button type="button" className="btn q sm" onClick={() => setShowAddProject(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Jan 19, 2027 Start Gate Banner */}
        {isBeforeStart && (
          <div
            style={{
              padding: 14,
              borderRadius: 'var(--r-in)',
              background: prelaunchOverrides[activeProject.id]
                ? 'color-mix(in srgb, var(--warn) 14%, var(--in))'
                : 'color-mix(in srgb, var(--acc) 12%, var(--in))',
              border: `1px solid ${prelaunchOverrides[activeProject.id] ? 'var(--warn)' : 'var(--acc)'}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {prelaunchOverrides[activeProject.id] ? (
                <Unlock size={18} color="var(--warn)" />
              ) : (
                <Lock size={18} color="var(--acc)" />
              )}
              <div>
                <strong className="sm">
                  {prelaunchOverrides[activeProject.id]
                    ? `Manual Pre-Launch Override Active (Starts ${formatDisplayDate(activeProject.startDate)})`
                    : `Scheduled Start: ${formatDisplayDate(activeProject.startDate)} (${diffDaysDateKey(todayKey, activeProject.startDate)} days remaining)`}
                </strong>
                <div className="xs mut">
                  SQLiteVerify sessions are not scheduled before Jan 19, 2027 unless you manually override.
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn q sm"
              onClick={() => toggleOverride(activeProject.id)}
            >
              {prelaunchOverrides[activeProject.id] ? 'Restore Lock' : 'Manual Override'}
            </button>
          </div>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid">
        <div className="card c3">
          <span className="xs mut">Total Research Hours</span>
          <strong style={{ fontSize: 24 }}>{overview.totalHours}h</strong>
          <span className="xs mut">Selected project: {projectHours}h</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Weekly Research Hours</span>
          <strong style={{ fontSize: 24 }}>{overview.weeklyHours}h</strong>
          <span className="xs mut">Rolling 7-day lab attendance</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Experiment Checklist</span>
          <strong style={{ fontSize: 24 }}>
            {checklistDone}/{checklistTotal} ({checklistPct}%)
          </strong>
          <span className="xs mut">{checklistTotal - checklistDone} pending step(s)</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Literature References</span>
          <strong style={{ fontSize: 24 }}>{metaDraft.literatureRefs.length}</strong>
          <span className="xs mut">Tracked papers &amp; specs</span>
        </div>
      </div>

      {/* Live Research Stopwatch + SVG Timeline */}
      <div className="grid">
        <div className="card c5">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="var(--acc)" />
              <h3 style={{ fontSize: 18 }}>Live Research Stopwatch</h3>
            </div>
            <button
              type="button"
              className="btn ghost sm"
              disabled={!isScheduleAllowed}
              onClick={handleScheduleToCalendar}
            >
              <CalendarPlus size={14} />
              Schedule
            </button>
          </div>

          <div
            style={{
              textAlign: 'center',
              padding: '16px 12px',
              borderRadius: 'var(--r-in)',
              background: 'var(--in)',
              border: '1px solid var(--line)',
            }}
          >
            <div style={{ fontSize: 36, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {formatHms(activeStopwatchSeconds)}
            </div>
            <div className="xs mut">
              {research.activeSession
                ? research.activeSession.running
                  ? `Running (${research.activeSession.workLabel}) — persisted across reloads`
                  : `Paused (${research.activeSession.workLabel})`
                : isScheduleAllowed
                  ? 'Ready to record research attendance'
                  : `Locked until ${formatShortDate(activeProject.startDate)} (toggle override to test)`}
            </div>
          </div>

          {!research.activeSession ? (
            <>
              <input
                className="field"
                placeholder="Session objective (e.g. WAL frame hex check)"
                value={swObjective}
                onChange={(e) => setSwObjective(e.target.value)}
              />
              <button
                type="button"
                className="btn"
                disabled={!isScheduleAllowed}
                onClick={handleStartStopwatch}
              >
                <Play size={16} />
                Start Research Session
              </button>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 8 }}>
                {research.activeSession.running ? (
                  <button
                    type="button"
                    className="btn q"
                    style={{ flex: 1 }}
                    onClick={() => pauseResearchStopwatch()}
                  >
                    <Pause size={16} />
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    style={{ flex: 1 }}
                    onClick={() => resumeResearchStopwatch()}
                  >
                    <Play size={16} />
                    Resume
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  style={{ flex: 1, background: 'var(--ok)', color: '#07121f' }}
                  onClick={handleStopAndSaveStopwatch}
                >
                  <Square size={15} />
                  End &amp; Save
                </button>
              </div>
              <input
                className="field"
                placeholder="Work completed"
                value={swWorkCompleted}
                onChange={(e) => setSwWorkCompleted(e.target.value)}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  className="field"
                  placeholder="Outcome"
                  value={swOutcome}
                  onChange={(e) => setSwOutcome(e.target.value)}
                />
                <input
                  className="field"
                  placeholder="Next action"
                  value={swNextAction}
                  onChange={(e) => setSwNextAction(e.target.value)}
                />
              </div>
            </>
          )}
        </div>

        {/* SVG Progress & Weekly Timeline Chart */}
        <div className="card c7">
          <h3 style={{ fontSize: 18 }}>Progress &amp; Weekly Research Timeline</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }} className="xs">
              <span>Experiment Completion ({checklistDone}/{checklistTotal})</span>
              <strong>{checklistPct}%</strong>
            </div>
            <div style={{ height: 10, borderRadius: 999, background: 'var(--in)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${checklistPct}%`,
                  height: '100%',
                  background: 'var(--ok)',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>

          <svg
            viewBox="0 0 600 190"
            role="img"
            aria-label="Weekly research hours timeline chart"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            <line x1={36} y1={150} x2={576} y2={150} stroke="var(--line)" strokeWidth={1.5} />
            {weeklyTimeline.map((wk, idx) => {
              const barW = 54;
              const gap = (576 - 36 - 6 * barW) / 7;
              const x = 36 + gap * (idx + 1) + barW * idx;
              const h = wk.minutes > 0 ? Math.max(6, (wk.minutes / maxWeekMinutes) * 118) : 3;
              const y = 150 - h;
              return (
                <g key={wk.label}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={6}
                    fill={wk.minutes > 0 ? 'var(--acc)' : 'var(--in)'}
                  />
                  <text x={x + barW / 2} y={170} textAnchor="middle" fill="var(--mut)" fontSize="11">
                    {wk.label}
                  </text>
                  <text
                    x={x + barW / 2}
                    y={Math.max(14, y - 6)}
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {Math.round((wk.minutes / 60) * 10) / 10}h
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Project Overview & Literature Dossier */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ fontSize: 18 }}>Project Overview &amp; Dossier</h3>
          <button
            type="button"
            className="btn sm"
            onClick={() => saveRichMeta(metaDraft)}
          >
            Save Overview Dossier
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Project Title</span>
            <input
              className="field"
              value={activeProject.title}
              onChange={(e) => updateResearchProject(activeProject.id, { title: e.target.value })}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Status</span>
            <select
              className="field"
              value={activeProject.status}
              onChange={(e) =>
                updateResearchProject(activeProject.id, {
                  status: e.target.value as ResearchProject['status'],
                })
              }
            >
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="analysis">Analysis</option>
              <option value="writing">Writing</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Current Phase</span>
            <input
              className="field"
              value={metaDraft.currentPhase}
              onChange={(e) => setMetaDraft({ ...metaDraft, currentPhase: e.target.value })}
            />
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Research Objective</span>
            <textarea
              className="field"
              value={metaDraft.objective}
              onChange={(e) => setMetaDraft({ ...metaDraft, objective: e.target.value })}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Research Questions</span>
            <textarea
              className="field"
              value={metaDraft.researchQuestions}
              onChange={(e) => setMetaDraft({ ...metaDraft, researchQuestions: e.target.value })}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Methodology</span>
            <textarea
              className="field"
              value={metaDraft.methodology}
              onChange={(e) => setMetaDraft({ ...metaDraft, methodology: e.target.value })}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Milestones</span>
            <textarea
              className="field"
              value={metaDraft.milestones}
              onChange={(e) => setMetaDraft({ ...metaDraft, milestones: e.target.value })}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Findings</span>
            <textarea
              className="field"
              value={metaDraft.findings}
              onChange={(e) => setMetaDraft({ ...metaDraft, findings: e.target.value })}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="xs mut">Limitations &amp; Next Steps</span>
            <textarea
              className="field"
              value={`${metaDraft.limitations}\n---\n${metaDraft.nextSteps}`}
              onChange={(e) => {
                const [lim, nxt = ''] = e.target.value.split('\n---\n');
                setMetaDraft({ ...metaDraft, limitations: lim, nextSteps: nxt });
              }}
            />
          </label>
        </div>

        {/* Literature References */}
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookMarked size={16} color="var(--gold)" />
            <strong className="sm">Literature References ({metaDraft.literatureRefs.length})</strong>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="field"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="Add paper / RFC / NIST spec citation"
              value={newLitRef}
              onChange={(e) => setNewLitRef(e.target.value)}
            />
            <button
              type="button"
              className="btn q sm"
              onClick={() => {
                if (!newLitRef.trim()) return;
                const updated = {
                  ...metaDraft,
                  literatureRefs: [...metaDraft.literatureRefs, newLitRef.trim()],
                };
                setMetaDraft(updated);
                saveRichMeta(updated, true);
                setNewLitRef('');
                notifyActionSuccess('Reference added');
              }}
            >
              <Plus size={14} />
              Add Ref
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {metaDraft.literatureRefs.map((ref, idx) => (
              <div
                key={`${ref}-${idx}`}
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--r-in)',
                  background: 'var(--in)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span className="xs">{ref}</span>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    const updated = {
                      ...metaDraft,
                      literatureRefs: metaDraft.literatureRefs.filter((_, i) => i !== idx),
                    };
                    setMetaDraft(updated);
                    saveRichMeta(updated, true);
                  }}
                  aria-label="Remove reference"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Editable Experiment Checklist */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckSquare size={18} color="var(--ok)" />
            <h3 style={{ fontSize: 18 }}>
              Experiment Checklist ({checklistDone}/{checklistTotal})
            </h3>
          </div>
          {hasCombinedArtifactItem && (
            <button type="button" className="btn q sm" onClick={handleSplitWalShmJournal}>
              Split WAL / SHM / Journal Items
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {activeProject.checklist.map((item) => {
            const isEditing = editingCheckId === item.id;
            return (
              <div
                key={item.id}
                style={{
                  padding: 12,
                  borderRadius: 'var(--r-in)',
                  background: 'var(--in)',
                  border: '1px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                {isEditing ? (
                  <form onSubmit={handleSaveChecklistEdit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                      <input
                        className="field"
                        value={editCheckPhase}
                        onChange={(e) => setEditCheckPhase(e.target.value)}
                        placeholder="Phase"
                      />
                      <input
                        className="field"
                        value={editCheckTitle}
                        onChange={(e) => setEditCheckTitle(e.target.value)}
                        placeholder="Experiment step"
                        required
                      />
                    </div>
                    <input
                      className="field"
                      value={editCheckNotes}
                      onChange={(e) => setEditCheckNotes(e.target.value)}
                      placeholder="Verification notes / hashes / SQLite observations"
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="submit" className="btn sm">
                        Save
                      </button>
                      <button type="button" className="btn q sm" onClick={() => setEditingCheckId(null)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', flex: 1 }}>
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => {
                          toggleResearchChecklistItem(activeProject.id, item.id);
                          if (!item.done) {
                            notifyActionSuccess(
                              'Experiment step completed',
                              item.title,
                              { amount: XP_AWARDS.RESEARCH_CHECKLIST, label: 'Research checklist' }
                            );
                          }
                        }}
                        style={{ marginTop: 4, width: 18, height: 18 }}
                      />
                      <div>
                        <div
                          style={{
                            fontWeight: 600,
                            textDecoration: item.done ? 'line-through' : 'none',
                            opacity: item.done ? 0.72 : 1,
                          }}
                        >
                          <span className="xs mut" style={{ marginRight: 8 }}>
                            [{item.phase}]
                          </span>
                          {item.title}
                        </div>
                        {item.notes && <div className="xs mut">{item.notes}</div>}
                        {item.completedAt && (
                          <div className="xs" style={{ color: 'var(--ok)' }}>
                            Completed {formatShortDate(item.completedAt)}
                          </div>
                        )}
                      </div>
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => {
                          setEditingCheckId(item.id);
                          setEditCheckTitle(item.title);
                          setEditCheckPhase(item.phase);
                          setEditCheckNotes(item.notes ?? '');
                        }}
                        aria-label={`Edit ${item.title}`}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => removeResearchChecklistItem(activeProject.id, item.id)}
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddChecklist} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="field"
            style={{ width: 150 }}
            placeholder="Phase (e.g. 4. WAL)"
            value={newCheckPhase}
            onChange={(e) => setNewCheckPhase(e.target.value)}
          />
          <input
            className="field"
            style={{ flex: 1, minWidth: 200 }}
            placeholder="New experiment checklist item"
            value={newCheckTitle}
            onChange={(e) => setNewCheckTitle(e.target.value)}
            required
          />
          <button type="submit" className="btn sm">
            <Plus size={15} />
            Add Step
          </button>
        </form>
      </div>

      {/* Attendance Ledger + Manual Entry & Correction Audit History */}
      <div className="grid">
        <form className="card c5" onSubmit={handleManualEntry}>
          <h3 style={{ fontSize: 18 }}>Manual Research Attendance Entry</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Date</span>
              <input
                className="field"
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                required
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Duration (min)</span>
              <input
                className="field"
                type="number"
                min={5}
                max={720}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(Number(e.target.value))}
                required
              />
            </label>
          </div>
          <input
            className="field"
            placeholder="Work completed (e.g. Extracted msgstore.db + WAL)"
            value={manualWorkDone}
            onChange={(e) => setManualWorkDone(e.target.value)}
            required
          />
          <textarea
            className="field"
            placeholder="Outcome & next steps"
            value={manualNotes}
            onChange={(e) => setManualNotes(e.target.value)}
          />
          <button type="submit" className="btn" disabled={!isScheduleAllowed}>
            <Plus size={16} />
            Log Manual Attendance
          </button>
        </form>

        <div className="card c7">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={18} color="var(--acc)" />
            <h3 style={{ fontSize: 18 }}>
              Research Attendance Ledger ({projectLedger.length}) &amp; Edit History
            </h3>
          </div>

          {editingEntry && (
            <form
              onSubmit={handleSaveEntryCorrection}
              style={{
                padding: 12,
                borderRadius: 'var(--r-in)',
                background: 'var(--in)',
                border: '1px solid var(--acc)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <strong className="sm">Correct Attendance Entry (Recorded in Audit History)</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  className="field"
                  type="date"
                  value={editEntryDate}
                  onChange={(e) => setEditEntryDate(e.target.value)}
                  required
                />
                <input
                  className="field"
                  type="number"
                  min={1}
                  value={editEntryMinutes}
                  onChange={(e) => setEditEntryMinutes(Number(e.target.value))}
                  required
                />
              </div>
              <input
                className="field"
                value={editEntryWork}
                onChange={(e) => setEditEntryWork(e.target.value)}
                placeholder="Work done"
                required
              />
              <input
                className="field"
                value={editEntryNotes}
                onChange={(e) => setEditEntryNotes(e.target.value)}
                placeholder="Notes"
              />
              <input
                className="field"
                value={editEntryReason}
                onChange={(e) => setEditEntryReason(e.target.value)}
                placeholder="Correction reason (required)"
                required
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn sm">
                  Save Correction
                </button>
                <button type="button" className="btn q sm" onClick={() => setEditingEntry(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          {projectLedger.length === 0 ? (
            <p className="mut sm">No research sessions logged for this project yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
              {projectLedger.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    padding: 10,
                    borderRadius: 'var(--r-in)',
                    background: 'var(--in)',
                    border: '1px solid var(--line)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {formatShortDate(entry.dateKey)} · {entry.durationMinutes}m{' '}
                      <span className="xs mut">({entry.mode})</span>
                    </div>
                    <div className="sm">{entry.workDone}</div>
                    {entry.notes && <div className="xs mut">{entry.notes}</div>}
                  </div>
                  <button
                    type="button"
                    className="btn q sm"
                    onClick={() => {
                      setEditingEntry(entry);
                      setEditEntryDate(entry.dateKey);
                      setEditEntryMinutes(entry.durationMinutes);
                      setEditEntryWork(entry.workDone);
                      setEditEntryNotes(entry.notes ?? '');
                      setEditEntryReason('');
                    }}
                  >
                    Correct
                  </button>
                </div>
              ))}
            </div>
          )}

          {research.manualEditHistory.length > 0 && (
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              <strong className="xs mut">Recorded Manual Edit History ({research.manualEditHistory.length})</strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 140, overflowY: 'auto', marginTop: 6 }}>
                {research.manualEditHistory.map((aud) => (
                  <div key={aud.id} className="xs mut">
                    <strong>{aud.action}</strong>:{' '}
                    {aud.previousValue ? `${aud.previousValue} → ` : ''}
                    {aud.newValue} · <em>{aud.reason}</em>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

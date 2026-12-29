import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  FileText,
  GraduationCap,
  History,
  Plus,
  ShieldCheck,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import { exportAcademicCsv, triggerFileDownload } from '../../storage/backup';
import type {
  AcademicAssignment,
  AcademicExam,
  AcademicSubject,
  AttendanceRecord,
  AttendanceStatus,
  TimetableSlot,
} from '../../types/island';
import {
  addDaysToDateKey,
  formatDisplayDate,
  formatShortDate,
  formatTime12h,
  getDayOfWeek,
} from '../../utils/date';
import { XP_AWARDS } from '../../utils/xp';
import {
  computeAttendanceSummary,
  getAcademicReadinessStatus,
  notifyActionSuccess,
  playTapFeedback,
} from '../workbench/workbenchUtils';

type AcademicSubTab =
  | 'overview'
  | 'attendance'
  | 'timetable'
  | 'assignments'
  | 'exams'
  | 'study-notes';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SUBJECT_COLORS = ['#8ec5ff', '#4fc1b2', '#b9a2ff', '#ffd15c', '#ff8a5c', '#f8a5c2'];

export const AcademicCentre: React.FC = () => {
  const academic = useIslandStore((s) => s.academic);
  const todayKey = useIslandStore((s) => s.today.dateKey);
  const calendar = useIslandStore((s) => s.calendar);
  const notes = useIslandStore((s) => s.notes);

  const setAttendanceThreshold = useIslandStore((s) => s.setAttendanceThreshold);
  const addAcademicSubject = useIslandStore((s) => s.addAcademicSubject);
  const updateAcademicSubject = useIslandStore((s) => s.updateAcademicSubject);
  const deleteAcademicSubject = useIslandStore((s) => s.deleteAcademicSubject);
  const addTimetableSlot = useIslandStore((s) => s.addTimetableSlot);
  const deleteTimetableSlot = useIslandStore((s) => s.deleteTimetableSlot);
  const markAttendance = useIslandStore((s) => s.markAttendance);
  const addAcademicAssignment = useIslandStore((s) => s.addAcademicAssignment);
  const updateAcademicAssignment = useIslandStore((s) => s.updateAcademicAssignment);
  const deleteAcademicAssignment = useIslandStore((s) => s.deleteAcademicAssignment);
  const addAcademicExam = useIslandStore((s) => s.addAcademicExam);
  const updateAcademicExam = useIslandStore((s) => s.updateAcademicExam);
  const deleteAcademicExam = useIslandStore((s) => s.deleteAcademicExam);
  const addCalendarEvent = useIslandStore((s) => s.addCalendarEvent);
  const addPlannerNote = useIslandStore((s) => s.addPlannerNote);
  const deletePlannerNote = useIslandStore((s) => s.deletePlannerNote);

  const [subTab, setSubTab] = useState<AcademicSubTab>('overview');
  const { isPreCollege, daysUntilStart } = useMemo(
    () => getAcademicReadinessStatus(academic, todayKey),
    [academic, todayKey]
  );

  const attendanceSummary = useMemo(
    () =>
      computeAttendanceSummary(
        academic.subjects,
        academic.attendanceRecords,
        academic.attendanceThresholdPercent
      ),
    [academic.subjects, academic.attendanceRecords, academic.attendanceThresholdPercent]
  );

  // Subject form state
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subCredits, setSubCredits] = useState(4);
  const [subFaculty, setSubFaculty] = useState('');
  const [subType, setSubType] = useState<AcademicSubject['type']>('theory');
  const [subColor, setSubColor] = useState(SUBJECT_COLORS[0]);

  // Timetable form state
  const [slotSubjectId, setSlotSubjectId] = useState(academic.subjects[0]?.id ?? '');
  const [slotDay, setSlotDay] = useState<TimetableSlot['dayOfWeek']>(1);
  const [slotStart, setSlotStart] = useState('10:00');
  const [slotEnd, setSlotEnd] = useState('11:00');
  const [slotRoom, setSlotRoom] = useState('');

  // Attendance form & audit state
  const defaultAttDate = isPreCollege ? academic.startDate : todayKey;
  const [attDate, setAttDate] = useState(defaultAttDate);
  const [attSubjectId, setAttSubjectId] = useState(academic.subjects[0]?.id ?? '');
  const [attSlotId, setAttSlotId] = useState<string>('');
  const [attNote, setAttNote] = useState('');
  const [attReason, setAttReason] = useState('');
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('present');
  const [editReason, setEditReason] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  // Assignment form state
  const [asgSubjectId, setAsgSubjectId] = useState(academic.subjects[0]?.id ?? '');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDueDate, setAsgDueDate] = useState(academic.startDate);
  const [asgMaxMarks, setAsgMaxMarks] = useState(25);
  const [asgNotes, setAsgNotes] = useState('');

  // Exam form state
  const [exSubjectId, setExSubjectId] = useState(academic.subjects[0]?.id ?? '');
  const [exTitle, setExTitle] = useState('');
  const [exDate, setExDate] = useState('2027-03-15');
  const [exTime, setExTime] = useState('10:00');
  const [exRoom, setExRoom] = useState('');
  const [exSyllabus, setExSyllabus] = useState('');

  // Study session & linked note state
  const [studySubjectId, setStudySubjectId] = useState(academic.subjects[0]?.id ?? '');
  const [studyTopic, setStudyTopic] = useState('');
  const [studyMinutes, setStudyMinutes] = useState(45);
  const [noteSubjectId, setNoteSubjectId] = useState(academic.subjects[0]?.id ?? '');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const subjectById = useMemo(
    () => new Map(academic.subjects.map((s) => [s.id, s])),
    [academic.subjects]
  );

  const academicEvents = useMemo(
    () =>
      calendar
        .filter((e) => e.source === 'academic')
        .sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? ''))),
    [calendar]
  );

  const collegeNotes = useMemo(
    () => notes.filter((n) => n.linkedTo === 'College'),
    [notes]
  );

  const allAuditEntries = useMemo(() => {
    const flat: Array<{ record: AttendanceRecord; audit: AttendanceRecord['auditTrail'][number] }> = [];
    for (const rec of academic.attendanceRecords) {
      for (const audit of rec.auditTrail) {
        flat.push({ record: rec, audit });
      }
    }
    return flat.sort((a, b) => b.audit.timestamp.localeCompare(a.audit.timestamp));
  }, [academic.attendanceRecords]);

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subCode.trim() || !subName.trim()) return;
    if (editingSubjectId) {
      updateAcademicSubject(editingSubjectId, {
        code: subCode.trim().toUpperCase(),
        name: subName.trim(),
        credits: Number(subCredits) || 4,
        faculty: subFaculty.trim() || undefined,
        type: subType,
        color: subColor,
      });
      notifyActionSuccess('Subject updated', `${subCode.trim().toUpperCase()} — ${subName.trim()}`);
      setEditingSubjectId(null);
    } else {
      addAcademicSubject({
        code: subCode.trim().toUpperCase(),
        name: subName.trim(),
        credits: Number(subCredits) || 4,
        faculty: subFaculty.trim() || undefined,
        type: subType,
        color: subColor,
      });
      notifyActionSuccess('Subject added', `${subCode.trim().toUpperCase()} — ${subName.trim()}`);
    }
    setSubCode('');
    setSubName('');
    setSubFaculty('');
  };

  const handleStartEditSubject = (sub: AcademicSubject) => {
    playTapFeedback();
    setEditingSubjectId(sub.id);
    setSubCode(sub.code);
    setSubName(sub.name);
    setSubCredits(sub.credits);
    setSubFaculty(sub.faculty ?? '');
    setSubType(sub.type);
    setSubColor(sub.color);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSubjectId = slotSubjectId || academic.subjects[0]?.id;
    if (!targetSubjectId) return;
    addTimetableSlot({
      subjectId: targetSubjectId,
      dayOfWeek: slotDay,
      startTime: slotStart,
      endTime: slotEnd,
      room: slotRoom.trim() || undefined,
    });
    notifyActionSuccess('Timetable slot added', `${DAY_NAMES[slotDay]} ${slotStart}–${slotEnd}`);
    setSlotRoom('');
  };

  const handleSyncTimetableToCalendar = () => {
    if (academic.timetable.length === 0) {
      notifyActionSuccess('No timetable slots yet', 'Add weekly slots before syncing.', undefined, 'warn');
      return;
    }
    // Never generate college sessions before academic.startDate (2027-01-19)
    const baseDate = todayKey < academic.startDate ? academic.startDate : todayKey;
    let added = 0;

    for (let offset = 0; offset < 7; offset += 1) {
      const dateKey = addDaysToDateKey(baseDate, offset);
      if (dateKey < academic.startDate) continue;
      const dow = getDayOfWeek(dateKey);
      const daySlots = academic.timetable.filter((t) => t.dayOfWeek === dow);

      for (const slot of daySlots) {
        const sub = subjectById.get(slot.subjectId);
        if (!sub) continue;
        const title = `${sub.code}: ${sub.name}`;
        const exists = calendar.some(
          (ev) =>
            ev.source === 'academic' &&
            ev.date === dateKey &&
            ev.time === slot.startTime &&
            ev.title === title
        );
        if (!exists) {
          addCalendarEvent({
            title,
            date: dateKey,
            time: slot.startTime,
            endTime: slot.endTime,
            category: 'School',
            source: 'academic',
            reminder: true,
            notes: slot.room ? `Room: ${slot.room}` : undefined,
          });
          added += 1;
        }
      }
    }

    notifyActionSuccess(
      added > 0 ? `Synced ${added} class session${added === 1 ? '' : 's'}` : 'Calendar already up to date',
      `Scheduled from ${formatShortDate(baseDate)} onward (respecting Jan 19, 2027 start).`
    );
  };

  const handleMarkClassAttendance = (status: AttendanceStatus) => {
    const targetSubjectId = attSubjectId || academic.subjects[0]?.id;
    if (!targetSubjectId) return;
    if (attDate < academic.startDate) {
      notifyActionSuccess(
        'Pre-college lock',
        `Attendance begins on ${formatDisplayDate(academic.startDate)}.`,
        undefined,
        'warn'
      );
      return;
    }
    markAttendance({
      dateKey: attDate,
      subjectId: targetSubjectId,
      slotId: attSlotId || undefined,
      status,
      notes: attNote.trim() || undefined,
      reason: attReason.trim() || `Marked ${status} from Academic Centre`,
    });
    const sub = subjectById.get(targetSubjectId);
    notifyActionSuccess(
      `Attendance: ${status.toUpperCase()}`,
      `${sub?.code ?? 'Class'} on ${formatShortDate(attDate)}`,
      status === 'present' || status === 'late'
        ? { amount: XP_AWARDS.ACADEMIC_ATTENDANCE, label: 'Class attendance' }
        : undefined
    );
    setAttNote('');
    setAttReason('');
  };

  const handleSaveEditedRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    markAttendance({
      dateKey: editingRecord.dateKey,
      subjectId: editingRecord.subjectId,
      slotId: editingRecord.slotId,
      status: editStatus,
      notes: editNotes.trim() || undefined,
      reason: editReason.trim() || 'Manual attendance correction',
    });
    notifyActionSuccess('Attendance updated', 'Audit trail entry recorded.');
    setEditingRecord(null);
    setEditReason('');
  };

  const handleAddAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSub = asgSubjectId || academic.subjects[0]?.id;
    if (!targetSub || !asgTitle.trim()) return;
    addAcademicAssignment({
      subjectId: targetSub,
      title: asgTitle.trim(),
      dueDate: asgDueDate,
      status: 'todo',
      maxMarks: Number(asgMaxMarks) || undefined,
      notes: asgNotes.trim() || undefined,
    });
    notifyActionSuccess('Assignment added', asgTitle.trim());
    setAsgTitle('');
    setAsgNotes('');
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSub = exSubjectId || academic.subjects[0]?.id;
    if (!targetSub || !exTitle.trim()) return;
    addAcademicExam({
      subjectId: targetSub,
      title: exTitle.trim(),
      date: exDate,
      time: exTime || undefined,
      room: exRoom.trim() || undefined,
      syllabus: exSyllabus.trim() || undefined,
    });
    notifyActionSuccess('Exam scheduled', `${exTitle.trim()} on ${formatShortDate(exDate)}`);
    setExTitle('');
    setExRoom('');
    setExSyllabus('');
  };

  const handleLogStudySession = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSub = studySubjectId || academic.subjects[0]?.id;
    const sub = subjectById.get(targetSub);
    if (!sub || !studyTopic.trim()) return;
    addCalendarEvent({
      title: `${sub.code} Study: ${studyTopic.trim()}`,
      date: todayKey,
      durationMinutes: Math.max(10, Number(studyMinutes) || 45),
      category: 'School',
      source: 'academic',
      reminder: false,
      completed: true,
      notes: `Subject: ${sub.name}`,
    });
    notifyActionSuccess('Academic study logged', `${sub.code} · ${studyMinutes}m`);
    setStudyTopic('');
  };

  const handleAddLinkedNote = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSub = noteSubjectId || academic.subjects[0]?.id;
    const sub = subjectById.get(targetSub);
    if (!noteTitle.trim() || !noteContent.trim()) return;
    addPlannerNote({
      title: noteTitle.trim(),
      content: noteContent.trim(),
      linkedTo: 'College',
      pinned: false,
      tags: sub ? [sub.code, sub.name] : ['MSc Digital Forensics'],
    });
    notifyActionSuccess('Subject note saved', sub ? `Linked to ${sub.code}` : 'Saved to College notes');
    setNoteTitle('');
    setNoteContent('');
  };

  const handleExportCsv = () => {
    const csv = exportAcademicCsv(academic);
    triggerFileDownload(`academic-attendance-${todayKey}.csv`, csv, 'text/csv;charset=utf-8;');
    notifyActionSuccess('Academic CSV exported', `${academic.attendanceRecords.length} attendance records`);
  };

  const slotsForSelectedDay = useMemo(() => {
    const dow = getDayOfWeek(attDate);
    return academic.timetable.filter(
      (s) => s.dayOfWeek === dow && (!attSubjectId || s.subjectId === attSubjectId)
    );
  }, [academic.timetable, attDate, attSubjectId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header Card */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <GraduationCap size={22} color="var(--acc)" />
              <h2 style={{ fontSize: 22 }}>{academic.program}</h2>
              <span className="chip" style={{ fontSize: 12 }}>
                {academic.semesterLabel}
              </span>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              Classes begin {formatDisplayDate(academic.startDate)} · Threshold:{' '}
              <strong>{academic.attendanceThresholdPercent}%</strong>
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
              <span className="mut">Min %</span>
              <input
                type="number"
                min={50}
                max={100}
                value={academic.attendanceThresholdPercent}
                onChange={(e) => setAttendanceThreshold(Number(e.target.value) || 75)}
                style={{
                  width: 54,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontWeight: 700,
                  textAlign: 'center',
                }}
                aria-label="Attendance threshold percentage"
              />
            </label>
            <button type="button" className="btn q sm" onClick={handleExportCsv}>
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Pre-College Readiness State */}
        {isPreCollege && (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 'var(--r-in)',
              background: 'color-mix(in srgb, var(--acc) 12%, var(--in))',
              border: '1px solid color-mix(in srgb, var(--acc) 35%, transparent)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} color="var(--acc)" />
                <strong>Pre-College Readiness Mode — Starts Jan 19, 2027</strong>
              </div>
              <span className="chip" style={{ borderColor: 'var(--acc)' }}>
                {daysUntilStart} day{daysUntilStart === 1 ? '' : 's'} until classes begin
              </span>
            </div>
            <p className="sm mut">
              College sessions and overdue class/assignment alerts are automatically paused until{' '}
              <strong>January 19, 2027</strong>. Use this window to verify your subjects, weekly
              timetable slots, exam milestones, and forensic syllabus notes.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <span className="chip" style={{ fontSize: 12 }}>
                <CheckCircle2 size={14} color="var(--ok)" /> {academic.subjects.length} subjects configured
              </span>
              <span className="chip" style={{ fontSize: 12 }}>
                <CalendarIcon size={14} color="var(--acc)" /> {academic.timetable.length} timetable slots ready
              </span>
              <span className="chip" style={{ fontSize: 12 }}>
                <FileText size={14} color="var(--gold)" /> {academic.exams.length} exams scheduled
              </span>
            </div>
          </div>
        )}

        {/* Warning banner when below or approaching threshold */}
        {!isPreCollege && (attendanceSummary.belowThresholdCount > 0 || attendanceSummary.approachingCount > 0) && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--r-in)',
              background:
                attendanceSummary.belowThresholdCount > 0
                  ? 'color-mix(in srgb, var(--err) 14%, var(--in))'
                  : 'color-mix(in srgb, var(--warn) 14%, var(--in))',
              border: `1px solid ${attendanceSummary.belowThresholdCount > 0 ? 'var(--err)' : 'var(--warn)'}`,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <AlertTriangle
              size={18}
              color={attendanceSummary.belowThresholdCount > 0 ? 'var(--err)' : 'var(--warn)'}
            />
            <span className="sm">
              {attendanceSummary.belowThresholdCount > 0
                ? `${attendanceSummary.belowThresholdCount} subject(s) are below your ${academic.attendanceThresholdPercent}% attendance threshold.`
                : `${attendanceSummary.approachingCount} subject(s) are within 5% of your ${academic.attendanceThresholdPercent}% attendance threshold.`}
            </span>
          </div>
        )}

        {/* Sub-navigation */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
          {(
            [
              ['overview', 'Subjects & Overview'],
              ['attendance', 'Attendance & Audit'],
              ['timetable', 'Timetable & Calendar'],
              ['assignments', `Assignments (${academic.assignments.length})`],
              ['exams', `Exams (${academic.exams.length})`],
              ['study-notes', 'Study & Notes'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn sm ${subTab === id ? '' : 'q'}`}
              style={{ flexShrink: 0 }}
              onClick={() => {
                playTapFeedback();
                setSubTab(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid">
        <div className="card c3">
          <span className="xs mut">Overall Attendance</span>
          <strong style={{ fontSize: 26 }}>
            {attendanceSummary.overallPercent === null ? '—' : `${attendanceSummary.overallPercent}%`}
          </strong>
          <span className="xs mut">
            {attendanceSummary.totalAttended}/{attendanceSummary.totalCounted} classes counted
          </span>
        </div>
        <div className="card c3">
          <span className="xs mut">Active Subjects</span>
          <strong style={{ fontSize: 26 }}>{academic.subjects.length}</strong>
          <span className="xs mut">
            {academic.subjects.reduce((acc, s) => acc + s.credits, 0)} total credits
          </span>
        </div>
        <div className="card c3">
          <span className="xs mut">Assignments Pending</span>
          <strong style={{ fontSize: 26 }}>
            {academic.assignments.filter((a) => a.status === 'todo' || a.status === 'in_progress').length}
          </strong>
          <span className="xs mut">
            {isPreCollege ? 'No overdue flags before Jan 19' : 'Track submissions & grades'}
          </span>
        </div>
        <div className="card c3">
          <span className="xs mut">Audit Trail Entries</span>
          <strong style={{ fontSize: 26 }}>{allAuditEntries.length}</strong>
          <span className="xs mut">Every attendance edit logged</span>
        </div>
      </div>

      {/* TAB: OVERVIEW & SUBJECTS */}
      {subTab === 'overview' && (
        <div className="grid">
          <div className="card c7">
            <h3 style={{ fontSize: 18 }}>Subjects & Per-Subject Attendance</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {attendanceSummary.perSubject.map((stat) => {
                const { subject } = stat;
                const badgeBg =
                  stat.status === 'below'
                    ? 'var(--err)'
                    : stat.status === 'approaching'
                      ? 'var(--warn)'
                      : stat.status === 'safe'
                        ? 'var(--ok)'
                        : 'var(--mut)';
                const badgeLabel =
                  stat.status === 'below'
                    ? `Below ${academic.attendanceThresholdPercent}%`
                    : stat.status === 'approaching'
                      ? 'Approaching Limit'
                      : stat.status === 'safe'
                        ? 'On Track'
                        : isPreCollege
                          ? 'Starts Jan 19'
                          : 'No Classes Yet';

                return (
                  <div
                    key={subject.id}
                    style={{
                      padding: 14,
                      borderRadius: 'var(--r-in)',
                      background: 'var(--in)',
                      border: '1px solid var(--line)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 10,
                            height: 28,
                            borderRadius: 6,
                            background: subject.color,
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {subject.code} · {subject.name}
                          </div>
                          <div className="xs mut">
                            {subject.type.toUpperCase()} · {subject.credits} credits
                            {subject.faculty ? ` · ${subject.faculty}` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          className="xs"
                          style={{
                            padding: '4px 10px',
                            borderRadius: 'var(--r-pill)',
                            fontWeight: 700,
                            color: '#07121f',
                            background: badgeBg,
                          }}
                        >
                          {stat.percent !== null ? `${stat.percent}% · ` : ''}
                          {badgeLabel}
                        </span>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => handleStartEditSubject(subject)}
                          aria-label={`Edit ${subject.code}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => {
                            deleteAcademicSubject(subject.id);
                            notifyActionSuccess('Subject removed', subject.code, undefined, 'info');
                          }}
                          aria-label={`Delete ${subject.code}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {stat.countedTotal > 0 && (
                      <div className="xs mut">
                        Present: {stat.present} · Absent: {stat.absent} · Cancelled: {stat.cancelled}
                        {stat.classesNeededForThreshold > 0 && (
                          <span style={{ color: 'var(--err)', marginLeft: 8, fontWeight: 600 }}>
                            Attend next {stat.classesNeededForThreshold} consecutive class(es) to reach{' '}
                            {academic.attendanceThresholdPercent}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add / Edit Subject Form */}
          <form className="card c5" onSubmit={handleSaveSubject}>
            <h3 style={{ fontSize: 18 }}>
              {editingSubjectId ? 'Edit Subject' : 'Add Subject / Course'}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input
                className="field"
                placeholder="Code (e.g. DF-405)"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                required
              />
              <input
                className="field"
                type="number"
                min={1}
                max={12}
                placeholder="Credits"
                value={subCredits}
                onChange={(e) => setSubCredits(Number(e.target.value))}
              />
            </div>
            <input
              className="field"
              placeholder="Subject name"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <select
                className="field"
                value={subType}
                onChange={(e) => setSubType(e.target.value as AcademicSubject['type'])}
              >
                <option value="theory">Theory</option>
                <option value="practical">Practical / Lab</option>
                <option value="seminar">Seminar / Dissertation</option>
              </select>
              <input
                className="field"
                placeholder="Faculty (optional)"
                value={subFaculty}
                onChange={(e) => setSubFaculty(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="xs mut">Color:</span>
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSubColor(c)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    background: c,
                    border: subColor === c ? '3px solid var(--ink)' : '1px solid var(--line)',
                  }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn" style={{ flex: 1 }}>
                <Plus size={16} />
                {editingSubjectId ? 'Save Changes' : 'Add Subject'}
              </button>
              {editingSubjectId && (
                <button
                  type="button"
                  className="btn q"
                  onClick={() => {
                    setEditingSubjectId(null);
                    setSubCode('');
                    setSubName('');
                    setSubFaculty('');
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB: ATTENDANCE & AUDIT TRAIL */}
      {subTab === 'attendance' && (
        <div className="grid">
          <div className="card c6">
            <h3 style={{ fontSize: 18 }}>Log Class Attendance</h3>
            {isPreCollege && (
              <p className="xs" style={{ color: 'var(--warn)' }}>
                Pre-college mode active: attendance dates must be on or after{' '}
                {academic.startDate} (Jan 19, 2027).
              </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">Date</span>
                <input
                  className="field"
                  type="date"
                  min={academic.startDate}
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">Subject</span>
                <select
                  className="field"
                  value={attSubjectId}
                  onChange={(e) => {
                    setAttSubjectId(e.target.value);
                    setAttSlotId('');
                  }}
                >
                  {academic.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {slotsForSelectedDay.length > 0 && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">Timetable Slot (optional)</span>
                <select
                  className="field"
                  value={attSlotId}
                  onChange={(e) => setAttSlotId(e.target.value)}
                >
                  <option value="">General / Daily entry</option>
                  {slotsForSelectedDay.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                      {slot.room ? ` (${slot.room})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <input
              className="field"
              placeholder="Class notes / topic covered (optional)"
              value={attNote}
              onChange={(e) => setAttNote(e.target.value)}
            />
            <input
              className="field"
              placeholder="Audit reason (optional)"
              value={attReason}
              onChange={(e) => setAttReason(e.target.value)}
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                style={{ background: 'var(--ok)', color: '#07121f', flex: 1 }}
                disabled={attDate < academic.startDate}
                onClick={() => handleMarkClassAttendance('present')}
              >
                Present (+{XP_AWARDS.ACADEMIC_ATTENDANCE} XP)
              </button>
              <button
                type="button"
                className="btn q"
                style={{ borderColor: 'var(--err)', color: 'var(--err)', flex: 1 }}
                disabled={attDate < academic.startDate}
                onClick={() => handleMarkClassAttendance('absent')}
              >
                Absent
              </button>
              <button
                type="button"
                className="btn q"
                style={{ flex: 1 }}
                disabled={attDate < academic.startDate}
                onClick={() => handleMarkClassAttendance('cancelled')}
              >
                Cancelled
              </button>
            </div>
          </div>

          {/* Edit Record Modal/Panel */}
          <div className="card c6">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <History size={18} color="var(--acc)" />
              <h3 style={{ fontSize: 18 }}>Attendance Records & Audit Trail</h3>
            </div>

            {editingRecord && (
              <form
                onSubmit={handleSaveEditedRecord}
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
                <div className="sm" style={{ fontWeight: 700 }}>
                  Editing {subjectById.get(editingRecord.subjectId)?.code} · {editingRecord.dateKey}
                </div>
                <select
                  className="field"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as AttendanceStatus)}
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="late">Late</option>
                  <option value="excused">Excused</option>
                </select>
                <input
                  className="field"
                  placeholder="Reason for edit (logged in audit trail)"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  required
                />
                <input
                  className="field"
                  placeholder="Notes"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn sm">
                    Save Correction
                  </button>
                  <button
                    type="button"
                    className="btn q sm"
                    onClick={() => setEditingRecord(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {academic.attendanceRecords.length === 0 ? (
              <p className="mut sm">
                No attendance records yet. Records appear here with full audit history once logged.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {[...academic.attendanceRecords]
                  .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
                  .map((rec) => {
                    const sub = subjectById.get(rec.subjectId);
                    const isOpen = expandedAuditId === rec.id;
                    return (
                      <div
                        key={rec.id}
                        style={{
                          padding: 10,
                          borderRadius: 'var(--r-in)',
                          background: 'var(--in)',
                          border: '1px solid var(--line)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div>
                            <strong className="sm">
                              {sub?.code ?? rec.subjectId} · {formatShortDate(rec.dateKey)}
                            </strong>
                            <span
                              className="xs"
                              style={{
                                marginLeft: 8,
                                padding: '2px 8px',
                                borderRadius: 'var(--r-pill)',
                                background: 'var(--card)',
                                textTransform: 'uppercase',
                                fontWeight: 700,
                              }}
                            >
                              {rec.status}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn ghost sm"
                              onClick={() => setExpandedAuditId(isOpen ? null : rec.id)}
                            >
                              Audit ({rec.auditTrail.length})
                            </button>
                            <button
                              type="button"
                              className="btn q sm"
                              onClick={() => {
                                setEditingRecord(rec);
                                setEditStatus(rec.status);
                                setEditNotes(rec.notes ?? '');
                                setEditReason('');
                              }}
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                        {rec.notes && <div className="xs mut">{rec.notes}</div>}
                        {isOpen && (
                          <div
                            style={{
                              borderTop: '1px solid var(--line)',
                              paddingTop: 6,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
                            {rec.auditTrail.map((aud) => (
                              <div key={aud.id} className="xs mut">
                                <strong>{aud.action}</strong>:{' '}
                                {aud.previousValue ? `${aud.previousValue} → ` : ''}
                                {aud.newValue} · <em>{aud.reason}</em> (
                                {aud.timestamp.slice(0, 16).replace('T', ' ')})
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: TIMETABLE & CALENDAR SYNC */}
      {subTab === 'timetable' && (
        <div className="grid">
          <div className="card c7">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: 18 }}>Weekly Timetable Slots</h3>
              <button type="button" className="btn sm" onClick={handleSyncTimetableToCalendar}>
                <CalendarIcon size={15} />
                Sync Week to Calendar
              </button>
            </div>
            {academic.timetable.length === 0 ? (
              <p className="mut sm">No timetable slots configured yet. Add your weekly MSc schedule on the right.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[...academic.timetable]
                  .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
                  .map((slot) => {
                    const sub = subjectById.get(slot.subjectId);
                    return (
                      <div
                        key={slot.id}
                        style={{
                          padding: 12,
                          borderRadius: 'var(--r-in)',
                          background: 'var(--in)',
                          border: '1px solid var(--line)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {DAY_NAMES[slot.dayOfWeek]} · {formatTime12h(slot.startTime)} –{' '}
                            {formatTime12h(slot.endTime)}
                          </div>
                          <div className="xs mut">
                            {sub ? `${sub.code} — ${sub.name}` : slot.subjectId}
                            {slot.room ? ` · Room ${slot.room}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => {
                            deleteTimetableSlot(slot.id);
                            notifyActionSuccess('Slot removed', undefined, undefined, 'info');
                          }}
                          aria-label="Delete timetable slot"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}

            {academicEvents.length > 0 && (
              <div style={{ marginTop: 8, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <h4 style={{ fontSize: 15, marginBottom: 8 }}>Synced Calendar Sessions ({academicEvents.length})</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                  {academicEvents.slice(0, 12).map((ev) => (
                    <div key={ev.id} className="xs mut" style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        <strong>{formatShortDate(ev.date)}</strong> {ev.time ? formatTime12h(ev.time) : ''} · {ev.title}
                      </span>
                      <span>{ev.durationMinutes ? `${ev.durationMinutes}m` : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form className="card c5" onSubmit={handleAddSlot}>
            <h3 style={{ fontSize: 18 }}>Add Timetable Slot</h3>
            <select
              className="field"
              value={slotSubjectId}
              onChange={(e) => setSlotSubjectId(e.target.value)}
            >
              {academic.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <select
              className="field"
              value={slotDay}
              onChange={(e) => setSlotDay(Number(e.target.value) as TimetableSlot['dayOfWeek'])}
            >
              {DAY_NAMES.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">Start</span>
                <input
                  className="field"
                  type="time"
                  value={slotStart}
                  onChange={(e) => setSlotStart(e.target.value)}
                  required
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">End</span>
                <input
                  className="field"
                  type="time"
                  value={slotEnd}
                  onChange={(e) => setSlotEnd(e.target.value)}
                  required
                />
              </label>
            </div>
            <input
              className="field"
              placeholder="Lab / Room (optional)"
              value={slotRoom}
              onChange={(e) => setSlotRoom(e.target.value)}
            />
            <button type="submit" className="btn">
              <Plus size={16} />
              Add Timetable Slot
            </button>
          </form>
        </div>
      )}

      {/* TAB: ASSIGNMENTS */}
      {subTab === 'assignments' && (
        <div className="grid">
          <div className="card c7">
            <h3 style={{ fontSize: 18 }}>Assignments & Deadlines</h3>
            {academic.assignments.length === 0 ? (
              <p className="mut sm">No assignments added yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {academic.assignments.map((asg) => {
                  const sub = subjectById.get(asg.subjectId);
                  const isOverdue =
                    !isPreCollege &&
                    asg.dueDate < todayKey &&
                    (asg.status === 'todo' || asg.status === 'in_progress');
                  return (
                    <div
                      key={asg.id}
                      style={{
                        padding: 12,
                        borderRadius: 'var(--r-in)',
                        background: 'var(--in)',
                        border: `1px solid ${isOverdue ? 'var(--err)' : 'var(--line)'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700 }}>
                          {asg.title}
                          {isOverdue && (
                            <span className="xs" style={{ color: 'var(--err)', marginLeft: 8 }}>
                              Overdue
                            </span>
                          )}
                        </div>
                        <div className="xs mut">
                          {sub?.code ?? 'Course'} · Due {formatShortDate(asg.dueDate)}
                          {asg.maxMarks ? ` · Max ${asg.maxMarks} marks` : ''}
                        </div>
                        {asg.notes && <div className="xs mut">{asg.notes}</div>}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <select
                          className="field"
                          style={{ minHeight: 36, padding: '4px 10px', width: 'auto' }}
                          value={asg.status}
                          onChange={(e) =>
                            updateAcademicAssignment(asg.id, {
                              status: e.target.value as AcademicAssignment['status'],
                            })
                          }
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="submitted">Submitted</option>
                          <option value="graded">Graded</option>
                        </select>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => deleteAcademicAssignment(asg.id)}
                          aria-label="Delete assignment"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form className="card c5" onSubmit={handleAddAssignment}>
            <h3 style={{ fontSize: 18 }}>Add Assignment</h3>
            <select
              className="field"
              value={asgSubjectId}
              onChange={(e) => setAsgSubjectId(e.target.value)}
            >
              {academic.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <input
              className="field"
              placeholder="Assignment title"
              value={asgTitle}
              onChange={(e) => setAsgTitle(e.target.value)}
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input
                className="field"
                type="date"
                value={asgDueDate}
                onChange={(e) => setAsgDueDate(e.target.value)}
                required
              />
              <input
                className="field"
                type="number"
                min={1}
                placeholder="Max marks"
                value={asgMaxMarks}
                onChange={(e) => setAsgMaxMarks(Number(e.target.value))}
              />
            </div>
            <textarea
              className="field"
              placeholder="Submission notes / requirements"
              value={asgNotes}
              onChange={(e) => setAsgNotes(e.target.value)}
            />
            <button type="submit" className="btn">
              <ClipboardCheck size={16} />
              Save Assignment
            </button>
          </form>
        </div>
      )}

      {/* TAB: EXAMS */}
      {subTab === 'exams' && (
        <div className="grid">
          <div className="card c7">
            <h3 style={{ fontSize: 18 }}>Exam Schedule</h3>
            {academic.exams.length === 0 ? (
              <p className="mut sm">No exams scheduled yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[...academic.exams]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((ex: AcademicExam) => {
                    const sub = subjectById.get(ex.subjectId);
                    return (
                      <div
                        key={ex.id}
                        style={{
                          padding: 12,
                          borderRadius: 'var(--r-in)',
                          background: 'var(--in)',
                          border: '1px solid var(--line)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {ex.title} ({sub?.code ?? 'Course'})
                          </div>
                          <div className="xs mut">
                            {formatDisplayDate(ex.date)}
                            {ex.time ? ` · ${formatTime12h(ex.time)}` : ''}
                            {ex.room ? ` · ${ex.room}` : ''}
                          </div>
                          {ex.syllabus && <div className="xs mut">Syllabus: {ex.syllabus}</div>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            className="field"
                            style={{ width: 78, minHeight: 34, padding: '4px 8px' }}
                            type="number"
                            placeholder="Score"
                            value={ex.score ?? ''}
                            onChange={(e) =>
                              updateAcademicExam(ex.id, {
                                score: e.target.value === '' ? undefined : Number(e.target.value),
                              })
                            }
                            aria-label="Exam score"
                          />
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => deleteAcademicExam(ex.id)}
                            aria-label="Delete exam"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          <form className="card c5" onSubmit={handleAddExam}>
            <h3 style={{ fontSize: 18 }}>Schedule Exam</h3>
            <select
              className="field"
              value={exSubjectId}
              onChange={(e) => setExSubjectId(e.target.value)}
            >
              {academic.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <input
              className="field"
              placeholder="Exam title (e.g. Mid-Sem Practical)"
              value={exTitle}
              onChange={(e) => setExTitle(e.target.value)}
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input
                className="field"
                type="date"
                value={exDate}
                onChange={(e) => setExDate(e.target.value)}
                required
              />
              <input
                className="field"
                type="time"
                value={exTime}
                onChange={(e) => setExTime(e.target.value)}
              />
            </div>
            <input
              className="field"
              placeholder="Room / Lab"
              value={exRoom}
              onChange={(e) => setExRoom(e.target.value)}
            />
            <textarea
              className="field"
              placeholder="Syllabus topics"
              value={exSyllabus}
              onChange={(e) => setExSyllabus(e.target.value)}
            />
            <button type="submit" className="btn">
              <Plus size={16} />
              Add Exam
            </button>
          </form>
        </div>
      )}

      {/* TAB: STUDY SESSIONS & LINKED SUBJECT NOTES */}
      {subTab === 'study-notes' && (
        <div className="grid">
          <form className="card c5" onSubmit={handleLogStudySession}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="var(--acc)" />
              <h3 style={{ fontSize: 18 }}>Log Academic Study Session</h3>
            </div>
            <select
              className="field"
              value={studySubjectId}
              onChange={(e) => setStudySubjectId(e.target.value)}
            >
              {academic.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <input
              className="field"
              placeholder="Topic / Lab exercise studied"
              value={studyTopic}
              onChange={(e) => setStudyTopic(e.target.value)}
              required
            />
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Duration (minutes)</span>
              <input
                className="field"
                type="number"
                min={10}
                max={480}
                value={studyMinutes}
                onChange={(e) => setStudyMinutes(Number(e.target.value))}
              />
            </label>
            <button type="submit" className="btn">
              <BookOpen size={16} />
              Save Study Session
            </button>
          </form>

          <div className="card c7">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <StickyNote size={18} color="var(--gold)" />
              <h3 style={{ fontSize: 18 }}>Linked Subject Notes ({collegeNotes.length})</h3>
            </div>
            <form onSubmit={handleAddLinkedNote} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <select
                  className="field"
                  value={noteSubjectId}
                  onChange={(e) => setNoteSubjectId(e.target.value)}
                >
                  {academic.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
                <input
                  className="field"
                  placeholder="Note title"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  required
                />
              </div>
              <textarea
                className="field"
                placeholder="Key forensic concepts, case readings, command snippets..."
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                required
              />
              <button type="submit" className="btn sm" style={{ alignSelf: 'flex-start' }}>
                <Plus size={15} />
                Add Linked Note
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {collegeNotes.length === 0 ? (
                <p className="mut sm">No subject notes yet.</p>
              ) : (
                collegeNotes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--r-in)',
                      background: 'var(--in)',
                      border: '1px solid var(--line)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{n.title}</div>
                      <div className="xs mut" style={{ marginTop: 2 }}>
                        {n.tags.join(' · ')}
                      </div>
                      <p className="sm" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>
                        {n.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => deletePlannerNote(n.id)}
                      aria-label="Delete note"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

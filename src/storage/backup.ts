import {
  SCHEMA_VERSION,
  type AcademicState,
  type BankingState,
  type CalendarEvent,
  type CareerState,
  type IslandState,
  type ResearchState,
} from '../types/island';
import { getLevelForXp } from '../utils/xp';
import { saveBackupBeforeOverwrite } from './localStorage';
import { migrateIslandState } from './migrations';
import { checkAndRollover } from './rollover';

export interface BackupEnvelope {
  app: string;
  schemaVersion: number;
  exportedAt: string;
  state: IslandState;
}

export interface ImportPreviewSummary {
  profileName: string;
  schemaVersion: number;
  xp: number;
  level: number;
  habitsCount: number;
  calendarCount: number;
  goalsCount: number;
  academicSubjectsCount: number;
  bankingSessionsCount: number;
  researchProjectsCount: number;
  careerApplicationsCount: number;
  warnings: string[];
}

export type ImportPreviewResult =
  | { ok: true; preview: ImportPreviewSummary; migratedState: IslandState }
  | { ok: false; error: string };

export function exportStateToJson(state: IslandState): string {
  const envelope: BackupEnvelope = {
    app: "My Tiny Island — Shayan's 2027 Planner",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(envelope, null, 2);
}

export function previewBackupJson(rawJson: string, now: Date = new Date()): ImportPreviewResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please select a valid My Tiny Island backup.' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup payload must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  const candidate =
    typeof obj.state === 'object' && obj.state !== null && !Array.isArray(obj.state)
      ? (obj.state as Record<string, unknown>)
      : obj;

  if (!candidate.profile && !candidate.progression && !candidate.today && !candidate.habits) {
    return {
      ok: false,
      error: 'JSON file does not look like a My Tiny Island state export.',
    };
  }

  const sourceVersion =
    typeof candidate.schemaVersion === 'number'
      ? candidate.schemaVersion
      : typeof obj.schemaVersion === 'number'
        ? obj.schemaVersion
        : 1;

  const warnings: string[] = [];
  if (sourceVersion < SCHEMA_VERSION) {
    warnings.push(`Older schema v${sourceVersion} detected — will automatically migrate to v${SCHEMA_VERSION}.`);
  } else if (sourceVersion > SCHEMA_VERSION) {
    warnings.push(`Newer schema v${sourceVersion} detected — unsupported fields will be safely normalized.`);
  }

  const migrated = migrateIslandState(candidate, now);
  const rolled = checkAndRollover(migrated, now).state;

  const levelDef = getLevelForXp(rolled.progression.xp);

  return {
    ok: true,
    migratedState: rolled,
    preview: {
      profileName: rolled.profile.name,
      schemaVersion: sourceVersion,
      xp: rolled.progression.xp,
      level: levelDef.level,
      habitsCount: rolled.habits.length,
      calendarCount: rolled.calendar.length,
      goalsCount: rolled.goals.length,
      academicSubjectsCount: rolled.academic.subjects.length,
      bankingSessionsCount: rolled.banking.sessions.length,
      researchProjectsCount: rolled.research.projects.length,
      careerApplicationsCount: rolled.career.pipeline.length,
      warnings,
    },
  };
}

export function importBackupJson(
  rawJson: string,
  currentState: IslandState,
  now: Date = new Date()
): { ok: true; state: IslandState; preview: ImportPreviewSummary } | { ok: false; error: string } {
  const result = previewBackupJson(rawJson, now);
  if (!result.ok) return result;

  saveBackupBeforeOverwrite(currentState);
  return {
    ok: true,
    state: result.migratedState,
    preview: result.preview,
  };
}

function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<string | number | boolean | undefined | null>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function exportCalendarCsv(events: CalendarEvent[]): string {
  return toCsv(
    ['ID', 'Title', 'Date', 'Time', 'Duration (min)', 'Category', 'Source', 'Recurrence (RRule)', 'Reminder', 'Completed', 'Notes'],
    events.map((e) => [
      e.id,
      e.title,
      e.date,
      e.time ?? '',
      e.durationMinutes ?? '',
      e.category ?? '',
      e.source,
      e.rrule ?? '',
      e.reminder ? 'Yes' : 'No',
      e.completed ? 'Yes' : 'No',
      e.notes ?? '',
    ])
  );
}

export function exportBankingCsv(banking: BankingState): string {
  const subjectNameById = new Map(banking.subjects.map((s) => [s.id, s.name]));
  return toCsv(
    [
      'ID',
      'Date',
      'Subject',
      'Duration (min)',
      'Topics',
      'Chapters',
      'Questions Attempted',
      'Questions Correct',
      'PYQs Solved',
      'Mocks Completed',
      'Accuracy (%)',
      'Mistakes Count',
      'Revisions Count',
      'Mistake Notes',
      'Notes',
    ],
    banking.sessions.map((s) => [
      s.id,
      s.dateKey,
      subjectNameById.get(s.subjectId) ?? s.subjectId,
      s.durationMinutes,
      s.topics.join('; '),
      s.chapters.join('; '),
      s.questionsAttempted,
      s.questionsCorrect,
      s.pyqsSolved,
      s.mocksCompleted,
      s.accuracyPercent,
      s.mistakesCount,
      s.revisionsCount,
      s.mistakeNotes ?? '',
      s.notes ?? '',
    ])
  );
}

export function exportResearchCsv(research: ResearchState): string {
  const projectById = new Map(research.projects.map((p) => [p.id, p.title]));
  return toCsv(
    ['Entry ID', 'Project', 'Date', 'Start Time', 'End Time', 'Duration (min)', 'Mode', 'Work Done', 'Notes'],
    research.attendanceLedger.map((entry) => [
      entry.id,
      projectById.get(entry.projectId) ?? entry.projectId,
      entry.dateKey,
      entry.startTime ?? '',
      entry.endTime ?? '',
      entry.durationMinutes,
      entry.mode,
      entry.workDone,
      entry.notes ?? '',
    ])
  );
}

export function exportCareerCsv(career: CareerState): string {
  return toCsv(
    ['ID', 'Company', 'Role', 'Domain', 'Location', 'Work Mode', 'Stage', 'Applied Date', 'Next Follow-Up', 'Salary (INR)', 'URL', 'Notes'],
    career.pipeline.map((job) => [
      job.id,
      job.company,
      job.role,
      job.domain,
      job.location,
      job.remoteType,
      job.stage,
      job.appliedDate ?? '',
      job.nextFollowUp ?? '',
      job.salaryRangeInr ?? '',
      job.url ?? '',
      job.notes ?? '',
    ])
  );
}

export function exportAcademicCsv(academic: AcademicState): string {
  const subjectById = new Map(academic.subjects.map((s) => [s.id, `${s.code} - ${s.name}`]));
  return toCsv(
    ['Record ID', 'Date', 'Subject', 'Status', 'Notes', 'Audit Edits'],
    academic.attendanceRecords.map((rec) => [
      rec.id,
      rec.dateKey,
      subjectById.get(rec.subjectId) ?? rec.subjectId,
      rec.status,
      rec.notes ?? '',
      rec.auditTrail.length,
    ])
  );
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

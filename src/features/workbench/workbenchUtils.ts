import { audioEngine } from '../../services/audio';
import type {
  AcademicState,
  AcademicSubject,
  AttendanceRecord,
  BankingState,
  CareerState,
  ResearchState,
} from '../../types/island';
import { addDaysToDateKey, diffDaysDateKey } from '../../utils/date';

export type ToastKind = 'info' | 'success' | 'warn' | 'error';

export function emitToast(title: string, subtitle?: string, kind: ToastKind = 'success'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('island:toast', {
      detail: { title, subtitle, kind },
    })
  );
}

export function emitXp(amount: number, label: string): void {
  if (typeof window === 'undefined' || amount <= 0) return;
  window.dispatchEvent(
    new CustomEvent('island:xp', {
      detail: { amount, label },
    })
  );
}

export function notifyActionSuccess(
  title: string,
  subtitle?: string,
  xp?: { amount: number; label: string },
  kind: ToastKind = 'success'
): void {
  audioEngine.playComplete();
  emitToast(title, subtitle, kind);
  if (xp) {
    emitXp(xp.amount, xp.label);
  }
}

export function playTapFeedback(): void {
  audioEngine.playTap();
}

export interface SubjectAttendanceStat {
  subject: AcademicSubject;
  present: number;
  absent: number;
  late: number;
  excused: number;
  cancelled: number;
  countedTotal: number;
  percent: number | null;
  status: 'no-data' | 'safe' | 'approaching' | 'below';
  classesNeededForThreshold: number;
}

export interface OverallAttendanceSummary {
  overallPercent: number | null;
  totalCounted: number;
  totalAttended: number;
  belowThresholdCount: number;
  approachingCount: number;
  perSubject: SubjectAttendanceStat[];
}

export function computeAttendanceSummary(
  subjects: AcademicSubject[],
  records: AttendanceRecord[],
  thresholdPercent: number
): OverallAttendanceSummary {
  let totalCounted = 0;
  let totalAttended = 0;
  let belowThresholdCount = 0;
  let approachingCount = 0;

  const perSubject: SubjectAttendanceStat[] = subjects.map((subject) => {
    const subRecords = records.filter((r) => r.subjectId === subject.id);
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    let cancelled = 0;

    for (const r of subRecords) {
      if (r.status === 'present') present += 1;
      else if (r.status === 'absent') absent += 1;
      else if (r.status === 'late') late += 1;
      else if (r.status === 'excused') excused += 1;
      else if (r.status === 'cancelled') cancelled += 1;
    }

    const attended = present + late;
    const countedTotal = attended + absent;
    totalCounted += countedTotal;
    totalAttended += attended;

    const percent = countedTotal > 0 ? Math.round((attended / countedTotal) * 1000) / 10 : null;

    let status: SubjectAttendanceStat['status'] = 'no-data';
    if (percent !== null) {
      if (percent < thresholdPercent) {
        status = 'below';
        belowThresholdCount += 1;
      } else if (percent < thresholdPercent + 5) {
        status = 'approaching';
        approachingCount += 1;
      } else {
        status = 'safe';
      }
    }

    let classesNeededForThreshold = 0;
    if (percent !== null && percent < thresholdPercent && thresholdPercent < 100) {
      const t = thresholdPercent / 100;
      classesNeededForThreshold = Math.max(
        0,
        Math.ceil((t * countedTotal - attended) / (1 - t))
      );
    }

    return {
      subject,
      present,
      absent,
      late,
      excused,
      cancelled,
      countedTotal,
      percent,
      status,
      classesNeededForThreshold,
    };
  });

  const overallPercent =
    totalCounted > 0 ? Math.round((totalAttended / totalCounted) * 1000) / 10 : null;

  return {
    overallPercent,
    totalCounted,
    totalAttended,
    belowThresholdCount,
    approachingCount,
    perSubject,
  };
}

export function getAcademicReadinessStatus(academic: AcademicState, todayKey: string) {
  const isPreCollege = todayKey < academic.startDate;
  const daysUntilStart = Math.max(0, diffDaysDateKey(todayKey, academic.startDate));
  return { isPreCollege, daysUntilStart };
}

export interface BankingOverviewSummary {
  todayMinutes: number;
  todayTargetTotal: number;
  totalHours: number;
  overallAccuracy: number | null;
  weeklyActiveDays: number;
  todayBySubject: Record<string, number>;
}

export function computeBankingOverview(
  banking: BankingState,
  todayKey: string
): BankingOverviewSummary {
  const todayBySubject: Record<string, number> = {};
  for (const s of banking.subjects) {
    todayBySubject[s.id] = 0;
  }

  let todayMinutes = 0;
  let totalMinutes = 0;
  let totalAttempted = 0;
  let totalCorrect = 0;
  let accuracySum = 0;
  let accuracyCount = 0;

  const weekStart = addDaysToDateKey(todayKey, -6);
  const activeWeekDays = new Set<string>();

  for (const ses of banking.sessions) {
    totalMinutes += ses.durationMinutes;
    if (ses.dateKey === todayKey) {
      todayMinutes += ses.durationMinutes;
      todayBySubject[ses.subjectId] = (todayBySubject[ses.subjectId] ?? 0) + ses.durationMinutes;
    }
    if (ses.dateKey >= weekStart && ses.dateKey <= todayKey && ses.durationMinutes > 0) {
      activeWeekDays.add(ses.dateKey);
    }
    if (ses.questionsAttempted > 0) {
      totalAttempted += ses.questionsAttempted;
      totalCorrect += ses.questionsCorrect;
    }
    if (Number.isFinite(ses.accuracyPercent) && (ses.questionsAttempted > 0 || ses.accuracyPercent > 0)) {
      accuracySum += ses.accuracyPercent;
      accuracyCount += 1;
    }
  }

  const overallAccuracy =
    totalAttempted > 0
      ? Math.round((totalCorrect / totalAttempted) * 1000) / 10
      : accuracyCount > 0
        ? Math.round((accuracySum / accuracyCount) * 10) / 10
        : null;

  return {
    todayMinutes,
    todayTargetTotal: banking.subjects.length * banking.dailyTargetMinutes,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    overallAccuracy,
    weeklyActiveDays: activeWeekDays.size,
    todayBySubject,
  };
}

export function computeResearchOverview(research: ResearchState, todayKey: string) {
  const totalMinutes = research.attendanceLedger.reduce((acc, e) => acc + e.durationMinutes, 0);
  const weekStart = addDaysToDateKey(todayKey, -6);
  const weeklyMinutes = research.attendanceLedger
    .filter((e) => e.dateKey >= weekStart && e.dateKey <= todayKey)
    .reduce((acc, e) => acc + e.durationMinutes, 0);

  const primary = research.projects[0];
  const doneCount = primary ? primary.checklist.filter((c) => c.done).length : 0;
  const totalCount = primary ? primary.checklist.length : 0;
  const primaryProgress = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return {
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    weeklyHours: Math.round((weeklyMinutes / 60) * 10) / 10,
    primaryProgress,
    doneCount,
    totalCount,
    hasActiveStopwatch: Boolean(research.activeSession),
  };
}

export function computeCareerOverview(career: CareerState, todayKey: string) {
  const activeApps = career.pipeline.filter(
    (j) => j.stage !== 'Rejected' && j.stage !== 'Withdrawn'
  ).length;
  const dueFollowUps = career.pipeline.filter(
    (j) =>
      j.nextFollowUp &&
      j.nextFollowUp <= addDaysToDateKey(todayKey, 2) &&
      j.stage !== 'Rejected' &&
      j.stage !== 'Withdrawn' &&
      j.stage !== 'Offer'
  ).length;
  const usedSkills = career.skills.filter((s) => s.status === 'used').length;
  const plannedSkills = career.skills.filter((s) => s.status === 'planned').length;

  return {
    totalApps: career.pipeline.length,
    activeApps,
    dueFollowUps,
    usedSkills,
    plannedSkills,
  };
}

export function formatMinutesAsHoursMinutes(minutes: number): string {
  const mins = Math.max(0, Math.round(minutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

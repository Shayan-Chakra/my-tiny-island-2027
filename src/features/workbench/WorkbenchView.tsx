import React, { useEffect, useMemo, useState } from 'react';
import {
  BookHeart,
  Briefcase,
  GraduationCap,
  Landmark,
  Layers,
  Microscope,
  type LucideIcon,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import { isStageB } from '../../utils/date';
import { AcademicCentre } from '../academic/AcademicCentre';
import { BankingCentre } from '../banking/BankingCentre';
import { CareerCentre } from '../career/CareerCentre';
import { JournalAndNotes } from '../journal/JournalAndNotes';
import { RoutinePlanner } from '../journal/RoutinePlanner';
import { ResearchLab } from '../research/ResearchLab';
import {
  computeAttendanceSummary,
  computeBankingOverview,
  computeCareerOverview,
  computeResearchOverview,
  getAcademicReadinessStatus,
  playTapFeedback,
} from './workbenchUtils';

export type WorkbenchSection =
  | 'academic'
  | 'banking'
  | 'research'
  | 'career'
  | 'routine'
  | 'journal';

export interface WorkbenchViewProps {
  initialSection?: WorkbenchSection;
}

const TABS: Array<{
  id: WorkbenchSection;
  label: string;
  Icon: LucideIcon;
}> = [
  { id: 'academic', label: 'Academic', Icon: GraduationCap },
  { id: 'banking', label: 'Banking', Icon: Landmark },
  { id: 'research', label: 'Research', Icon: Microscope },
  { id: 'career', label: 'Career', Icon: Briefcase },
  { id: 'routine', label: 'Routine', Icon: Layers },
  { id: 'journal', label: 'Journal & Notes', Icon: BookHeart },
];

export const WorkbenchView: React.FC<WorkbenchViewProps> = ({
  initialSection = 'academic',
}) => {
  const [section, setSection] = useState<WorkbenchSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const todayKey = useIslandStore((s) => s.today.dateKey);
  const academic = useIslandStore((s) => s.academic);
  const banking = useIslandStore((s) => s.banking);
  const research = useIslandStore((s) => s.research);
  const career = useIslandStore((s) => s.career);
  const routine = useIslandStore((s) => s.routine);
  const journal = useIslandStore((s) => s.journal);
  const notes = useIslandStore((s) => s.notes);
  const getTodayRoutineConflicts = useIslandStore((s) => s.getTodayRoutineConflicts);

  const acadReady = useMemo(
    () => getAcademicReadinessStatus(academic, todayKey),
    [academic, todayKey]
  );
  const acadStats = useMemo(
    () =>
      computeAttendanceSummary(
        academic.subjects,
        academic.attendanceRecords,
        academic.attendanceThresholdPercent
      ),
    [academic.subjects, academic.attendanceRecords, academic.attendanceThresholdPercent]
  );
  const bankStats = useMemo(
    () => computeBankingOverview(banking, todayKey),
    [banking, todayKey]
  );
  const resStats = useMemo(
    () => computeResearchOverview(research, todayKey),
    [research, todayKey]
  );
  const carStats = useMemo(
    () => computeCareerOverview(career, todayKey),
    [career, todayKey]
  );
  const routineConflicts = getTodayRoutineConflicts(todayKey);
  const stageLabel = isStageB(todayKey, routine.stageAEndDate) ? 'Stage B' : 'Stage A';
  const visibleNotesCount = useMemo(
    () => notes.filter((n) => !n.tags.some((t) => t.startsWith('research-meta:'))).length,
    [notes]
  );

  const overviewItems: Array<{
    id: WorkbenchSection;
    title: string;
    metric: string;
    alert?: boolean;
  }> = [
    {
      id: 'academic',
      title: 'Academic',
      metric: acadReady.isPreCollege
        ? `Starts in ${acadReady.daysUntilStart}d`
        : acadStats.overallPercent !== null
          ? `${acadStats.overallPercent}% att.`
          : 'Active sem',
      alert: !acadReady.isPreCollege && acadStats.belowThresholdCount > 0,
    },
    {
      id: 'banking',
      title: 'Banking',
      metric: `${bankStats.todayMinutes}/${bankStats.todayTargetTotal}m today`,
    },
    {
      id: 'research',
      title: 'SQLiteVerify',
      metric: resStats.hasActiveStopwatch
        ? `Live · ${resStats.totalHours}h`
        : `${resStats.primaryProgress}% · ${resStats.totalHours}h`,
      alert: resStats.hasActiveStopwatch,
    },
    {
      id: 'career',
      title: 'Career',
      metric: `${carStats.activeApps} active · ${carStats.usedSkills} tools`,
      alert: carStats.dueFollowUps > 0,
    },
    {
      id: 'routine',
      title: 'Routine',
      metric:
        routineConflicts.length > 0
          ? `${stageLabel} · ${routineConflicts.length} conflict`
          : stageLabel,
      alert: routineConflicts.length > 0,
    },
    {
      id: 'journal',
      title: 'Journal & Notes',
      metric: `${journal.length} entries · ${visibleNotesCount} notes`,
    },
  ];

  const handleSelectSection = (next: WorkbenchSection) => {
    playTapFeedback();
    setSection(next);
  };

  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        maxWidth: '100%',
        overflowX: 'hidden',
      }}
      aria-label="Personal Workbench"
    >
      {/* Cohesive Cross-Module Overview Bar + Sub-Navigation */}
      <div className="card" style={{ gap: 12 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: 8,
          }}
        >
          {overviewItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 'var(--r-in)',
                  background: active
                    ? 'color-mix(in srgb, var(--acc) 18%, var(--in))'
                    : 'var(--in)',
                  border: `1px solid ${
                    item.alert
                      ? 'var(--warn)'
                      : active
                        ? 'var(--acc)'
                        : 'var(--line)'
                  }`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  transition: 'border-color 0.2s ease, background-color 0.2s ease',
                }}
              >
                <span className="xs mut">{item.title}</span>
                <strong className="sm" style={{ color: item.alert ? 'var(--warn)' : 'var(--ink)' }}>
                  {item.metric}
                </strong>
              </button>
            );
          })}
        </div>

        <nav
          aria-label="Workbench sections"
          style={{
            display: 'flex',
            gap: 8,
            overflowX: 'auto',
            paddingBottom: 2,
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {TABS.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                className={`btn sm ${active ? '' : 'q'}`}
                style={{ flexShrink: 0 }}
                onClick={() => handleSelectSection(id)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={15} />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Workbench Section */}
      {section === 'academic' && <AcademicCentre />}
      {section === 'banking' && <BankingCentre />}
      {section === 'research' && <ResearchLab />}
      {section === 'career' && <CareerCentre />}
      {section === 'routine' && <RoutinePlanner />}
      {section === 'journal' && <JournalAndNotes />}
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Briefcase,
  CheckCircle2,
  Columns3,
  Download,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Shield,
  Table2,
  Trash2,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import { exportCareerCsv, triggerFileDownload } from '../../storage/backup';
import {
  JOB_PIPELINE_STAGES,
  type CareerSkill,
  type JobApplication,
  type JobPipelineStage,
} from '../../types/island';
import { addDaysToDateKey, formatShortDate } from '../../utils/date';
import { XP_AWARDS } from '../../utils/xp';
import {
  computeCareerOverview,
  notifyActionSuccess,
  playTapFeedback,
} from '../workbench/workbenchUtils';

const STAGE_LABELS: Record<JobPipelineStage, string> = {
  Saved: 'Saved',
  Preparing: 'To Apply',
  Applied: 'Applied',
  Assessment: 'Assessment',
  'Interview 1': 'Interview',
  'Interview 2+': 'HR Discussion',
  Offer: 'Offer',
  Rejected: 'Rejected',
  Withdrawn: 'Withdrawn',
};

type JobTypeOption = 'Internship' | 'Full-time' | 'Graduate' | 'Entry-level';

interface JobExtendedMeta {
  jobType: JobTypeOption;
  source: string;
  dateFound: string;
  contactPerson: string;
  resumeVersion: string;
  interviewDate: string;
  result: string;
  interviewPrep: string;
  freeNotes: string;
}

const META_MARKER = '---CAREER-META---';

function parseJobMeta(rawNotes?: string): JobExtendedMeta {
  const base: JobExtendedMeta = {
    jobType: 'Entry-level',
    source: '',
    dateFound: '',
    contactPerson: '',
    resumeVersion: '',
    interviewDate: '',
    result: '',
    interviewPrep: '',
    freeNotes: rawNotes ?? '',
  };
  if (!rawNotes || !rawNotes.includes(META_MARKER)) return base;
  const [freePart, jsonPart] = rawNotes.split(META_MARKER);
  try {
    const parsed = JSON.parse(jsonPart.trim()) as Partial<JobExtendedMeta>;
    return { ...base, ...parsed, freeNotes: freePart.trim() };
  } catch {
    return base;
  }
}

function serializeJobMeta(meta: JobExtendedMeta): string | undefined {
  const cleanJson = JSON.stringify({
    jobType: meta.jobType,
    source: meta.source,
    dateFound: meta.dateFound,
    contactPerson: meta.contactPerson,
    resumeVersion: meta.resumeVersion,
    interviewDate: meta.interviewDate,
    result: meta.result,
    interviewPrep: meta.interviewPrep,
  });
  const combined = `${meta.freeNotes.trim()}\n${META_MARKER}\n${cleanJson}`.trim();
  return combined || undefined;
}

interface SkillMeta {
  practiceHours: number;
  resources: string;
  projects: string;
  certificates: string;
  freeNotes: string;
}

function parseSkillMeta(rawNotes?: string): SkillMeta {
  const base: SkillMeta = {
    practiceHours: 0,
    resources: '',
    projects: '',
    certificates: '',
    freeNotes: rawNotes ?? '',
  };
  if (!rawNotes || !rawNotes.includes(META_MARKER)) return base;
  const [freePart, jsonPart] = rawNotes.split(META_MARKER);
  try {
    const parsed = JSON.parse(jsonPart.trim()) as Partial<SkillMeta>;
    return { ...base, ...parsed, freeNotes: freePart.trim() };
  } catch {
    return base;
  }
}

function serializeSkillMeta(meta: SkillMeta): string | undefined {
  const cleanJson = JSON.stringify({
    practiceHours: meta.practiceHours,
    resources: meta.resources,
    projects: meta.projects,
    certificates: meta.certificates,
  });
  return `${meta.freeNotes.trim()}\n${META_MARKER}\n${cleanJson}`.trim();
}

export const CareerCentre: React.FC = () => {
  const career = useIslandStore((s) => s.career);
  const todayKey = useIslandStore((s) => s.today.dateKey);

  const addJobApplication = useIslandStore((s) => s.addJobApplication);
  const updateJobApplication = useIslandStore((s) => s.updateJobApplication);
  const moveJobStage = useIslandStore((s) => s.moveJobStage);
  const deleteJobApplication = useIslandStore((s) => s.deleteJobApplication);
  const upsertCareerSkill = useIslandStore((s) => s.upsertCareerSkill);
  const deleteCareerSkill = useIslandStore((s) => s.deleteCareerSkill);

  const [section, setSection] = useState<'pipeline' | 'skills'>('pipeline');
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDomain, setFilterDomain] = useState('all');
  const [filterLocation, setFilterLocation] = useState('all');
  const [filterJobType, setFilterJobType] = useState('all');

  // Job Form Modal / Drawer state
  const [showJobForm, setShowJobForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [domain, setDomain] = useState<JobApplication['domain']>('Cybersecurity');
  const [location, setLocation] = useState('Kolkata');
  const [remoteType, setRemoteType] = useState<JobApplication['remoteType']>('Kolkata');
  const [stage, setStage] = useState<JobPipelineStage>('Saved');
  const [appliedDate, setAppliedDate] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [salaryRangeInr, setSalaryRangeInr] = useState('');
  const [url, setUrl] = useState('');
  const [jobType, setJobType] = useState<JobTypeOption>('Entry-level');
  const [source, setSource] = useState('LinkedIn');
  const [dateFound, setDateFound] = useState(todayKey);
  const [contactPerson, setContactPerson] = useState('');
  const [resumeVersion, setResumeVersion] = useState('v1.0-InfoSec');
  const [interviewDate, setInterviewDate] = useState('');
  const [result, setResult] = useState('');
  const [interviewPrep, setInterviewPrep] = useState('');
  const [freeNotes, setFreeNotes] = useState('');

  // Skill filter & editor state
  const [skillStatusFilter, setSkillStatusFilter] = useState<'all' | 'used' | 'planned'>('all');
  const [skillCategoryFilter, setSkillCategoryFilter] = useState<string>('all');
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] =
    useState<CareerSkill['category']>('Digital Forensics');
  const [skillStatus, setSkillStatus] = useState<CareerSkill['status']>('used');
  const [skillProficiency, setSkillProficiency] = useState<CareerSkill['proficiency']>(3);
  const [skillHours, setSkillHours] = useState(10);
  const [skillResources, setSkillResources] = useState('');
  const [skillProjects, setSkillProjects] = useState('');
  const [skillCertificates, setSkillCertificates] = useState('');
  const [skillNotes, setSkillNotes] = useState('');

  const overview = useMemo(() => computeCareerOverview(career, todayKey), [career, todayKey]);

  const enrichedJobs = useMemo(
    () =>
      career.pipeline.map((job) => ({
        job,
        meta: parseJobMeta(job.notes),
      })),
    [career.pipeline]
  );

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedJobs.filter(({ job, meta }) => {
      if (filterDomain !== 'all' && job.domain !== filterDomain) return false;
      if (filterLocation !== 'all' && job.remoteType !== filterLocation) return false;
      if (filterJobType !== 'all' && meta.jobType !== filterJobType) return false;
      if (!q) return true;
      return (
        job.company.toLowerCase().includes(q) ||
        job.role.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        meta.source.toLowerCase().includes(q) ||
        meta.freeNotes.toLowerCase().includes(q)
      );
    });
  }, [enrichedJobs, searchQuery, filterDomain, filterLocation, filterJobType]);

  const followUpReminders = useMemo(() => {
    const horizon = addDaysToDateKey(todayKey, 5);
    return enrichedJobs.filter(
      ({ job }) =>
        job.nextFollowUp &&
        job.nextFollowUp <= horizon &&
        job.stage !== 'Rejected' &&
        job.stage !== 'Withdrawn' &&
        job.stage !== 'Offer'
    );
  }, [enrichedJobs, todayKey]);

  const weeklyStats = useMemo(() => {
    const weekAgoMs = Date.now() - 7 * 86_400_000;
    const weekAgoKey = addDaysToDateKey(todayKey, -6);
    const updatedThisWeek = career.pipeline.filter((j) => j.updatedAt >= weekAgoMs).length;
    const appliedThisWeek = career.pipeline.filter(
      (j) => j.appliedDate && j.appliedDate >= weekAgoKey
    ).length;
    const interviews = career.pipeline.filter(
      (j) => j.stage === 'Interview 1' || j.stage === 'Interview 2+'
    ).length;
    return { updatedThisWeek, appliedThisWeek, interviews };
  }, [career.pipeline, todayKey]);

  const filteredSkills = useMemo(() => {
    return career.skills.filter((sk) => {
      if (skillStatusFilter !== 'all' && sk.status !== skillStatusFilter) return false;
      if (skillCategoryFilter !== 'all' && sk.category !== skillCategoryFilter) return false;
      return true;
    });
  }, [career.skills, skillStatusFilter, skillCategoryFilter]);

  const resetJobForm = () => {
    setEditingJobId(null);
    setCompany('');
    setRole('');
    setDomain('Cybersecurity');
    setLocation('Kolkata');
    setRemoteType('Kolkata');
    setStage('Saved');
    setAppliedDate('');
    setNextFollowUp('');
    setSalaryRangeInr('');
    setUrl('');
    setJobType('Entry-level');
    setSource('LinkedIn');
    setDateFound(todayKey);
    setContactPerson('');
    setResumeVersion('v1.0-InfoSec');
    setInterviewDate('');
    setResult('');
    setInterviewPrep('');
    setFreeNotes('');
  };

  const openEditJob = (job: JobApplication) => {
    const meta = parseJobMeta(job.notes);
    setEditingJobId(job.id);
    setCompany(job.company);
    setRole(job.role);
    setDomain(job.domain);
    setLocation(job.location);
    setRemoteType(job.remoteType);
    setStage(job.stage);
    setAppliedDate(job.appliedDate ?? '');
    setNextFollowUp(job.nextFollowUp ?? '');
    setSalaryRangeInr(job.salaryRangeInr ?? '');
    setUrl(job.url ?? '');
    setJobType(meta.jobType);
    setSource(meta.source);
    setDateFound(meta.dateFound || todayKey);
    setContactPerson(meta.contactPerson);
    setResumeVersion(meta.resumeVersion);
    setInterviewDate(meta.interviewDate);
    setResult(meta.result);
    setInterviewPrep(meta.interviewPrep);
    setFreeNotes(meta.freeNotes);
    setShowJobForm(true);
  };

  const handleSaveJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    const notesPayload = serializeJobMeta({
      jobType,
      source,
      dateFound,
      contactPerson,
      resumeVersion,
      interviewDate,
      result,
      interviewPrep,
      freeNotes,
    });

    const payload: Omit<JobApplication, 'id' | 'updatedAt'> = {
      company: company.trim(),
      role: role.trim(),
      domain,
      location: location.trim() || remoteType,
      remoteType,
      stage,
      appliedDate: appliedDate || undefined,
      nextFollowUp: nextFollowUp || undefined,
      salaryRangeInr: salaryRangeInr.trim() || undefined,
      url: url.trim() || undefined,
      notes: notesPayload,
    };

    if (editingJobId) {
      updateJobApplication(editingJobId, payload);
      notifyActionSuccess('Application updated', `${company.trim()} — ${role.trim()}`);
    } else {
      addJobApplication(payload);
      notifyActionSuccess(
        'Application tracked',
        `${company.trim()} — ${role.trim()}`,
        stage !== 'Saved'
          ? { amount: XP_AWARDS.CAREER_APPLICATION, label: 'Career application' }
          : undefined
      );
    }
    resetJobForm();
    setShowJobForm(false);
  };

  const handleSaveSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    upsertCareerSkill({
      id: editingSkillId ?? undefined,
      name: skillName.trim(),
      category: skillCategory,
      status: skillStatus,
      proficiency: skillProficiency,
      notes: serializeSkillMeta({
        practiceHours: Number(skillHours) || 0,
        resources: skillResources,
        projects: skillProjects,
        certificates: skillCertificates,
        freeNotes: skillNotes,
      }),
    });
    notifyActionSuccess(
      editingSkillId ? 'Skill updated' : 'Skill added',
      `${skillName.trim()} (${skillStatus})`
    );
    setEditingSkillId(null);
    setSkillName('');
    setSkillResources('');
    setSkillProjects('');
    setSkillCertificates('');
    setSkillNotes('');
  };

  const handleEditSkill = (sk: CareerSkill) => {
    const meta = parseSkillMeta(sk.notes);
    setEditingSkillId(sk.id);
    setSkillName(sk.name);
    setSkillCategory(sk.category);
    setSkillStatus(sk.status);
    setSkillProficiency(sk.proficiency);
    setSkillHours(meta.practiceHours);
    setSkillResources(meta.resources);
    setSkillProjects(meta.projects);
    setSkillCertificates(meta.certificates);
    setSkillNotes(meta.freeNotes);
  };

  const handleExportCsv = () => {
    const csv = exportCareerCsv(career);
    triggerFileDownload(`career-pipeline-${todayKey}.csv`, csv, 'text/csv;charset=utf-8;');
    notifyActionSuccess('Career CSV exported', `${career.pipeline.length} tracked application(s)`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Briefcase size={22} color="var(--acc)" />
              <h2 style={{ fontSize: 22 }}>Cybersecurity Career Centre</h2>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              Targets: Cybersecurity · Digital Forensics · AppSec · SOC · InfoSec | Roles: Internships, Full-time, Graduate, Entry-level | Locations: Kolkata, Remote, Indian Cities, Relocation
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                resetJobForm();
                setShowJobForm((v) => !v);
                setSection('pipeline');
              }}
            >
              <Plus size={15} />
              Add Application
            </button>
            <button type="button" className="btn q sm" onClick={handleExportCsv}>
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Explicit personal tracker clarification */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--r-in)',
            background: 'var(--in)',
            border: '1px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Shield size={16} color="var(--acc)" />
          <span className="xs mut">
            <strong>Personal Application Tracker:</strong> Log, organize, and follow up on roles manually. This planner never performs automated external submissions.
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn sm ${section === 'pipeline' ? '' : 'q'}`}
            onClick={() => {
              playTapFeedback();
              setSection('pipeline');
            }}
          >
            Job Pipeline ({career.pipeline.length})
          </button>
          <button
            type="button"
            className={`btn sm ${section === 'skills' ? '' : 'q'}`}
            onClick={() => {
              playTapFeedback();
              setSection('skills');
            }}
          >
            Cybersecurity Skills ({career.skills.length})
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid">
        <div className="card c3">
          <span className="xs mut">Active Applications</span>
          <strong style={{ fontSize: 24 }}>{overview.activeApps}</strong>
          <span className="xs mut">{overview.totalApps} total tracked</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Weekly Activity</span>
          <strong style={{ fontSize: 24 }}>
            {weeklyStats.appliedThisWeek} applied · {weeklyStats.interviews} interviews
          </strong>
          <span className="xs mut">{weeklyStats.updatedThisWeek} pipeline updates (7d)</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Follow-Up Reminders</span>
          <strong style={{ fontSize: 24, color: followUpReminders.length > 0 ? 'var(--warn)' : 'var(--ink)' }}>
            {followUpReminders.length}
          </strong>
          <span className="xs mut">Due now or within 5 days</span>
        </div>
        <div className="card c3">
          <span className="xs mut">Security Tooling</span>
          <strong style={{ fontSize: 24 }}>
            {overview.usedSkills} used · {overview.plannedSkills} planned
          </strong>
          <span className="xs mut">Digital Forensics &amp; SecOps stack</span>
        </div>
      </div>

      {/* PIPELINE SECTION */}
      {section === 'pipeline' && (
        <>
          {/* Follow-up reminders */}
          {followUpReminders.length > 0 && (
            <div
              className="card"
              style={{
                borderColor: 'var(--warn)',
                background: 'color-mix(in srgb, var(--warn) 10%, var(--card))',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={17} color="var(--warn)" />
                <strong className="sm">Upcoming Follow-Up Reminders ({followUpReminders.length})</strong>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {followUpReminders.map(({ job }) => (
                  <button
                    key={job.id}
                    type="button"
                    className="chip"
                    onClick={() => openEditJob(job)}
                  >
                    <AlertTriangle size={13} color="var(--warn)" />
                    {job.company} ({job.role}) · Due {formatShortDate(job.nextFollowUp!)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add / Edit Job Application Form */}
          {showJobForm && (
            <form className="card" onSubmit={handleSaveJob}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: 18 }}>
                  {editingJobId ? 'Edit Job Application' : 'Add Job Application'}
                </h3>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    setShowJobForm(false);
                    resetJobForm();
                  }}
                >
                  Close
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <input
                  className="field"
                  placeholder="Company *"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  required
                />
                <input
                  className="field"
                  placeholder="Job Title / Role *"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                />
                <select
                  className="field"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value as JobApplication['domain'])}
                >
                  <option value="Cybersecurity">Cybersecurity</option>
                  <option value="Digital Forensics">Digital Forensics</option>
                  <option value="AppSec">Application Security</option>
                  <option value="SOC">SOC Analysis</option>
                  <option value="InfoSec">Information Security</option>
                  <option value="Other">Other</option>
                </select>
                <select
                  className="field"
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as JobTypeOption)}
                >
                  <option value="Internship">Internship</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Graduate">Graduate</option>
                  <option value="Entry-level">Entry-level</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                <input
                  className="field"
                  placeholder="Location (e.g. Kolkata / Bengaluru)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <select
                  className="field"
                  value={remoteType}
                  onChange={(e) => setRemoteType(e.target.value as JobApplication['remoteType'])}
                >
                  <option value="Kolkata">Kolkata</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Relocation">Relocation</option>
                </select>
                <select
                  className="field"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as JobPipelineStage)}
                >
                  {JOB_PIPELINE_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {STAGE_LABELS[st]}
                    </option>
                  ))}
                </select>
                <input
                  className="field"
                  placeholder="Source (LinkedIn, Referral...)"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                <input
                  className="field"
                  type="url"
                  placeholder="Job Posting URL"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="xs mut">Date Found</span>
                  <input
                    className="field"
                    type="date"
                    value={dateFound}
                    onChange={(e) => setDateFound(e.target.value)}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="xs mut">Date Applied</span>
                  <input
                    className="field"
                    type="date"
                    value={appliedDate}
                    onChange={(e) => setAppliedDate(e.target.value)}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="xs mut">Follow-Up Date</span>
                  <input
                    className="field"
                    type="date"
                    value={nextFollowUp}
                    onChange={(e) => setNextFollowUp(e.target.value)}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                <input
                  className="field"
                  placeholder="Contact Person / Recruiter"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
                <input
                  className="field"
                  placeholder="Resume Version (e.g. v2-DFIR)"
                  value={resumeVersion}
                  onChange={(e) => setResumeVersion(e.target.value)}
                />
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="xs mut">Interview Date</span>
                  <input
                    className="field"
                    type="date"
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                  />
                </label>
                <input
                  className="field"
                  placeholder="Result / Salary INR"
                  value={result || salaryRangeInr}
                  onChange={(e) => {
                    setResult(e.target.value);
                    setSalaryRangeInr(e.target.value);
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                <textarea
                  className="field"
                  placeholder="Interview prep notes (OWASP, DFIR scenarios, questions)"
                  value={interviewPrep}
                  onChange={(e) => setInterviewPrep(e.target.value)}
                />
                <textarea
                  className="field"
                  placeholder="Application notes"
                  value={freeNotes}
                  onChange={(e) => setFreeNotes(e.target.value)}
                />
              </div>

              <button type="submit" className="btn" style={{ alignSelf: 'flex-start' }}>
                {editingJobId ? 'Save Application' : 'Track Application'}
              </button>
            </form>
          )}

          {/* Filters & View Mode Switcher */}
          <div className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1 }}>
                <div style={{ position: 'relative', flex: '1 1 200px' }}>
                  <Search
                    size={15}
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--mut)' }}
                  />
                  <input
                    className="field"
                    style={{ paddingLeft: 34 }}
                    placeholder="Search company, role, location..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select
                  className="field"
                  style={{ width: 'auto' }}
                  value={filterDomain}
                  onChange={(e) => setFilterDomain(e.target.value)}
                >
                  <option value="all">All Domains</option>
                  <option value="Cybersecurity">Cybersecurity</option>
                  <option value="Digital Forensics">Digital Forensics</option>
                  <option value="AppSec">AppSec</option>
                  <option value="SOC">SOC</option>
                  <option value="InfoSec">InfoSec</option>
                </select>
                <select
                  className="field"
                  style={{ width: 'auto' }}
                  value={filterLocation}
                  onChange={(e) => setFilterLocation(e.target.value)}
                >
                  <option value="all">All Locations</option>
                  <option value="Kolkata">Kolkata</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Relocation">Relocation</option>
                </select>
                <select
                  className="field"
                  style={{ width: 'auto' }}
                  value={filterJobType}
                  onChange={(e) => setFilterJobType(e.target.value)}
                >
                  <option value="all">All Job Types</option>
                  <option value="Internship">Internship</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Graduate">Graduate</option>
                  <option value="Entry-level">Entry-level</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`btn sm ${viewMode === 'kanban' ? '' : 'q'}`}
                  onClick={() => setViewMode('kanban')}
                >
                  <Columns3 size={15} />
                  Kanban
                </button>
                <button
                  type="button"
                  className={`btn sm ${viewMode === 'table' ? '' : 'q'}`}
                  onClick={() => setViewMode('table')}
                >
                  <Table2 size={15} />
                  Table
                </button>
              </div>
            </div>

            {/* Kanban Board */}
            {viewMode === 'kanban' ? (
              <div style={{ overflowX: 'auto', paddingBottom: 6 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, minmax(220px, 1fr))', gap: 10 }}>
                  {JOB_PIPELINE_STAGES.map((st) => {
                    const colJobs = filteredJobs.filter(({ job }) => job.stage === st);
                    return (
                      <div
                        key={st}
                        style={{
                          padding: 10,
                          borderRadius: 'var(--r-in)',
                          background: 'var(--in)',
                          border: '1px solid var(--line)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          minHeight: 180,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong className="xs">{STAGE_LABELS[st]}</strong>
                          <span className="xs mut">{colJobs.length}</span>
                        </div>

                        {colJobs.map(({ job, meta }) => (
                          <div
                            key={job.id}
                            style={{
                              padding: 10,
                              borderRadius: 12,
                              background: 'var(--card)',
                              border: '1px solid var(--line)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 6,
                            }}
                          >
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{job.company}</div>
                            <div className="xs">{job.role}</div>
                            <div className="xs mut">
                              {job.domain} · {meta.jobType} · {job.location}
                            </div>
                            {job.nextFollowUp && (
                              <div className="xs" style={{ color: 'var(--warn)' }}>
                                Follow-up: {formatShortDate(job.nextFollowUp)}
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 2 }}>
                              <select
                                className="field"
                                style={{ minHeight: 30, padding: '2px 6px', fontSize: 12 }}
                                value={job.stage}
                                onChange={(e) => {
                                  const nextStage = e.target.value as JobPipelineStage;
                                  moveJobStage(job.id, nextStage);
                                  notifyActionSuccess(
                                    'Stage updated',
                                    `${job.company} → ${STAGE_LABELS[nextStage]}`,
                                    nextStage === 'Applied'
                                      ? { amount: XP_AWARDS.CAREER_APPLICATION, label: 'Applied to role' }
                                      : undefined
                                  );
                                }}
                                aria-label={`Move stage for ${job.company}`}
                              >
                                {JOB_PIPELINE_STAGES.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {STAGE_LABELS[opt]}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="btn ghost sm"
                                style={{ minHeight: 30, padding: '4px 6px' }}
                                onClick={() => openEditJob(job)}
                                aria-label={`Edit ${job.company}`}
                              >
                                <Edit3 size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Table View */
              <div style={{ overflowX: 'auto' }}>
                {filteredJobs.length === 0 ? (
                  <p className="mut sm">No applications match your current filters.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--line)', color: 'var(--mut)' }}>
                        <th style={{ padding: '8px 6px' }}>Company &amp; Role</th>
                        <th style={{ padding: '8px 6px' }}>Domain / Type</th>
                        <th style={{ padding: '8px 6px' }}>Location</th>
                        <th style={{ padding: '8px 6px' }}>Dates &amp; Resume</th>
                        <th style={{ padding: '8px 6px' }}>Stage</th>
                        <th style={{ padding: '8px 6px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredJobs.map(({ job, meta }) => (
                        <tr key={job.id} style={{ borderBottom: '1px solid var(--line)' }}>
                          <td style={{ padding: '10px 6px' }}>
                            <strong>{job.company}</strong>
                            <div className="xs mut">{job.role}</div>
                            {meta.contactPerson && <div className="xs mut">Contact: {meta.contactPerson}</div>}
                          </td>
                          <td style={{ padding: '10px 6px' }}>
                            <div>{job.domain}</div>
                            <div className="xs mut">
                              {meta.jobType}
                              {meta.source ? ` · ${meta.source}` : ''}
                            </div>
                          </td>
                          <td style={{ padding: '10px 6px' }}>
                            {job.location} ({job.remoteType})
                          </td>
                          <td style={{ padding: '10px 6px' }} className="xs mut">
                            {job.appliedDate && <div>Applied: {formatShortDate(job.appliedDate)}</div>}
                            {job.nextFollowUp && <div>Follow-up: {formatShortDate(job.nextFollowUp)}</div>}
                            {meta.interviewDate && <div>Interview: {formatShortDate(meta.interviewDate)}</div>}
                            {meta.resumeVersion && <div>CV: {meta.resumeVersion}</div>}
                          </td>
                          <td style={{ padding: '10px 6px' }}>
                            <select
                              className="field"
                              style={{ minHeight: 32, padding: '2px 8px', width: 'auto' }}
                              value={job.stage}
                              onChange={(e) =>
                                moveJobStage(job.id, e.target.value as JobPipelineStage)
                              }
                            >
                              {JOB_PIPELINE_STAGES.map((opt) => (
                                <option key={opt} value={opt}>
                                  {STAGE_LABELS[opt]}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '10px 6px' }}>
                            <div style={{ display: 'flex', gap: 4 }}>
                              {job.url && (
                                <a
                                  href={job.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn ghost sm"
                                  aria-label="Open job link"
                                >
                                  <ExternalLink size={13} />
                                </a>
                              )}
                              <button
                                type="button"
                                className="btn ghost sm"
                                onClick={() => openEditJob(job)}
                                aria-label="Edit job"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn ghost sm"
                                onClick={() => deleteJobApplication(job.id)}
                                aria-label="Delete job"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* SKILLS SECTION */}
      {section === 'skills' && (
        <div className="grid">
          <div className="card c7">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: 18 }}>Cybersecurity &amp; DFIR Skill Tracker</h3>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <select
                  className="field"
                  style={{ width: 'auto', minHeight: 34, padding: '4px 10px' }}
                  value={skillStatusFilter}
                  onChange={(e) => setSkillStatusFilter(e.target.value as 'all' | 'used' | 'planned')}
                >
                  <option value="all">All Status</option>
                  <option value="used">Used / Hands-on</option>
                  <option value="planned">Planned to Learn</option>
                </select>
                <select
                  className="field"
                  style={{ width: 'auto', minHeight: 34, padding: '4px 10px' }}
                  value={skillCategoryFilter}
                  onChange={(e) => setSkillCategoryFilter(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  <option value="Digital Forensics">Digital Forensics</option>
                  <option value="Network & Recon">Network &amp; Recon</option>
                  <option value="AppSec & Web">AppSec &amp; Web</option>
                  <option value="Exploitation & Auth">Exploitation &amp; Auth</option>
                  <option value="Programming & Data">Programming &amp; Data</option>
                  <option value="SIEM & Utility">SIEM &amp; Utility</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
              {filteredSkills.map((sk) => {
                const meta = parseSkillMeta(sk.notes);
                return (
                  <div
                    key={sk.id}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--r-in)',
                      background: 'var(--in)',
                      border: '1px solid var(--line)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong>{sk.name}</strong>
                      <span
                        className="xs"
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          fontWeight: 700,
                          color: '#07121f',
                          background: sk.status === 'used' ? 'var(--ok)' : 'var(--gold)',
                        }}
                      >
                        {sk.status === 'used' ? 'Used' : 'Planned'}
                      </span>
                    </div>
                    <div className="xs mut">
                      {sk.category} · Level {sk.proficiency}/5
                      {meta.practiceHours > 0 ? ` · ${meta.practiceHours}h practiced` : ''}
                    </div>
                    {meta.projects && <div className="xs">Projects: {meta.projects}</div>}
                    {meta.certificates && (
                      <div className="xs" style={{ color: 'var(--acc)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Award size={12} /> {meta.certificates}
                      </div>
                    )}
                    {meta.resources && <div className="xs mut">Resources: {meta.resources}</div>}
                    <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                      <button
                        type="button"
                        className="btn q sm"
                        onClick={() => handleEditSkill(sk)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() =>
                          upsertCareerSkill({
                            ...sk,
                            status: sk.status === 'used' ? 'planned' : 'used',
                          })
                        }
                      >
                        <CheckCircle2 size={13} />
                        Toggle Status
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => deleteCareerSkill(sk.id)}
                        aria-label={`Delete ${sk.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form className="card c5" onSubmit={handleSaveSkill}>
            <h3 style={{ fontSize: 18 }}>{editingSkillId ? 'Edit Skill' : 'Add / Update Skill'}</h3>
            <input
              className="field"
              placeholder="Tool / Skill name"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <select
                className="field"
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value as CareerSkill['category'])}
              >
                <option value="Digital Forensics">Digital Forensics</option>
                <option value="Network & Recon">Network &amp; Recon</option>
                <option value="AppSec & Web">AppSec &amp; Web</option>
                <option value="Exploitation & Auth">Exploitation &amp; Auth</option>
                <option value="Programming & Data">Programming &amp; Data</option>
                <option value="SIEM & Utility">SIEM &amp; Utility</option>
              </select>
              <select
                className="field"
                value={skillStatus}
                onChange={(e) => setSkillStatus(e.target.value as CareerSkill['status'])}
              >
                <option value="used">Used / Hands-on</option>
                <option value="planned">Planned to Learn</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">Level (1–5)</span>
                <select
                  className="field"
                  value={skillProficiency}
                  onChange={(e) =>
                    setSkillProficiency(Number(e.target.value) as CareerSkill['proficiency'])
                  }
                >
                  <option value={1}>1 — Beginner</option>
                  <option value={2}>2 — Basic</option>
                  <option value={3}>3 — Intermediate</option>
                  <option value={4}>4 — Proficient</option>
                  <option value={5}>5 — Advanced</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="xs mut">Practice Hours</span>
                <input
                  className="field"
                  type="number"
                  min={0}
                  value={skillHours}
                  onChange={(e) => setSkillHours(Number(e.target.value))}
                />
              </label>
            </div>
            <input
              className="field"
              placeholder="Learning resources"
              value={skillResources}
              onChange={(e) => setSkillResources(e.target.value)}
            />
            <input
              className="field"
              placeholder="Projects built / labs"
              value={skillProjects}
              onChange={(e) => setSkillProjects(e.target.value)}
            />
            <input
              className="field"
              placeholder="Certificates"
              value={skillCertificates}
              onChange={(e) => setSkillCertificates(e.target.value)}
            />
            <textarea
              className="field"
              placeholder="Notes"
              value={skillNotes}
              onChange={(e) => setSkillNotes(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn" style={{ flex: 1 }}>
                {editingSkillId ? 'Save Skill' : 'Add Skill'}
              </button>
              {editingSkillId && (
                <button
                  type="button"
                  className="btn q"
                  onClick={() => {
                    setEditingSkillId(null);
                    setSkillName('');
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

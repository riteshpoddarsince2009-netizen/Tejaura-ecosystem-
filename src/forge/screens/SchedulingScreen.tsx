import { useMemo, useState } from 'react';
import { CalendarClock, Check, Plus, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import { PROJECTS, SCHEDULE_CATEGORIES, SCHEDULES, projectById } from '../redesign-data.ts';
import type { ScheduleCategory, ScheduleItem, ScheduleKind, ScheduleStatus } from '../redesign-data.ts';
import { Button, StatusPill, cn } from '../components/Ui.tsx';

interface SchedulingScreenProps {
  onToast: (message: string) => void;
}

const STATUS_FILTERS: Array<{ id: 'all' | ScheduleStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'attention', label: 'Attention' },
  { id: 'waiting-approval', label: 'Waiting approval' },
  { id: 'paused', label: 'Paused' },
];

function statusTone(status: ScheduleStatus): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (status === 'active') return 'ok';
  if (status === 'attention' || status === 'waiting-approval') return 'wait';
  if (status === 'paused') return 'neutral';
  return 'neutral';
}

function kindLabel(kind: ScheduleKind): string {
  return kind;
}

export function SchedulingScreen({ onToast }: SchedulingScreenProps) {
  const [schedules, setSchedules] = useState<ScheduleItem[]>(SCHEDULES);
  const [selectedId, setSelectedId] = useState(SCHEDULES[0]!.id);
  const [detailOpen, setDetailOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ScheduleCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ScheduleStatus>('all');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('Describe a schedule in natural language. The prototype extracts a simple draft locally.');

  const visible = useMemo(
    () =>
      schedules.filter((schedule) => {
        const matchesProject = projectFilter === 'all' || schedule.projectId === projectFilter;
        const matchesCategory = categoryFilter === 'all' || schedule.category === categoryFilter;
        const matchesStatus = statusFilter === 'all' || schedule.status === statusFilter;
        const matchesQuery = !query || `${schedule.title} ${schedule.purpose} ${schedule.owner}`.toLowerCase().includes(query.toLowerCase());
        return matchesProject && matchesCategory && matchesStatus && matchesQuery;
      }),
    [schedules, projectFilter, categoryFilter, statusFilter, query],
  );
  const selected = schedules.find((schedule) => schedule.id === selectedId) ?? visible[0] ?? schedules[0]!;

  function createSchedule() {
    const text = draft.trim();
    if (!text) return;
    const lower = text.toLowerCase();
    const project = PROJECTS.find((item) => lower.includes(item.name.toLowerCase())) ?? PROJECTS[1]!;
    const cadence = lower.includes('daily') ? 'Daily · 09:00' : lower.includes('monthly') ? 'Monthly · 09:00' : lower.includes('weekly') || lower.includes('monday') ? 'Every Monday · 09:00' : 'On owner request';
    const title = lower.includes('seo') ? 'Weekly SEO audit' : lower.includes('social') ? 'Social media preparation' : lower.includes('support') || lower.includes('feedback') ? 'Customer feedback review' : lower.includes('content') ? 'Content planning' : 'Owner-requested operation';
    const category: ScheduleCategory = lower.includes('seo') ? 'SEO' : lower.includes('email') || lower.includes('newsletter') ? 'Email' : lower.includes('support') || lower.includes('feedback') ? 'Support' : lower.includes('publish') || lower.includes('deploy') ? 'Publishing' : lower.includes('product') ? 'Product' : lower.includes('growth') || lower.includes('conversion') ? 'Growth' : lower.includes('content') ? 'Content' : 'Maintenance';
    const next: ScheduleItem = {
      id: `sch-local-${Date.now()}`,
      title,
      purpose: text,
      projectId: project.id,
      category,
      owner: lower.includes('seo') ? 'SEO Strategist' : lower.includes('social') ? 'Social Planner' : lower.includes('support') ? 'Support Triage' : 'Content Editor',
      kind: lower.includes('event') ? 'Event' : lower.includes('once') ? 'One-time' : 'Recurring',
      cadence,
      next: cadence.includes('Monday') ? 'Mon 09:00' : 'Next window',
      priority: 'P1',
      status: lower.includes('publish') || lower.includes('deploy') ? 'waiting-approval' : 'active',
      approval: lower.includes('publish') || lower.includes('deploy'),
      lastResult: 'Not run yet',
      history: [{ date: 'Draft', result: 'Created', detail: 'Local prototype schedule' }],
    };
    setSchedules((current) => [next, ...current]);
    setSelectedId(next.id);
    setDraft('');
    setNote(`Draft created for ${project.name}: ${title}, ${cadence}. It is not connected to a scheduler.`);
    onToast('Local schedule draft created. No scheduler was called.');
  }

  return (
    <div className="tj-page tj-page-wide">
      <div className="tj-page-head-clean">
        <div>
          <p className="tj-kicker">Company operations</p>
          <h1>Schedules &amp; Operations</h1>
          <p>One central schedule for every project. Each run keeps its owner, capability, approval rule, result, and error history.</p>
        </div>
        <div className="tj-page-actions">
          <Button variant="primary" onClick={() => document.getElementById('schedule-input')?.focus()}><Plus size={14} /> Create schedule</Button>
        </div>
      </div>

      <section className="tj-schedule-create" aria-label="Create a schedule">
        <h2>Describe a schedule</h2>
        <p>Try: “Create a weekly SEO audit for the TEJAURA Website every Monday at 9am.”</p>
        <label htmlFor="schedule-input" className="tj-sr-only">Schedule instruction</label>
        <textarea id="schedule-input" aria-label="Schedule instruction" placeholder="Create a weekly SEO audit for the TEJAURA Website…" value={draft} onChange={(event) => setDraft(event.target.value)} />
        <div className="tj-inline-actions" style={{ marginTop: 8 }}>
          <Button variant="primary" onClick={createSchedule}><Sparkles size={13} /> Prepare local draft</Button>
          <span className="tj-body-copy" style={{ fontSize: 10 }}>{note}</span>
        </div>
      </section>

      <div className="tj-inline-actions" style={{ justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap' }}>
        <div className="tj-inline-actions">
          <select aria-label="Filter by project" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} className="tj-filter-btn">
            <option value="all">All projects</option>
            {PROJECTS.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value as 'all' | ScheduleCategory)} className="tj-filter-btn">
            <option value="all">All categories</option>
            {SCHEDULE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          {STATUS_FILTERS.map((item) => (
            <button key={item.id} type="button" className="tj-filter-btn" aria-pressed={statusFilter === item.id} onClick={() => setStatusFilter(item.id)}>{item.label}</button>
          ))}
        </div>
        <div className="tj-module-search" style={{ width: 'min(280px, 100%)' }}>
          <Search size={14} aria-hidden="true" />
          <input aria-label="Search schedules" placeholder="Search schedules…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>

      <div className="tj-schedule-layout">
        <div className="tj-schedule-list">
          {visible.map((schedule) => (
            <button key={schedule.id} type="button" className={cn('tj-schedule-row', schedule.id === selected.id && 'is-active')} onClick={() => { setSelectedId(schedule.id); setDetailOpen(true); }}>
              <span>
                <h3>{schedule.title}</h3>
                <p>{projectById(schedule.projectId).name} · {schedule.owner}</p>
                <small>{schedule.category} · {kindLabel(schedule.kind)} · {schedule.priority}{schedule.approval ? ' · approval required' : ''}</small>
              </span>
              <span className="tj-schedule-time"><strong>{schedule.next}</strong>{schedule.cadence}</span>
              <span className="tj-schedule-time"><strong>{schedule.lastResult}</strong>{schedule.lastError ?? 'No error'}</span>
              <StatusPill tone={statusTone(schedule.status)}>{schedule.status}</StatusPill>
            </button>
          ))}
          {visible.length === 0 && <p className="tj-empty-note">No schedule matches this filter.</p>}
        </div>

        <aside className={cn('tj-schedule-detail', detailOpen && 'is-open')} aria-label="Selected schedule">
          <div className="tj-inline-actions" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <span className="tj-kicker">{projectById(selected.projectId).name}</span>
            <span className="tj-inline-actions">
              <StatusPill tone={statusTone(selected.status)}>{selected.status}</StatusPill>
              <button type="button" className="tj-icon-btn tj-schedule-detail-close" aria-label="Close schedule details" onClick={() => setDetailOpen(false)}><X size={14} aria-hidden="true" /></button>
            </span>
          </div>
          <h2>{selected.title}</h2>
          <p>{selected.purpose}</p>
          <div className="tj-module-meta" style={{ marginTop: 14 }}>
            <div className="tj-module-meta-row"><span>Assigned capability</span><strong>{selected.owner}</strong></div>
            <div className="tj-module-meta-row"><span>Category</span><strong>{selected.category}</strong></div>
            <div className="tj-module-meta-row"><span>Kind</span><strong>{selected.kind}</strong></div>
            <div className="tj-module-meta-row"><span>Frequency</span><strong>{selected.cadence}</strong></div>
            <div className="tj-module-meta-row"><span>Next execution</span><strong>{selected.next}</strong></div>
            <div className="tj-module-meta-row"><span>Priority</span><strong>{selected.priority}</strong></div>
            <div className="tj-module-meta-row"><span>Approval</span><strong>{selected.approval ? 'Owner required' : 'Not required'}</strong></div>
            <div className="tj-module-meta-row"><span>Last result</span><strong>{selected.lastResult}</strong></div>
            {selected.lastError && <div className="tj-module-meta-row"><span>Last error</span><strong>{selected.lastError}</strong></div>}
          </div>
          <div className="tj-inline-actions" style={{ marginTop: 14 }}>
            <Button variant="primary" onClick={() => onToast('Sample only — the schedule was not run.')}><CalendarClock size={13} /> Run now</Button>
            <Button onClick={() => onToast('Sample only — the schedule was not paused.')}>Pause</Button>
            <Button variant="quiet" onClick={() => onToast('Sample only — no approval was recorded.')}><ShieldCheck size={13} /> Review approval</Button>
          </div>
          <div className="tj-schedule-history">
            <h3>Result and error history</h3>
            {selected.history.map((item) => (
              <div className="tj-schedule-history-row" key={`${item.date}-${item.result}`}>
                <span>{item.date}</span>
                <strong>{item.result} · {item.detail}</strong>
              </div>
            ))}
          </div>
          <p className="tj-body-copy" style={{ fontSize: 9, marginTop: 12 }}><Check size={11} aria-hidden="true" /> Local visual prototype. No scheduler, agent, approval, or audit service is connected.</p>
        </aside>
      </div>
    </div>
  );
}

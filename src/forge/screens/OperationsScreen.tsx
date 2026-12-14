import '../operations.css';
import { useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  Activity,
  CalendarClock,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Database,
  GitBranch,
  LockKeyhole,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  SAMPLE_ALLOCATIONS,
  SAMPLE_CENTRAL_REPORT,
  SAMPLE_DEPENDENCIES,
  SAMPLE_INCIDENTS,
  SAMPLE_PRODUCTS,
  SAMPLE_SCHEDULES,
  SAMPLE_TASKS,
  SAMPLE_TEAMS,
  activeTaskCount,
  activeTasksForProduct,
  completedTasksForProduct,
  incidentsForProduct,
  openIncidentCount,
  overdueTaskCount,
  productById,
  schedulesForProduct,
  teamById,
  teamMembers,
} from '../operations-data.ts';
import { Button, SampleBadge, SectionHead, StatusPill, cn } from '../components/Ui.tsx';
import type {
  OpsHealth,
  OpsIncident,
  OpsIncidentStatus,
  OpsProduct,
  OpsSignalStatus,
  OpsTask,
  OpsTaskPriority,
  OpsTaskStatus,
  OpsTeam,
  OperationsView,
} from '../types.ts';

const TABS: Array<{ id: OperationsView; label: string; count: number }> = [
  { id: 'central', label: 'Central Operations', count: SAMPLE_PRODUCTS.length },
  { id: 'product', label: 'Product Operations', count: SAMPLE_PRODUCTS.length },
  { id: 'team', label: 'Team Workspace', count: SAMPLE_TEAMS.length },
];

function healthTone(health: OpsHealth): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (health === 'healthy') return 'ok';
  if (health === 'degraded' || health === 'incident') return 'wait';
  if (health === 'unknown' || health === 'not-connected') return 'neutral';
  return 'neutral';
}

function healthLabel(health: OpsHealth): string {
  if (health === 'not-connected') return 'Not connected';
  return health.charAt(0).toUpperCase() + health.slice(1);
}

function signalTone(status: OpsSignalStatus): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (status === 'healthy') return 'ok';
  if (status === 'degraded') return 'wait';
  if (status === 'unknown' || status === 'not-connected') return 'neutral';
  return 'neutral';
}

function signalLabel(status: OpsSignalStatus): string {
  if (status === 'not-connected') return 'Not connected';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function incidentTone(status: OpsIncidentStatus): 'ok' | 'wait' | 'stop' | 'neutral' {
  if (status === 'closed' || status === 'verified') return 'ok';
  if (status === 'mitigated' || status === 'resolved') return 'wait';
  if (status === 'investigating' || status === 'triaged' || status === 'detected') return 'stop';
  return 'neutral';
}

function incidentLabel(status: OpsIncidentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function taskTone(status: OpsTaskStatus): 'accent' | 'ok' | 'wait' | 'stop' | 'neutral' {
  if (status === 'done') return 'ok';
  if (status === 'in-progress') return 'accent';
  if (status === 'waiting-approval') return 'wait';
  if (status === 'blocked') return 'stop';
  return 'neutral';
}

function taskLabel(status: OpsTaskStatus): string {
  if (status === 'in-progress') return 'In progress';
  if (status === 'waiting-approval') return 'Waiting approval';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function priorityClass(priority: OpsTaskPriority): string {
  return priority.toLowerCase();
}

function lifecycleLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function teamTypeLabel(value: string): string {
  if (value === 'shared-infrastructure') return 'Shared infrastructure';
  if (value === 'central-operations') return 'Central operations';
  return 'Product';
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function ProductPicker({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="tj-ops-picker" role="group" aria-label="Select product">
      {SAMPLE_PRODUCTS.map((product) => (
        <button
          key={product.id}
          type="button"
          aria-pressed={selectedId === product.id}
          onClick={() => onSelect(product.id)}
        >
          <strong>{product.name}</strong>
          <small>{product.type} · {healthLabel(product.health)} · {lifecycleLabel(product.lifecycle)}</small>
        </button>
      ))}
    </div>
  );
}

function TeamPicker({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="tj-ops-picker" role="group" aria-label="Select team">
      {SAMPLE_TEAMS.map((team) => (
        <button
          key={team.id}
          type="button"
          aria-pressed={selectedId === team.id}
          onClick={() => onSelect(team.id)}
        >
          <strong>{team.name}</strong>
          <small>{team.tier} tier · {team.autonomy} · {team.status}</small>
        </button>
      ))}
    </div>
  );
}

function TaskRow({ task, showProduct = false }: { task: OpsTask; showProduct?: boolean }) {
  return (
    <div className="tj-ops-task">
      <span className={cn('tj-ops-prio', priorityClass(task.priority))}>{task.priority}</span>
      <div>
        <strong>{task.title}</strong>
        <small>
          {showProduct ? `${productById(task.productId).name} · ` : ''}
          {task.owner} · Due {task.due} · {task.effort}
        </small>
        <small>Evidence: {task.evidence}</small>
        {task.blockedReason && <small>Blocked: {task.blockedReason}</small>}
        <StatusPill tone={taskTone(task.status)}>{taskLabel(task.status)}</StatusPill>
      </div>
    </div>
  );
}

function ScheduleRow({ schedule }: { schedule: (typeof SAMPLE_SCHEDULES)[number] }) {
  return (
    <div className="tj-ops-schedule-row">
      <div>
        <strong>{schedule.title}</strong>
        <small>
          {productById(schedule.productId).name} · {schedule.kind} · {schedule.cadence} · {schedule.owner}
        </small>
      </div>
      <div className="tj-ops-schedule-time">
        {schedule.next}
        <br />
        {schedule.duration}{schedule.gated ? ' · Gated' : ''}
      </div>
    </div>
  );
}

function IncidentRow({ incident }: { incident: OpsIncident }) {
  return (
    <div className="tj-ops-incident">
      <span className={cn('tj-ops-sev', incident.severity.toLowerCase())}>{incident.severity}</span>
      <div>
        <strong>{incident.title}</strong>
        <small>
          {productById(incident.productId).name} · {incident.detected} · {incident.affected}
        </small>
        <small>Root cause: {incident.rootCause}</small>
        <small>Recovery: {incident.recovery} · {incident.escalation}</small>
      </div>
      <StatusPill tone={incidentTone(incident.status)}>{incidentLabel(incident.status)}</StatusPill>
    </div>
  );
}

function SignalRow({ signal }: { signal: OpsProduct['signals'][number] }) {
  return (
    <div className="tj-ops-signal">
      <div>
        <strong>{signal.label}</strong>
        <small>{signal.source} · {signal.checked}</small>
        <small>{signal.note}</small>
      </div>
      <StatusPill tone={signalTone(signal.status)}>{signalLabel(signal.status)}</StatusPill>
    </div>
  );
}

function MemberRow({ member }: { member: ReturnType<typeof teamMembers>[number] }) {
  const tone = member.status === 'active' ? 'ok' : member.status === 'attention' ? 'wait' : 'neutral';
  return (
    <div className="tj-ops-agent">
      <div>
        <strong>{member.name}</strong>
        <small>{member.role} · {member.autonomy} · {member.current}</small>
        <div className="tj-ops-agent-tools">
          {member.tools.map((tool) => <span key={tool}>{tool}</span>)}
        </div>
      </div>
      <StatusPill tone={tone}>{member.status}</StatusPill>
    </div>
  );
}

function TeamCoverageRow({ team, onOpen }: { team: OpsTeam; onOpen: (id: string) => void }) {
  const product = team.productId ? productById(team.productId) : null;
  return (
    <button type="button" className="tj-ops-team-row" onClick={() => onOpen(team.id)}>
      <span>
        <strong>{team.name}</strong>
        <small>
          {product ? product.name : 'Shared infrastructure'} · {team.tier} tier · {teamMembers(team.id).length} agents
        </small>
      </span>
      <StatusPill tone={team.status === 'active' ? 'ok' : team.status === 'paused' ? 'wait' : 'neutral'}>
        {team.status}
      </StatusPill>
      <ChevronRight size={14} aria-hidden="true" />
    </button>
  );
}

function CentralView({
  onOpenProduct,
  onOpenTeam,
}: {
  onOpenProduct: (id: string) => void;
  onOpenTeam: (id: string) => void;
}) {
  const healthy = SAMPLE_PRODUCTS.filter((product) => product.health === 'healthy').length;
  const attention = SAMPLE_PRODUCTS.length - healthy;
  const overdue = SAMPLE_TASKS.filter((task) => task.due.startsWith('Overdue'));
  const blocked = SAMPLE_TASKS.filter((task) => task.status === 'blocked');
  const dueToday = SAMPLE_TASKS.filter((task) => task.due === 'Today' && task.status !== 'done');
  const waiting = SAMPLE_TASKS.filter((task) => task.status === 'waiting-approval');
  const openIncidents = SAMPLE_INCIDENTS.filter((incident) => incident.status !== 'closed');

  return (
    <>
      <div className="tj-ops-readouts" aria-label="Central operations summary">
        <div className="tj-ops-readout"><span>Products</span><strong>{SAMPLE_PRODUCTS.length}</strong><em>Registered with an ops profile</em></div>
        <div className="tj-ops-readout"><span>Healthy</span><strong>{healthy}</strong><em>Current healthy signal</em></div>
        <div className="tj-ops-readout"><span>Attention</span><strong>{attention}</strong><em>Degraded or incident</em></div>
        <div className="tj-ops-readout"><span>Overdue</span><strong>{overdueTaskCount()}</strong><em>Past due, not terminal</em></div>
        <div className="tj-ops-readout"><span>Blocked</span><strong>{blocked.length}</strong><em>Dependency or gate</em></div>
        <div className="tj-ops-readout"><span>Owner gates</span><strong>{waiting.length + 1}</strong><em>Waiting on owner action</em></div>
      </div>

      <div className="tj-ops-central-grid">
        <section className="tj-ops-card tj-ops-span-2" aria-labelledby="ops-portfolio-title">
          <SectionHead title="Product portfolio" action={<span className="tj-ops-muted">{SAMPLE_PRODUCTS.length} registered</span>} />
          <div className="tj-ops-product-list">
            {SAMPLE_PRODUCTS.map((product) => {
              const team = teamById(product.teamId);
              return (
                <button
                  key={product.id}
                  type="button"
                  className="tj-ops-product-row"
                  onClick={() => onOpenProduct(product.id)}
                >
                  <span className="tj-ops-product-mark" aria-hidden="true">{initials(product.name)}</span>
                  <span>
                    <strong>{product.name}</strong>
                    <small>{product.type} · {team.name}</small>
                  </span>
                  <StatusPill tone={healthTone(product.health)}>{healthLabel(product.health)}</StatusPill>
                  <span className="tj-ops-product-meta">
                    {lifecycleLabel(product.lifecycle)} · {product.activeTasks} tasks · {product.openIncidents} incidents
                  </span>
                  <span className="tj-ops-product-window">{product.nextWindow}</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-global-schedule-title">
          <SectionHead title="Global schedule" action={<span className="tj-ops-muted">Next operating events</span>} />
          {SAMPLE_SCHEDULES.slice(0, 6).map((schedule) => <ScheduleRow key={schedule.id} schedule={schedule} />)}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-dependencies-title">
          <SectionHead title="Cross-product dependencies" action={<span className="tj-ops-muted">Shared infrastructure</span>} />
          {SAMPLE_DEPENDENCIES.map((dependency) => (
            <div className="tj-ops-dep" key={dependency.id}>
              <div className="tj-ops-dep-top">
                <strong>{dependency.name}</strong>
                <StatusPill tone={signalTone(dependency.status)}>{signalLabel(dependency.status)}</StatusPill>
              </div>
              <small>
                {dependency.products.map((id) => productById(id).name).join(' · ')} · {dependency.owner}
              </small>
              <small>{dependency.note} Next window: {dependency.nextWindow}.</small>
            </div>
          ))}
        </section>

        <section className="tj-ops-card tj-ops-span-2" aria-labelledby="ops-task-coordination-title">
          <SectionHead title="Task coordination" action={<span className="tj-ops-muted">{activeTaskCount()} active · {overdueTaskCount()} overdue</span>} />
          <div className="tj-ops-task-columns">
            <div className="tj-ops-task-column">
              <h3>Overdue ({overdue.length})</h3>
              {overdue.map((task) => <TaskRow key={task.id} task={task} showProduct />)}
              {overdue.length === 0 && <p className="tj-ops-empty">No overdue task.</p>}
            </div>
            <div className="tj-ops-task-column">
              <h3>Blocked ({blocked.length})</h3>
              {blocked.map((task) => <TaskRow key={task.id} task={task} showProduct />)}
              {blocked.length === 0 && <p className="tj-ops-empty">No blocked task.</p>}
            </div>
            <div className="tj-ops-task-column">
              <h3>Due today ({dueToday.length})</h3>
              {dueToday.map((task) => <TaskRow key={task.id} task={task} showProduct />)}
              {dueToday.length === 0 && <p className="tj-ops-empty">No task due today.</p>}
            </div>
            <div className="tj-ops-task-column">
              <h3>Waiting approval ({waiting.length})</h3>
              {waiting.map((task) => <TaskRow key={task.id} task={task} showProduct />)}
              {waiting.length === 0 && <p className="tj-ops-empty">No task waiting on the owner.</p>}
            </div>
          </div>
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-allocation-title">
          <SectionHead title="Resource allocation" action={<span className="tj-ops-muted">No silent reassignment</span>} />
          <div className="tj-ops-alloc">
            {SAMPLE_ALLOCATIONS.map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
                <small>{item.note}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-teams-title">
          <SectionHead title="Team coverage" action={<span className="tj-ops-muted">{SAMPLE_TEAMS.length} teams</span>} />
          <div className="tj-ops-team-list">
            {SAMPLE_TEAMS.map((team) => <TeamCoverageRow key={team.id} team={team} onOpen={onOpenTeam} />)}
          </div>
        </section>

        <section className="tj-ops-card tj-ops-span-2" aria-labelledby="ops-incidents-title">
          <SectionHead title="Incidents and escalations" action={<span className="tj-ops-muted">{openIncidents.length} open · owner escalation on SEV1/SEV2</span>} />
          {openIncidents.map((incident) => <IncidentRow key={incident.id} incident={incident} />)}
          {openIncidents.length === 0 && <p className="tj-ops-empty">No open incident.</p>}
        </section>

        <section className="tj-ops-card tj-ops-span-2" aria-labelledby="ops-report-title">
          <SectionHead title="Consolidated report" action={<SampleBadge />} />
          <div className="tj-ops-report">
            <p className="tj-eyebrow">{SAMPLE_CENTRAL_REPORT.period} · generated {SAMPLE_CENTRAL_REPORT.generated}</p>
            <h3>Operations report</h3>
            <p>{SAMPLE_CENTRAL_REPORT.summary}</p>
            <div className="tj-ops-report-meta">
              <span>{SAMPLE_CENTRAL_REPORT.products} products</span>
              <span>{SAMPLE_CENTRAL_REPORT.openIncidents} open incidents</span>
              <span>{SAMPLE_CENTRAL_REPORT.overdue} overdue</span>
            </div>
            <ul>
              {SAMPLE_CENTRAL_REPORT.ownerDecisions.map((decision) => <li key={decision}>{decision}</li>)}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}

function ProductView({
  productId,
  onSelectProduct,
  onOpenTeam,
  onToast,
}: {
  productId: string;
  onSelectProduct: (id: string) => void;
  onOpenTeam: (id: string) => void;
  onToast: (message: string) => void;
}) {
  const product = productById(productId);
  const team = teamById(product.teamId);
  const members = teamMembers(team.id);
  const active = activeTasksForProduct(product.id);
  const incidents = incidentsForProduct(product.id);
  const schedules = schedulesForProduct(product.id);

  return (
    <>
      <ProductPicker selectedId={product.id} onSelect={onSelectProduct} />
      <p className="tj-sr-only" role="status">Showing {product.name} operations.</p>

      <div className="tj-ops-hero">
        <div>
          <p className="tj-eyebrow">{product.type} · {product.criticality} criticality</p>
          <h2>{product.name}</h2>
          <p>{product.summary}</p>
        </div>
        <div className="tj-ops-hero-meta">
          <StatusPill tone={healthTone(product.health)}>{healthLabel(product.health)}</StatusPill>
          <span className="tj-ops-chip">{lifecycleLabel(product.lifecycle)}</span>
          <span className="tj-ops-chip">{product.environment}</span>
          <span className="tj-ops-chip">{product.domain}</span>
          <span className="tj-ops-chip">Owner: {product.owner}</span>
        </div>
      </div>

      <div className="tj-ops-readouts" aria-label={`${product.name} summary`}>
        <div className="tj-ops-readout"><span>Uptime</span><strong>{product.uptimeSample}</strong><em>Sample signal</em></div>
        <div className="tj-ops-readout"><span>Error rate</span><strong>{product.errorRateSample}</strong><em>Sample signal</em></div>
        <div className="tj-ops-readout"><span>Active tasks</span><strong>{active.length}</strong><em>{product.activeTasks} planned</em></div>
        <div className="tj-ops-readout"><span>Open incidents</span><strong>{product.openIncidents}</strong><em>Owner escalation if SEV1/SEV2</em></div>
        <div className="tj-ops-readout"><span>Next window</span><strong>{product.nextWindow}</strong><em>Maintenance</em></div>
        <div className="tj-ops-readout"><span>Last deploy</span><strong>{product.lastDeploy}</strong><em>Sample record</em></div>
      </div>

      <div className="tj-ops-detail-grid">
        <section className="tj-ops-card" aria-labelledby="ops-product-team-title">
          <SectionHead
            title="Assigned team"
            action={<Button variant="quiet" onClick={() => onOpenTeam(team.id)}>Open team workspace</Button>}
          />
          <p className="tj-ops-muted">{team.name} · {team.tier} tier · {team.autonomy} · {members.length} agents</p>
          <div style={{ marginTop: 8 }}>
            {members.slice(0, 4).map((member) => <MemberRow key={member.id} member={member} />)}
          </div>
          {members.length > 4 && (
            <p className="tj-ops-muted">Showing 4 of {members.length}. Open the team workspace for the full roster.</p>
          )}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-signals-title">
          <SectionHead title="Operational status" action={<span className="tj-ops-muted">Evidence only</span>} />
          {product.signals.map((signal) => <SignalRow key={signal.label} signal={signal} />)}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-schedule-title">
          <SectionHead title="Upcoming schedule" action={<span className="tj-ops-muted">{schedules.length} events</span>} />
          {schedules.map((schedule) => <ScheduleRow key={schedule.id} schedule={schedule} />)}
          {schedules.length === 0 && <p className="tj-ops-empty">No schedule. This is a gap, not a clean state.</p>}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-tasks-title">
          <SectionHead title="Active tasks" action={<span className="tj-ops-muted">{active.length} open</span>} />
          {active.map((task) => <TaskRow key={task.id} task={task} />)}
          {active.length === 0 && <p className="tj-ops-empty">No active task.</p>}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-maintenance-title">
          <SectionHead title="Maintenance history" action={<span className="tj-ops-muted">Evidence linked</span>} />
          {product.maintenance.map((record) => (
            <div className="tj-ops-schedule-row" key={record.id}>
              <div>
                <strong>{record.summary}</strong>
                <small>{record.date} · {record.owner} · {record.result}</small>
                <small>Evidence: {record.evidence}</small>
              </div>
            </div>
          ))}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-incidents-title">
          <SectionHead title="Issues and incidents" action={<span className="tj-ops-muted">{incidents.length} records</span>} />
          {incidents.map((incident) => <IncidentRow key={incident.id} incident={incident} />)}
          {incidents.length === 0 && <p className="tj-ops-empty">No incident recorded.</p>}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-updates-title">
          <SectionHead title="Recent updates" action={<span className="tj-ops-muted">Rollback on file</span>} />
          {product.updates.map((update) => (
            <div className="tj-ops-schedule-row" key={update.id}>
              <div>
                <strong>{update.summary}</strong>
                <small>{update.date} · {update.environment} · {update.result}</small>
                <small>Rollback: {update.rollback}</small>
              </div>
            </div>
          ))}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-product-report-title">
          <SectionHead title="Product health report" action={<SampleBadge />} />
          <div className="tj-ops-report">
            <p className="tj-eyebrow">{product.report.period}</p>
            <h3>{product.name}</h3>
            <p>{product.report.coverage}. {product.report.openIncidents} open incidents; {product.report.overdueTasks} overdue tasks.</p>
            <ul>
              {product.report.decisions.map((decision) => <li key={decision}>{decision}</li>)}
            </ul>
          </div>
        </section>
      </div>

      <div className="tj-ops-foot">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={() => onToast('Sample only — no owner approval was requested.')}>
            <LockKeyhole size={14} aria-hidden="true" /> Request owner approval
          </Button>
          <Button variant="quiet" onClick={() => onToast('Sample only — no maintenance task was created.')}>
            <ClipboardList size={14} aria-hidden="true" /> Propose maintenance task
          </Button>
        </div>
        <span className="tj-ops-muted">
          <Database size={12} aria-hidden="true" /> Sample data · no monitoring connection · no product is operated
        </span>
      </div>
    </>
  );
}

function TeamView({
  teamId,
  onSelectTeam,
  onOpenProduct,
  onToast,
}: {
  teamId: string;
  onSelectTeam: (id: string) => void;
  onOpenProduct: (id: string) => void;
  onToast: (message: string) => void;
}) {
  const team = teamById(teamId);
  const product = team.productId ? productById(team.productId) : null;
  const members = teamMembers(team.id);
  const active = product ? activeTasksForProduct(product.id) : [];
  const completed = product ? completedTasksForProduct(product.id) : [];
  const incidents = product ? incidentsForProduct(product.id) : [];
  const schedules = product ? schedulesForProduct(product.id) : [];

  return (
    <>
      <TeamPicker selectedId={team.id} onSelect={onSelectTeam} />
      <p className="tj-sr-only" role="status">Showing {team.name}.</p>

      <div className="tj-ops-hero">
        <div>
          <p className="tj-eyebrow">{teamTypeLabel(team.type)} team · {team.tier} tier</p>
          <h2>{team.name}</h2>
          <p>{team.mission}</p>
        </div>
        <div className="tj-ops-hero-meta">
          <StatusPill tone={team.status === 'active' ? 'ok' : team.status === 'paused' ? 'wait' : 'neutral'}>{team.status}</StatusPill>
          <span className="tj-ops-chip">{team.autonomy}</span>
          <span className="tj-ops-chip">{members.length} agents</span>
          <span className="tj-ops-chip">Owner: {team.owner}</span>
          {product && (
            <Button variant="quiet" onClick={() => onOpenProduct(product.id)}>
              Open product operations
            </Button>
          )}
        </div>
      </div>

      <div className="tj-ops-readouts" aria-label={`${team.name} summary`}>
        <div className="tj-ops-readout"><span>Tier</span><strong>{team.tier}</strong><em>Scaled to complexity</em></div>
        <div className="tj-ops-readout"><span>Agents</span><strong>{members.length}</strong><em>Explicit responsibilities</em></div>
        <div className="tj-ops-readout"><span>Product</span><strong>{product ? product.name : 'Shared'}</strong><em>Scope</em></div>
        <div className="tj-ops-readout"><span>Autonomy</span><strong>{team.autonomy}</strong><em>Ceiling</em></div>
        <div className="tj-ops-readout"><span>Open tasks</span><strong>{active.length}</strong><em>Current assignments</em></div>
        <div className="tj-ops-readout"><span>Open incidents</span><strong>{incidents.filter((incident) => incident.status !== 'closed').length}</strong><em>Owner escalation if needed</em></div>
      </div>

      <div className="tj-ops-detail-grid">
        <section className="tj-ops-card tj-ops-span-2" aria-labelledby="ops-team-responsibilities-title">
          <SectionHead title="Responsibilities" action={<span className="tj-ops-muted">Combined roles stay explicit</span>} />
          <div className="tj-ops-role-grid">
            {team.responsibilities.map((responsibility) => (
              <div className="tj-ops-role" key={responsibility.role}>
                <strong>{responsibility.role}</strong>
                <small>{responsibility.detail}</small>
                <em>{responsibility.owner}</em>
              </div>
            ))}
          </div>
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-team-agents-title">
          <SectionHead title="Agents and tools" action={<span className="tj-ops-muted">{members.length} assigned</span>} />
          {members.map((member) => <MemberRow key={member.id} member={member} />)}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-team-assignments-title">
          <SectionHead title="Current assignments" action={<span className="tj-ops-muted">{active.length} open</span>} />
          {active.map((task) => <TaskRow key={task.id} task={task} />)}
          {active.length === 0 && <p className="tj-ops-empty">No active assignment.</p>}
          {incidents.filter((incident) => incident.status !== 'closed').map((incident) => (
            <IncidentRow key={incident.id} incident={incident} />
          ))}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-team-schedule-title">
          <SectionHead title="Schedule" action={<span className="tj-ops-muted">{schedules.length} recurring events</span>} />
          {schedules.map((schedule) => <ScheduleRow key={schedule.id} schedule={schedule} />)}
          {schedules.length === 0 && <p className="tj-ops-empty">No schedule. This is a gap.</p>}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-team-history-title">
          <SectionHead title="Task history" action={<span className="tj-ops-muted">{completed.length} completed</span>} />
          {completed.map((task) => <TaskRow key={task.id} task={task} />)}
          {completed.length === 0 && <p className="tj-ops-empty">No completed task in the sample.</p>}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-team-knowledge-title">
          <SectionHead title="Knowledge and documentation" action={<span className="tj-ops-muted">Scoped visibility</span>} />
          {team.knowledge.map((entry) => (
            <div className="tj-ops-knowledge" key={entry.title}>
              <strong>{entry.title}</strong>
              <small>{entry.kind} · {entry.owner} · {entry.updated} · {entry.visibility}</small>
            </div>
          ))}
        </section>

        <section className="tj-ops-card" aria-labelledby="ops-team-performance-title">
          <SectionHead title="Performance and quality" action={<SampleBadge />} />
          <div className="tj-ops-alloc">
            {team.performance.map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
                <small>{item.note}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="tj-ops-card tj-ops-span-2" aria-labelledby="ops-team-boundary-title">
          <SectionHead title="Team boundary" action={<ShieldCheck size={14} aria-hidden="true" />} />
          <div className="tj-ops-boundary">
            This team may perform permitted low-risk work inside its product scope. Production deploys,
            payments, external publishing, destructive database operations, permission changes, and
            actions affecting another product require owner approval. No agent can approve its own
            restricted action. The sample does not claim that any of this is live.
          </div>
        </section>
      </div>

      <div className="tj-ops-foot">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={() => onToast('Sample only — no team pause was applied.')}>
            <LockKeyhole size={14} aria-hidden="true" /> Request team pause
          </Button>
          <Button variant="quiet" onClick={() => onToast('Sample only — no knowledge entry was created.')}>
            <Wrench size={14} aria-hidden="true" /> Propose knowledge update
          </Button>
        </div>
        <span className="tj-ops-muted">
          <GitBranch size={12} aria-hidden="true" /> Sample data · no team is active · no task is running
        </span>
      </div>
    </>
  );
}

export function OperationsScreen({ onToast }: { onToast: (message: string) => void }) {
  const [view, setView] = useState<OperationsView>('central');
  const [productId, setProductId] = useState(SAMPLE_PRODUCTS[0].id);
  const [teamId, setTeamId] = useState(SAMPLE_TEAMS[0].id);

  function openProduct(id: string) {
    setProductId(id);
    setView('product');
  }

  function openTeam(id: string) {
    setTeamId(id);
    setView('team');
  }

  function handleTabKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const index = TABS.findIndex((candidate) => candidate.id === view);
    const nextIndex =
      event.key === 'ArrowRight' ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex].id;
    setView(nextTab);
    const nextButton = event.currentTarget.querySelector<HTMLButtonElement>(`#ops-tab-${nextTab}`);
    nextButton?.focus();
  }

  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Company operations · multi-product</p>
        <h1>Operations Control</h1>
        <p>
          Coordinate product teams, schedules, incidents, and evidence across every registered product.
          This workspace is a visual prototype: no product is monitored, scheduled, or maintained.
        </p>
        <div className="tj-status-strip tj-ops-status-strip">
          <span className="tj-status-item">PRODUCTS <strong>{SAMPLE_PRODUCTS.length}</strong></span>
          <span className="tj-status-item">TEAMS <strong>{SAMPLE_TEAMS.length}</strong></span>
          <span className="tj-status-item">ACTIVE TASKS <strong>{activeTaskCount()}</strong></span>
          <span className="tj-status-item">INCIDENTS <strong>{openIncidentCount()}</strong></span>
          <span className="tj-status-item">OWNER GATES <strong>2</strong></span>
        </div>
        <div className="tj-ops-head-actions">
          <Button variant="primary" onClick={() => onToast('Sample only — no product was registered.')}>
            <Activity size={14} aria-hidden="true" /> Add product
          </Button>
          <Button onClick={() => onToast('Sample only — no approval queue is connected.')}>
            <LockKeyhole size={14} aria-hidden="true" /> Owner approvals
          </Button>
          <Button variant="quiet" onClick={() => onToast('Sample only — no health check was made.')}>
            <CalendarClock size={14} aria-hidden="true" /> Refresh health
          </Button>
          <SampleBadge />
        </div>
      </div>

      <div className="tj-section">
        <div className="tj-ops-banner" role="note">
          <ShieldCheck size={16} aria-hidden="true" />
          <div>
            <strong>Prototype boundary.</strong> Every product, team, task, schedule, incident, and report
            below is sample data. No monitoring, deployment, provider, or credential integration is connected.
            The UI does not claim autonomous operations.
          </div>
        </div>

        <div className="tj-ops-tabs" role="tablist" aria-label="Operations views" onKeyDown={handleTabKey}>
          {TABS.map((candidate) => (
            <button
              key={candidate.id}
              id={`ops-tab-${candidate.id}`}
              type="button"
              role="tab"
              aria-selected={view === candidate.id}
              aria-controls={`ops-panel-${candidate.id}`}
              tabIndex={view === candidate.id ? 0 : -1}
              className={cn('tj-ops-tab', view === candidate.id && 'is-active')}
              onClick={() => setView(candidate.id)}
            >
              {candidate.label}
              <span className="tj-ops-tab-count">{candidate.count}</span>
            </button>
          ))}
        </div>

        {view === 'central' && (
          <div id="ops-panel-central" role="tabpanel" aria-labelledby="ops-tab-central" className="tj-ops-panel">
            <CentralView onOpenProduct={openProduct} onOpenTeam={openTeam} />
          </div>
        )}
        {view === 'product' && (
          <div id="ops-panel-product" role="tabpanel" aria-labelledby="ops-tab-product" className="tj-ops-panel">
            <ProductView
              productId={productId}
              onSelectProduct={setProductId}
              onOpenTeam={openTeam}
              onToast={onToast}
            />
          </div>
        )}
        {view === 'team' && (
          <div id="ops-panel-team" role="tabpanel" aria-labelledby="ops-tab-team" className="tj-ops-panel">
            <TeamView
              teamId={teamId}
              onSelectTeam={setTeamId}
              onOpenProduct={openProduct}
              onToast={onToast}
            />
          </div>
        )}

        <div className="tj-ops-foot">
          <span className="tj-ops-muted">
            <Check size={12} aria-hidden="true" /> Sample data · no backend connection · no autonomous operation
          </span>
          <span className="tj-ops-muted">
            <CircleAlert size={12} aria-hidden="true" /> Owner approval remains required for production and cross-product changes
          </span>
        </div>
      </div>
    </>
  );
}

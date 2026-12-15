import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Download, History, Monitor, RefreshCw, Smartphone, Sparkles } from 'lucide-react';
import { DesignPreview } from '../components/DesignPreview.tsx';
import type { DesignState, PreviewAccent, PreviewDensity, PreviewHero, PreviewNav, PreviewViewport } from '../components/DesignPreview.tsx';
import { DESIGN_VERSIONS } from '../redesign-data.ts';
import type { ProjectSummary } from '../redesign-data.ts';
import { designForProject } from '../design-presets.ts';
import { Button, cn } from '../components/Ui.tsx';

interface StudioScreenProps {
  projectId: string;
  projects: ProjectSummary[];
  onNavigate: (screen: 'project' | 'chats' | 'projects' | 'scheduling' | 'modules' | 'settings' | 'studio' | 'command' | 'research' | 'agents' | 'connections' | 'operations') => void;
  onToast: (message: string) => void;
}

interface Version {
  id: string;
  label: string;
  note: string;
  time: string;
  state: DesignState;
}

function initialVersions(base: Version['state']): Version[] {
  return [
    { ...DESIGN_VERSIONS[0]!, state: base },
    { ...DESIGN_VERSIONS[1]!, state: { ...base, nav: 'minimal' } },
    { ...DESIGN_VERSIONS[2]!, state: { ...base, nav: 'full' } },
  ];
}

const SECTIONS = [
  { id: 'hero', label: 'Hero', detail: 'Headline, body, actions' },
  { id: 'proof', label: 'Proof', detail: 'Three evidence figures' },
  { id: 'features', label: 'Features', detail: 'Three workflow points' },
  { id: 'cta', label: 'Closing CTA', detail: 'Private preview action' },
  { id: 'nav', label: 'Navigation', detail: 'Full or minimal' },
];

const ACCENTS: Array<{ id: PreviewAccent; label: string }> = [
  { id: 'ember', label: 'Ember' },
  { id: 'verdigris', label: 'Verdigris' },
  { id: 'graphite', label: 'Graphite' },
];

const HEROES: Array<{ id: PreviewHero; label: string }> = [
  { id: 'editorial', label: 'Editorial' },
  { id: 'split', label: 'Split' },
  { id: 'product', label: 'Product' },
];

const NAVS: Array<{ id: PreviewNav; label: string }> = [
  { id: 'full', label: 'Full' },
  { id: 'minimal', label: 'Minimal' },
];

const DENSITIES: Array<{ id: PreviewDensity; label: string }> = [
  { id: 'airy', label: 'Airy' },
  { id: 'compact', label: 'Compact' },
];

function nextHero(hero: PreviewHero): PreviewHero {
  return hero === 'editorial' ? 'split' : hero === 'split' ? 'product' : 'editorial';
}

export function StudioScreen({ projectId, projects, onNavigate, onToast }: StudioScreenProps) {
  const project = projects.find((item) => item.id === projectId) ?? projects[0]!;
  const projectDesign = useMemo(() => designForProject(project), [project]);
  const [design, setDesign] = useState<DesignState>(projectDesign);
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [activeSection, setActiveSection] = useState('hero');
  const [instruction, setInstruction] = useState('');
  const [versions, setVersions] = useState<Version[]>(() => initialVersions(projectDesign));
  const [note, setNote] = useState('Live canvas ready. Changes update this preview immediately.');
  const [previewKey, setPreviewKey] = useState(0);

  const activeLabel = useMemo(() => SECTIONS.find((section) => section.id === activeSection)?.label ?? 'Canvas', [activeSection]);
  const progress = [
    { label: 'Structure', value: 100, state: 'complete' },
    { label: 'Hero', value: 100, state: 'complete' },
    { label: 'Proof', value: design.sections.includes('proof') ? 100 : 0, state: design.sections.includes('proof') ? 'complete' : 'missing' },
    { label: 'Features', value: design.sections.includes('features') ? 100 : 0, state: design.sections.includes('features') ? 'complete' : 'missing' },
    { label: 'CTA', value: design.sections.includes('cta') ? 100 : 0, state: design.sections.includes('cta') ? 'complete' : 'missing' },
    { label: 'Mobile pass', value: 92, state: 'in-progress' },
    { label: 'Accessibility', value: 80, state: 'in-progress' },
  ];

  function applyInstruction() {
    const text = instruction.trim();
    if (!text) return;
    const lower = text.toLowerCase();
    let next = { ...design };
    let applied = '';
    if (lower.includes('simpler navigation') || lower.includes('simple navigation') || (lower.includes('navigation') && lower.includes('simpler'))) {
      next.nav = 'minimal';
      applied = 'Navigation simplified to a minimal menu.';
    } else if (lower.includes('more premium') || lower.includes('premium')) {
      next = { ...next, nav: 'minimal', density: 'airy', hero: 'editorial', accent: 'ember' };
      applied = 'Applied the premium direction: minimal navigation, editorial hero, more space, ember accent.';
    } else if (lower.includes('hero')) {
      next.hero = nextHero(next.hero);
      applied = `Hero layout changed to ${next.hero}.`;
    } else if (lower.includes('mobile')) {
      setViewport('mobile');
      applied = 'Preview switched to the mobile viewport.';
    } else if (lower.includes('remove proof') || lower.includes('hide proof')) {
      next.sections = next.sections.filter((section) => section !== 'proof');
      applied = 'Proof section removed from the current preview.';
    } else if (lower.includes('move proof') || lower.includes('proof below')) {
      next.sections = ['features', 'proof', 'cta'];
      applied = 'Proof moved below the features section.';
    } else if (lower.includes('colour') || lower.includes('color')) {
      next.accent = next.accent === 'ember' ? 'verdigris' : next.accent === 'verdigris' ? 'graphite' : 'ember';
      applied = `Accent changed to ${next.accent}.`;
    }
    if (!applied) {
      setNote('No local rule matched that instruction. In the connected product it would be sent to the verified design agent; this prototype did not change the preview.');
      onToast('No local design rule matched. Preview unchanged.');
      return;
    }
    setDesign(next);
    setVersions((current) => [{ id: `v${current.length + 1}`, label: `v${current.length + 1} · Local edit`, note: applied, time: 'Just now', state: next }, ...current]);
    setInstruction('');
    setNote(applied);
    setPreviewKey((current) => current + 1);
    onToast('Local preview updated. No backend project was changed.');
  }

  function restore(version: Version) {
    setDesign(version.state);
    setVersions((current) => [{ id: `v${current.length + 1}`, label: `v${current.length + 1} · Restored`, note: `Restored ${version.label}`, time: 'Just now', state: version.state }, ...current]);
    setNote(`Restored ${version.label}. This is a local preview change only.`);
    onToast('Local version restored. No backend project was changed.');
  }

  function reset() {
    setDesign(projectDesign);
    setViewport('desktop');
    setNote('Canvas reset to the first local version.');
    onToast('Local canvas reset. No backend project was changed.');
  }

  return (
    <div className="tj-design-layout">
      <aside className="tj-design-sidebar" aria-label="Design sections">
        <h1 style={{ fontFamily: 'var(--tj-font-display)', fontSize: 30, fontWeight: 400, lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 4 }}>Design Studio</h1>
        <p className="tj-body-copy" style={{ fontSize: 11, marginBottom: 18 }}>{project.name} · live visual construction</p>
        <p className="tj-index-label">Sections</p>
        <div className="tj-design-section-list">
          {SECTIONS.map((section) => (
            <button key={section.id} type="button" className={cn('tj-design-section-button', activeSection === section.id && 'is-active')} aria-pressed={activeSection === section.id} onClick={() => setActiveSection(section.id)}>
              <span>{section.label}</span>
              <small>{section.detail}</small>
            </button>
          ))}
        </div>
        <div style={{ marginTop: 20 }}>
          <p className="tj-index-label">Implementation</p>
          <div className="tj-build-progress" aria-label="Implementation progress">
            {progress.map((item) => (
              <div className={cn('tj-build-progress-row', `is-${item.state}`)} key={item.label}>
                <span>{item.label}</span>
                <div className="tj-build-progress-bar" aria-hidden="true"><i style={{ width: `${item.value}%` }} /></div>
                <small>{item.value}%</small>
              </div>
            ))}
          </div>
        </div>
        <div className="tj-design-history" style={{ marginTop: 20 }}>
          <p className="tj-index-label">History</p>
          <div className="tj-version-list">
            {versions.slice(0, 4).map((version) => (
              <div className="tj-version-row" key={version.id}>
                <span><strong>{version.label}</strong><small>{version.time}</small></span>
                <button type="button" onClick={() => restore(version)}>Restore</button>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <section className="tj-design-canvas-wrap" aria-label="Live design canvas">
        <div className="tj-design-toolbar">
          <div className="tj-design-toolbar-group">
            <button type="button" className="tj-back-link" onClick={() => onNavigate('project')}>
              <ArrowLeft size={13} aria-hidden="true" /> Back to project
            </button>
            <span className="tj-kicker">{project.name}</span>
            <span className="tj-tag">{activeLabel}</span>
            <span className="tj-tag">1440 / 390</span>
          </div>
          <div className="tj-design-toolbar-group">
            <div className="tj-segmented" aria-label="Preview viewport">
              <button type="button" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={12} /> Desktop</button>
              <button type="button" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={12} /> Mobile</button>
            </div>
            <Button variant="quiet" onClick={() => setPreviewKey((current) => current + 1)}><RefreshCw size={13} /> Refresh</Button>
            <Button variant="quiet" onClick={reset}><History size={13} /> Reset</Button>
          </div>
        </div>
        <div className="tj-design-canvas">
          <DesignPreview key={previewKey} state={design} viewport={viewport} projectName={project.name} />
        </div>
      </section>

      <aside className="tj-design-inspector" aria-label="Design inspector">
        <h2>Inspector</h2>
        <div className="tj-control-group">
          <span className="tj-control-label">Navigation</span>
          <div className="tj-control-options">
            {NAVS.map((option) => (
              <button key={option.id} type="button" aria-pressed={design.nav === option.id} onClick={() => setDesign((current) => ({ ...current, nav: option.id }))}>{option.label}</button>
            ))}
          </div>
        </div>
        <div className="tj-control-group">
          <span className="tj-control-label">Density</span>
          <div className="tj-control-options">
            {DENSITIES.map((option) => (
              <button key={option.id} type="button" aria-pressed={design.density === option.id} onClick={() => setDesign((current) => ({ ...current, density: option.id }))}>{option.label}</button>
            ))}
          </div>
        </div>
        <div className="tj-control-group">
          <span className="tj-control-label">Hero</span>
          <div className="tj-control-options">
            {HEROES.map((option) => (
              <button key={option.id} type="button" aria-pressed={design.hero === option.id} onClick={() => setDesign((current) => ({ ...current, hero: option.id }))}>{option.label}</button>
            ))}
          </div>
        </div>
        <div className="tj-control-group">
          <span className="tj-control-label">Accent</span>
          <div className="tj-control-options">
            {ACCENTS.map((option) => (
              <button key={option.id} type="button" aria-pressed={design.accent === option.id} onClick={() => setDesign((current) => ({ ...current, accent: option.id }))}>{option.label}</button>
            ))}
          </div>
        </div>
        <div className="tj-control-group">
          <label htmlFor="design-instruction">Natural-language edit</label>
          <div className="tj-design-instruction">
            <textarea id="design-instruction" aria-label="Design instruction" placeholder="Make the navigation simpler…" value={instruction} onChange={(event) => setInstruction(event.target.value)} />
          </div>
          <div className="tj-inline-actions" style={{ marginTop: 8 }}>
            <Button variant="primary" onClick={applyInstruction}><Sparkles size={13} /> Apply locally</Button>
          </div>
          <p className="tj-body-copy" style={{ fontSize: 9, marginTop: 6 }}>{note}</p>
        </div>
        <div className="tj-control-group">
          <span className="tj-control-label">Accessibility</span>
          <div className="tj-a11y-list">
            <div className="tj-a11y-item"><Check size={12} /><span>Focus order follows the visual layout.</span></div>
            <div className="tj-a11y-item"><Check size={12} /><span>Mobile preview keeps the primary action visible.</span></div>
            <div className="tj-a11y-item"><Check size={12} /><span>Reduced-motion preference is respected by the app shell.</span></div>
            <div className="tj-a11y-item"><Check size={12} /><span>Axe scan is required before any publish gate.</span></div>
          </div>
        </div>
        <div className="tj-control-group">
          <Button variant="quiet" onClick={() => onToast('Export is not connected in this visual prototype.')}><Download size={13} /> Export assets</Button>
        </div>
      </aside>
    </div>
  );
}

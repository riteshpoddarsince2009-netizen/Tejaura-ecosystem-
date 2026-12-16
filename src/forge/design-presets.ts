import { DEFAULT_DESIGN } from './components/DesignPreview.tsx';
import type { DesignState } from './components/DesignPreview.tsx';
import type { ProjectSummary } from './redesign-data.ts';

export function designForProject(project: ProjectSummary): DesignState {
  if (project.id === 'proj-site') {
    return {
      ...DEFAULT_DESIGN,
      eyebrow: 'TEJAURA · an operating environment',
      headline: 'Build the business, not another dashboard.',
      body: 'A calm control surface for projects, agents, schedules, and the evidence behind every decision.',
      cta: 'Open the workspace',
    };
  }
  if (project.id === 'proj-vault') {
    return {
      ...DEFAULT_DESIGN,
      accent: 'verdigris',
      eyebrow: 'MODEL VAULT · governed local intelligence',
      headline: 'Every model has a home, a role, and a boundary.',
      body: 'Register local models, verify capability truth, and keep provider access inside the owner policy.',
      cta: 'Review the vault',
    };
  }
  return {
    ...DEFAULT_DESIGN,
    eyebrow: `${project.name.toUpperCase()} · project preview`,
    headline: project.summary,
    body: project.nextAction,
  };
}

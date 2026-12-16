export type PreviewViewport = 'desktop' | 'mobile';
export type PreviewNav = 'full' | 'minimal';
export type PreviewDensity = 'airy' | 'compact';
export type PreviewAccent = 'ember' | 'verdigris' | 'graphite';
export type PreviewHero = 'editorial' | 'split' | 'product';
export type PreviewSection = 'proof' | 'features' | 'cta';

export interface DesignState {
  nav: PreviewNav;
  density: PreviewDensity;
  accent: PreviewAccent;
  hero: PreviewHero;
  sections: PreviewSection[];
  headline: string;
  body: string;
  eyebrow: string;
  cta: string;
}

export const DEFAULT_DESIGN: DesignState = {
  nav: 'full',
  density: 'airy',
  accent: 'ember',
  hero: 'editorial',
  sections: ['proof', 'features', 'cta'],
  headline: 'The narrative is strongest when the sources are visible.',
  body: 'A decision workspace for teams that need to inspect the evidence behind the answer, not another place to ask.',
  eyebrow: 'AI ATLAS · evidence-first research',
  cta: 'Open the evidence',
};

const NAV_LINKS = ['Product', 'Method', 'Evidence', 'Pricing'];

export function DesignPreview({
  state,
  viewport = 'desktop',
  projectName = 'AI ATLAS',
  compactChrome = false,
}: {
  state: DesignState;
  viewport?: PreviewViewport;
  projectName?: string;
  compactChrome?: boolean;
}) {
  return (
    <div
      className={[
        'tj-preview',
        `tj-preview-${viewport}`,
        `tj-preview-density-${state.density}`,
        `tj-preview-accent-${state.accent}`,
        compactChrome ? 'tj-preview-compact-chrome' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="tj-preview-browser">
        <span className="tj-preview-dot" />
        <span className="tj-preview-dot" />
        <span className="tj-preview-dot" />
        <span className="tj-preview-url">{projectName.toLowerCase().replace(/\s+/g, '')}.tejaura.dev</span>
      </div>

      <div className="tj-preview-page">
        <nav className={`tj-preview-nav tj-preview-nav-${state.nav}`} aria-label="Preview navigation">
          <span className="tj-preview-wordmark">{projectName}</span>
          {state.nav === 'full' ? (
            <div className="tj-preview-links">
              {NAV_LINKS.map((link) => (
                <span key={link}>{link}</span>
              ))}
            </div>
          ) : (
            <span className="tj-preview-menu">Menu</span>
          )}
          <span className="tj-preview-nav-cta">Request access</span>
        </nav>

        <header className={`tj-preview-hero tj-preview-hero-${state.hero}`}>
          <div className="tj-preview-hero-copy">
            <p className="tj-preview-eyebrow">{state.eyebrow}</p>
            <h2>{state.headline}</h2>
            <p>{state.body}</p>
            <div className="tj-preview-actions">
              <span className="tj-preview-button">{state.cta}</span>
              <span className="tj-preview-text-link">Read the method</span>
            </div>
          </div>
          <div className="tj-preview-hero-art" aria-hidden="true">
            <div className="tj-preview-art-line" />
            <div className="tj-preview-art-card">
              <span>Source 04</span>
              <strong>Primary interview</strong>
              <em>Verified · 14 Nov</em>
            </div>
            <div className="tj-preview-art-card is-second">
              <span>Claim</span>
              <strong>Teams inspect evidence</strong>
              <em>3 sources attached</em>
            </div>
          </div>
        </header>

        {state.sections.map((section) => {
          if (section === 'proof') {
            return (
              <section className="tj-preview-section tj-preview-proof" data-section="proof" key={section}>
                <p className="tj-preview-section-label">Evidence, not assertion</p>
                <div className="tj-preview-proof-grid">
                  <div><strong>7</strong><span>Primary interviews</span></div>
                  <div><strong>3</strong><span>Claims traced</span></div>
                  <div><strong>1</strong><span>Contradiction surfaced</span></div>
                </div>
              </section>
            );
          }
          if (section === 'features') {
            return (
              <section className="tj-preview-section tj-preview-features" data-section="features" key={section}>
                <p className="tj-preview-section-label">A quieter workflow</p>
                <div className="tj-preview-feature-grid">
                  <article>
                    <span>01</span>
                    <h3>Ask with context</h3>
                    <p>Bring the project, the question, and the evidence into one place.</p>
                  </article>
                  <article>
                    <span>02</span>
                    <h3>Inspect the trail</h3>
                    <p>Every claim keeps its source, timestamp, and confidence.</p>
                  </article>
                  <article>
                    <span>03</span>
                    <h3>Decide with a record</h3>
                    <p>Turn the answer into a decision that can be reviewed later.</p>
                  </article>
                </div>
              </section>
            );
          }
          return (
            <section className="tj-preview-section tj-preview-cta" data-section="cta" key={section}>
              <div>
                <p className="tj-preview-section-label">Private preview</p>
                <h3>Bring your next decision into the open.</h3>
              </div>
              <span className="tj-preview-button">Request access</span>
            </section>
          );
        })}

        <footer className="tj-preview-footer">
          <span>{projectName}</span>
          <span>Evidence-first · private preview</span>
        </footer>
      </div>
    </div>
  );
}

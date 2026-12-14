import { useState } from 'react';
import { Download, Maximize2, MousePointer2, Type } from 'lucide-react';
import { Button, CheckLine, SectionHead, StatusPill } from '../components/Ui.tsx';

interface StudioScreenProps {
  onToast: (message: string) => void;
}

const ARTBOARDS = [
  { id: 'launch-desktop', label: 'Launch / desktop', meta: '1440 · approved' },
  { id: 'launch-mobile', label: 'Launch / mobile', meta: '390 · in review' },
  { id: 'evidence-sheet', label: 'Evidence sheet', meta: '420 · draft' },
  { id: 'brand-card', label: 'Brand card', meta: '1080 · draft' },
];

export function StudioScreen({ onToast }: StudioScreenProps) {
  const [artboard, setArtboard] = useState(ARTBOARDS[0]!.id);
  const active = ARTBOARDS.find((item) => item.id === artboard) ?? ARTBOARDS[0]!;

  return (
    <>
      <div className="tj-page-head">
        <p className="tj-eyebrow">Creative workspace · AI ATLAS</p>
        <h1>Design Studio</h1>
        <p>
          Direction, artboards, and review in one canvas. The inspector exposes type, spacing, contrast, and
          the decisions that shaped the composition.
        </p>
        <div className="tj-status-strip">
          <span className="tj-status-item">ARTBOARD <strong>{active.label}</strong></span>
          <span className="tj-status-item">REVIEW <strong>Owner gate</strong></span>
          <span className="tj-status-item">A11Y <strong>0 axe violations</strong></span>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Canvas" action={<Button variant="quiet" onClick={() => onToast('Sample only — no artboard was created.')}>New artboard</Button>} />
        <div className="tj-studio-layout">
          <div className="tj-studio-index">
            <h2>Artboards</h2>
            {ARTBOARDS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`tj-artboard-row${item.id === artboard ? ' is-active' : ''}`}
                aria-pressed={item.id === artboard}
                onClick={() => setArtboard(item.id)}
              >
                {item.label}
                <small>{item.meta}</small>
              </button>
            ))}
          </div>

          <div className="tj-studio-canvas">
            <div className="tj-artboard">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span className="wordmark">TEJAURA</span>
                <StatusPill tone="ok">Direction</StatusPill>
              </div>
              <h3>The narrative is strongest when the sources are visible.</h3>
              <p>
                A decision workspace for teams that need to inspect the evidence behind the answer, not
                another place to ask.
              </p>
              <div className="tj-artboard-rule" />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span className="tj-mono" style={{ fontSize: 9, color: 'var(--tj-ink-3)' }}>ATELIER INSTRUMENT · 01</span>
                <span className="tj-mono" style={{ fontSize: 9, color: 'var(--tj-ember)' }}>OPEN THE EVIDENCE</span>
              </div>
              <div className="tj-swatches" aria-label="Palette">
                <span className="tj-swatch" style={{ background: '#f4f1ea' }} title="Paper" />
                <span className="tj-swatch" style={{ background: '#1b1a17' }} title="Graphite" />
                <span className="tj-swatch" style={{ background: '#a84a24' }} title="Ember" />
                <span className="tj-swatch" style={{ background: '#2f6b5e' }} title="Verdigris" />
                <span className="tj-swatch" style={{ background: '#8a5a12' }} title="Ochre" />
              </div>
            </div>
          </div>

          <aside className="tj-studio-inspector" aria-label="Artboard inspector">
            <h2>Inspector</h2>
            <div className="tj-inspector-row"><span>Artboard</span><code>{active.meta.split(' · ')[0]}</code></div>
            <div className="tj-inspector-row"><span>Layout</span><code>12 col</code></div>
            <div className="tj-inspector-row"><span>Gutter</span><code>24px</code></div>
            <div className="tj-inspector-row"><span>Margin</span><code>48px</code></div>
            <div className="tj-inspector-row"><span>Display</span><code>Instrument Serif</code></div>
            <div className="tj-inspector-row"><span>Body</span><code>Instrument Sans</code></div>
            <div className="tj-inspector-row"><span>Mono</span><code>IBM Plex Mono</code></div>
            <div style={{ marginTop: 14 }}>
              <CheckLine>Contrast 7.1:1</CheckLine>
              <CheckLine>Focus ring visible</CheckLine>
              <CheckLine>Reduced motion safe</CheckLine>
              <CheckLine>Touch target 44px</CheckLine>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 16, flexWrap: 'wrap' }}>
              <Button variant="quiet" onClick={() => onToast('Sample only — no asset was downloaded.')}><Download size={13} /> Export</Button>
              <Button variant="quiet" onClick={() => onToast('Sample only — preview is already at full size.')}><Maximize2 size={13} /> Full</Button>
            </div>
          </aside>
        </div>
        <div className="tj-asset-shelf" aria-label="Asset shelf">
          <span className="tj-asset"><Type size={14} /> Type</span>
          <span className="tj-asset"><MousePointer2 size={14} /> Cursor</span>
          <span className="tj-asset">Mark</span>
          <span className="tj-asset">Swatch</span>
          <span className="tj-asset">Evidence</span>
          <span className="tj-asset">Mobile</span>
        </div>
      </div>

      <div className="tj-section">
        <SectionHead title="Review notes" />
        <div className="tj-ledger">
          <div className="tj-ledger-row">
            <span className="date">NOW</span>
            <span><strong>Owner gate: direction</strong><small>Review the canvas, type, and evidence treatment.</small></span>
            <span className="owner">Owner</span>
            <span className="state"><StatusPill tone="accent">Waiting</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">1H AGO</span>
            <span><strong>Mobile composition revised</strong><small>Workstream moves below the canvas; composer stays reachable.</small></span>
            <span className="owner">Design Systems</span>
            <span className="state"><StatusPill tone="ok">Done</StatusPill></span>
          </div>
          <div className="tj-ledger-row">
            <span className="date">2H AGO</span>
            <span><strong>Contrast token corrected</strong><small>Tertiary metadata moved to 5.4:1 on paper.</small></span>
            <span className="owner">Design Systems</span>
            <span className="state"><StatusPill tone="ok">Done</StatusPill></span>
          </div>
        </div>
      </div>
    </>
  );
}

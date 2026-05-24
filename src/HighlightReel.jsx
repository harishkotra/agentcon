import { useState } from 'react';
import { useConferenceStore } from './store.js';

function StatCard({ label, value, detail }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-100">{value || 'No data yet'}</div>
      {detail ? <div className="mt-1 text-xs leading-relaxed text-slate-400">{detail}</div> : null}
    </div>
  );
}

export default function HighlightReel() {
  const [copied, setCopied] = useState(false);
  const reel = useConferenceStore((state) => state.highlightReel);
  const closeHighlightReel = useConferenceStore((state) => state.closeHighlightReel);

  if (!reel) return null;

  const copyShareText = async () => {
    try {
      await navigator.clipboard?.writeText(reel.shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 p-4 backdrop-blur-sm">
      <aside className="mx-auto flex max-h-[calc(100vh-32px)] w-full max-w-3xl flex-col rounded-md border border-slate-700 bg-slate-950 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-700 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Conference Highlight Reel</h2>
            <p className="mt-1 text-sm text-slate-400">
              {reel.eventCount} director events, {reel.storylines.length} emergent storylines.
            </p>
          </div>
          <button
            type="button"
            onClick={closeHighlightReel}
            className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 transition hover:border-slate-400"
          >
            Close
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StatCard
              label={reel.quoteCardLabel ?? 'Best quote'}
              value={reel.funniestQuote ? `"${reel.funniestQuote.text}"` : null}
              detail={
                reel.funniestQuote
                  ? `${reel.funniestQuote.speakerName}${reel.funniestQuote.generated ? ' / generated recap' : ''}`
                  : ''
              }
            />
            <StatCard
              label="Main-character booth"
              value={reel.hottestBooth?.name}
              detail={reel.hottestBooth ? `Score ${reel.hottestBooth.score}` : ''}
            />
            <StatCard
              label="Hallway drama"
              value={reel.bestDebate?.names?.join(' x ')}
              detail={reel.bestDebate?.topTopics?.length ? reel.bestDebate.topTopics.join(', ') : ''}
            />
            <StatCard
              label="Networking MVP"
              value={reel.mostSocialAgent?.name}
              detail={reel.mostSocialAgent ? `${reel.mostSocialAgent.metCount} contacts` : ''}
            />
            <StatCard
              label="Quietest booth"
              value={reel.ignoredBooth?.name}
              detail={reel.ignoredBooth ? `Score ${reel.ignoredBooth.score}` : ''}
            />
            <StatCard
              label="Model MVP"
              value={reel.topModel?.model}
              detail={reel.topModel ? reel.topModel.speakers.join(', ') : ''}
            />
          </div>

          <section className="mt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Storylines</h3>
            <div className="mt-2 space-y-2">
              {reel.storylines.length ? (
                reel.storylines.map((line) => (
                  <div key={line} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100">
                    {line}
                  </div>
                ))
              ) : (
                <div className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-400">
                  Let the simulation run longer to produce stronger storylines.
                </div>
              )}
            </div>
          </section>

          <section className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Share Text</h3>
              <button
                type="button"
                onClick={copyShareText}
                className="rounded-md border border-cyan-300/50 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-300/10"
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              readOnly
              value={reel.shareText}
              rows={7}
              className="w-full resize-none rounded-md border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-xs leading-relaxed text-slate-100 outline-none"
            />
          </section>
        </div>
      </aside>
    </div>
  );
}

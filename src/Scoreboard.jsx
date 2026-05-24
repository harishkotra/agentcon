import { useState } from 'react';
import { rankBoothMetrics } from './boothMetrics.js';
import { getModelDramaRows } from './modelPersonas.js';
import { MinimizeButton, RestorePanelButton } from './OverlayControls.jsx';
import { useConferenceStore } from './store.js';

function formatDwell(ms) {
  if (ms < 1000) return '0s';
  return `${Math.round(ms / 1000)}s`;
}

export default function Scoreboard() {
  const [minimized, setMinimized] = useState(false);
  const agents = useConferenceStore((state) => state.agents);
  const boothReps = useConferenceStore((state) => state.boothReps);
  const booths = useConferenceStore((state) => state.booths);
  const boothMetrics = useConferenceStore((state) => state.boothMetrics);
  const socialGraph = useConferenceStore((state) => state.socialGraph);
  const chatHistories = useConferenceStore((state) => state.chatHistories);

  const rankedBooths = rankBoothMetrics(booths, boothMetrics);
  const modelRows = getModelDramaRows([...agents, ...boothReps], socialGraph, chatHistories);
  const leader = rankedBooths[0];

  if (minimized) {
    return (
      <RestorePanelButton
        className="bottom-4 right-4"
        label="Leaderboard"
        detail={leader ? `${leader.name} leads with ${leader.score}` : 'No leader yet'}
        onClick={() => setMinimized(false)}
      />
    );
  }

  return (
    <section className="fixed bottom-4 right-4 z-20 w-[min(380px,calc(100vw-32px))] rounded-md border border-slate-700 bg-slate-950/88 shadow-xl backdrop-blur">
      <div className="border-b border-slate-700 px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-300">Booth Leaderboard</h2>
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <span className="truncate text-xs font-semibold text-amber-200">
              {leader ? `${leader.name} leads` : 'No leader yet'}
            </span>
            <MinimizeButton onClick={() => setMinimized(true)} />
          </div>
        </div>
      </div>

      <div className="space-y-2 px-3 py-3">
        {rankedBooths.map((booth, index) => (
          <div key={booth.id} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-100">
                  {index + 1}. {booth.name}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {booth.visits} visits / {formatDwell(booth.dwellMs)} dwell / {booth.questions} questions / {booth.sentiment} sentiment
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-sm font-bold text-cyan-100">{booth.score}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500">
                  {booth.leads} leads / {booth.conversions} conv
                </div>
              </div>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, leader?.score ? (booth.score / leader.score) * 100 : 0)}%`,
                  backgroundColor: booth.color,
                }}
              />
            </div>
          </div>
        ))}

        <div className="border-t border-slate-800 pt-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Model Drama</h3>
          <div className="mt-2 grid grid-cols-1 gap-2">
            {modelRows.slice(0, 2).map((row) => (
              <div key={row.model} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {row.label}: {row.stance}
                    </div>
                    <div className="mt-1 truncate text-[11px] text-slate-400">{row.agents.join(', ')}</div>
                  </div>
                  <div className="shrink-0 text-xs font-semibold text-cyan-100">{Math.round(row.score)}</div>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {row.questions} questions / {row.skepticalLines} skeptical lines / {row.conciseLines} concise lines
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

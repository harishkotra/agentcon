import { useEffect, useState } from 'react';
import { CHAOS_PRESETS, DIRECTOR_EVENTS, createChaosEventFromText } from './directorEvents.js';
import { MinimizeButton, RestorePanelButton } from './OverlayControls.jsx';
import { useConferenceStore } from './store.js';

function formatCountdown(ms) {
  return `${Math.max(0, Math.ceil(ms / 1000))}s`;
}

export default function ConferenceDirector() {
  const [minimized, setMinimized] = useState(false);
  const [manualEventId, setManualEventId] = useState(DIRECTOR_EVENTS[0].id);
  const [chaosText, setChaosText] = useState('');
  const [now, setNow] = useState(Date.now());
  const director = useConferenceStore((state) => state.director);
  const triggerDirectorEvent = useConferenceStore((state) => state.triggerDirectorEvent);
  const triggerRandomDirectorEvent = useConferenceStore((state) => state.triggerRandomDirectorEvent);
  const setDirectorRunning = useConferenceStore((state) => state.setDirectorRunning);
  const dismissDirectorEvent = useConferenceStore((state) => state.dismissDirectorEvent);
  const generateHighlightReel = useConferenceStore((state) => state.generateHighlightReel);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      const state = useConferenceStore.getState();
      if (state.director.activeEvent?.expiresAt <= current) {
        state.dismissDirectorEvent();
      }
      if (state.director.running && state.director.nextEventAt <= current) {
        state.triggerNextDirectorEvent();
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const activeEvent = director.activeEvent;
  const latestEvents = director.history.slice(0, 3);
  const triggerChaosText = () => {
    const event = createChaosEventFromText(chaosText);
    if (!event) return;
    triggerDirectorEvent(event, 'chaos');
    setChaosText('');
  };
  const statusText = activeEvent
    ? activeEvent.title
    : director.running
      ? `Next event in ${formatCountdown(director.nextEventAt - now)}`
      : 'Director paused';

  if (minimized) {
    return (
      <RestorePanelButton
        className="left-1/2 top-4 -translate-x-1/2"
        label="Director"
        detail={statusText}
        onClick={() => setMinimized(false)}
      />
    );
  }

  return (
    <section className="fixed left-1/2 top-4 z-20 w-[min(460px,calc(100vw-32px))] min-w-[320px] -translate-x-1/2 rounded-md border border-slate-700 bg-slate-950/88 shadow-xl backdrop-blur">
      <div className="border-b border-slate-700 px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xs font-semibold uppercase tracking-wide text-slate-300">
              Conference Director
            </h2>
            <p className="mt-0.5 truncate text-xs text-cyan-200">
              {statusText}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDirectorRunning(!director.running)}
              className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-100 transition hover:border-slate-400"
            >
              {director.running ? 'Pause' : 'Run'}
            </button>
            <MinimizeButton onClick={() => setMinimized(true)} />
          </div>
        </div>
      </div>

      <div className="space-y-2 px-3 py-3">
        {activeEvent ? (
          <button type="button" onClick={dismissDirectorEvent} className="block w-full text-left">
            <div className="rounded-md border border-cyan-900/50 bg-cyan-950/40 px-3 py-2">
              <div className="text-xs font-semibold text-cyan-100">{activeEvent.announcement}</div>
              <div className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">
                {activeEvent.topics.join(' / ')}
              </div>
            </div>
          </button>
        ) : (
          <div className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300">
            Scheduled events pull agents toward keynotes, demos, outages, and hallway moments.
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <select
            value={manualEventId}
            onChange={(event) => setManualEventId(event.target.value)}
            className="min-w-0 rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400"
          >
            {DIRECTOR_EVENTS.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => triggerDirectorEvent(manualEventId, 'manual')}
            className="rounded-md bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-300"
          >
            Trigger
          </button>
          <button
            type="button"
            onClick={triggerRandomDirectorEvent}
            className="rounded-md border border-slate-600 px-3 py-1.5 text-xs text-slate-100 transition hover:border-slate-400"
          >
            Random
          </button>
        </div>

        <div className="rounded-md border border-rose-900/40 bg-rose-950/20 p-2">
          <div className="mb-2 grid grid-cols-2 gap-2">
            {CHAOS_PRESETS.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => triggerDirectorEvent(event, 'chaos')}
                className="truncate rounded-md border border-rose-300/30 px-2 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-300/10"
              >
                {event.title}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <input
              value={chaosText}
              onChange={(event) => setChaosText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') triggerChaosText();
              }}
              placeholder="Inject chaos: ask agents about licensing"
              className="min-w-0 rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-rose-300"
            />
            <button
              type="button"
              onClick={triggerChaosText}
              className="rounded-md bg-rose-300 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-rose-200"
            >
              Inject
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 text-[11px] text-slate-500">
            {latestEvents.length
              ? latestEvents.map((event) => event.title).join(' -> ')
              : 'No events fired yet.'}
          </div>
          <button
            type="button"
            onClick={generateHighlightReel}
            className="shrink-0 rounded-md border border-amber-300/50 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/10"
          >
            Recap
          </button>
        </div>
      </div>
    </section>
  );
}

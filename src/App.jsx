import { useMemo, useState } from 'react';
import AgentSettings from './AgentSettings.jsx';
import ConferenceDirector from './ConferenceDirector.jsx';
import ConferenceMap from './ConferenceMap.jsx';
import HighlightReel from './HighlightReel.jsx';
import { MinimizeButton, RestorePanelButton } from './OverlayControls.jsx';
import Scoreboard from './Scoreboard.jsx';
import { summarizeAgentSocialMemory } from './socialGraph.js';
import { getModelPersona } from './modelPersonas.js';
import { getTargetName, useConferenceStore } from './store.js';
import { HEATMAP_TOPICS } from './topicHeatmap.js';

function StatusPanel() {
  const [minimized, setMinimized] = useState(false);
  const agents = useConferenceStore((state) => state.agents);
  const boothReps = useConferenceStore((state) => state.boothReps);
  const runtime = useConferenceStore((state) => state.agentRuntime);
  const network = useConferenceStore((state) => state.network);
  const selectAgent = useConferenceStore((state) => state.selectAgent);
  const selectedAgentId = useConferenceStore((state) => state.selectedAgentId);

  if (minimized) {
    return (
      <RestorePanelButton
        className="left-4 top-4"
        label="Agents"
        detail={`${agents.length} attendees / ${boothReps.length} reps`}
        onClick={() => setMinimized(false)}
      />
    );
  }

  return (
    <section className="fixed left-4 top-4 z-20 w-[min(390px,calc(100vw-120px))] rounded-md border border-slate-700 bg-slate-950/85 p-3 shadow-xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h1 className="truncate text-sm font-semibold text-white">Virtual AI Conference</h1>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300">
            {network.connected ? `${network.peers} peers` : 'local'}
          </span>
          <MinimizeButton onClick={() => setMinimized(true)} />
        </div>
      </div>
      <div className="space-y-1.5">
        {agents.map((agent) => (
          <button
            key={agent.id}
            type="button"
            onClick={() => selectAgent(agent.id)}
            className={`grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-md px-1 py-0.5 text-left text-xs transition hover:bg-slate-800/70 ${
              selectedAgentId === agent.id ? 'bg-slate-800 ring-1 ring-cyan-300/50' : ''
            }`}
          >
            <span className="truncate text-slate-200">{agent.name}</span>
            <span className="rounded-md bg-slate-800 px-2 py-1 text-[10px] uppercase text-cyan-100">
              {(runtime[agent.id]?.action ?? agent.current_state).replace(/_/g, ' ')}
            </span>
          </button>
        ))}
        <div className="pt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Booth reps</div>
        {boothReps.map((rep) => (
          <button
            key={rep.id}
            type="button"
            onClick={() => selectAgent(rep.id)}
            className={`grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-md px-1 py-0.5 text-left text-xs transition hover:bg-slate-800/70 ${
              selectedAgentId === rep.id ? 'bg-slate-800 ring-1 ring-emerald-300/50' : ''
            }`}
          >
            <span className="truncate text-slate-200">{rep.name}</span>
            <span className="rounded-md bg-slate-800 px-2 py-1 text-[10px] uppercase text-emerald-100">
              {(runtime[rep.id]?.action ?? rep.current_state).replace(/_/g, ' ')}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 border-t border-slate-800 pt-2">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Topic heatmap</div>
        <div className="flex flex-wrap gap-1.5">
          {HEATMAP_TOPICS.map((topic) => (
            <span
              key={topic.id}
              className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200"
            >
              <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: topic.color }} />
              {topic.label}
            </span>
          ))}
        </div>
      </div>
      {network.error ? <p className="mt-2 text-xs text-amber-200">{network.error}</p> : null}
    </section>
  );
}

function AgentDetailPanel() {
  const selectedAgentId = useConferenceStore((state) => state.selectedAgentId);
  const agents = useConferenceStore((state) => state.agents);
  const boothReps = useConferenceStore((state) => state.boothReps);
  const player = useConferenceStore((state) => state.player);
  const runtime = useConferenceStore((state) => state.agentRuntime);
  const socialGraph = useConferenceStore((state) => state.socialGraph);
  const booths = useConferenceStore((state) => state.booths);
  const objectives = useConferenceStore((state) => state.objectives);
  const clearSelectedAgent = useConferenceStore((state) => state.clearSelectedAgent);
  const participants = [...agents, ...boothReps, player];
  const agent = [...agents, ...boothReps].find((item) => item.id === selectedAgentId);

  if (!agent) return null;

  const details = runtime[agent.id] ?? {};
  const modelPersona = getModelPersona(agent.model_name);
  const targetName = getTargetName(agent.role === 'booth_rep' ? agent.booth_id : agent.target_booth);
  const position = `${agent.position.x.toFixed(1)}, ${agent.position.z.toFixed(1)}`;
  const heading = agent.role === 'booth_rep'
    ? `Manning ${targetName ?? 'assigned booth'}`
    : targetName
      ? `Heading to ${targetName}`
      : agent.current_state.replace(/_/g, ' ');
  const socialMemory = summarizeAgentSocialMemory(socialGraph, agent.id, participants, booths);
  const objective = objectives?.[agent.id];

  return (
    <aside className="fixed right-4 top-20 z-30 w-[min(390px,calc(100vw-32px))] rounded-md border border-slate-700 bg-slate-950/95 shadow-2xl backdrop-blur">
      <div className="flex items-start justify-between gap-3 border-b border-slate-700 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-white">{agent.name}</h2>
          <p className="mt-0.5 text-xs text-cyan-200">{heading}</p>
        </div>
        <button
          type="button"
          onClick={clearSelectedAgent}
          className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-200 transition hover:border-slate-400"
        >
          Close
        </button>
      </div>

      <div className="max-h-[calc(100vh-120px)] space-y-4 overflow-y-auto px-4 py-4 text-sm">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md border border-slate-800 bg-slate-900 p-2">
            <div className="text-slate-500">State</div>
            <div className="mt-1 font-semibold text-slate-100">{agent.current_state.replace(/_/g, ' ')}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900 p-2">
            <div className="text-slate-500">Position</div>
            <div className="mt-1 font-semibold text-slate-100">{position}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900 p-2">
            <div className="text-slate-500">Action</div>
            <div className="mt-1 font-semibold text-slate-100">
              {(details.action ?? 'IDLE').replace(/_/g, ' ')}
            </div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900 p-2">
            <div className="text-slate-500">Inference</div>
            <div className="mt-1 font-semibold text-slate-100">{agent.inference_type}</div>
          </div>
        </div>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Model</h3>
          <div className="mt-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
            {agent.model_name}
          </div>
          <div className="mt-2 rounded-md border border-cyan-900/50 bg-cyan-950/30 px-3 py-2 text-xs leading-relaxed text-cyan-50">
            <span className="font-semibold">{modelPersona.label}: {modelPersona.stance}. </span>
            {modelPersona.behavior}
          </div>
          <div className="mt-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-400">
            {agent.api_url}
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Profile Prompt</h3>
          <div className="mt-2 max-h-28 overflow-y-auto rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100">
            {agent.personality}
          </div>
        </section>

        {objective ? (
          <section>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Mini Objective</h3>
              <span className="text-xs font-semibold text-cyan-100">{objective.progress}%</span>
            </div>
            <div className="mt-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100">
              <div className="font-semibold text-white">{objective.title}</div>
              <div className="mt-1 text-slate-300">{objective.description}</div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-cyan-300"
                  style={{ width: `${objective.progress}%` }}
                />
              </div>
              {objective.evidence?.length ? (
                <div className="mt-2 text-slate-400">{objective.evidence[0]}</div>
              ) : null}
            </div>
          </section>
        ) : null}

        {socialMemory ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Social Memory</h3>
            <div className="mt-2 space-y-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100">
              <div>
                <span className="text-slate-500">Met: </span>
                {socialMemory.met.length ? socialMemory.met.join(', ') : 'No one yet'}
              </div>
              <div>
                <span className="text-slate-500">Liked: </span>
                {socialMemory.liked.length ? socialMemory.liked.join(', ') : 'No strong signal yet'}
              </div>
              <div>
                <span className="text-slate-500">Topics: </span>
                {socialMemory.topics.length ? socialMemory.topics.join(', ') : 'Still forming'}
              </div>
              <div>
                <span className="text-slate-500">Convinced by: </span>
                {socialMemory.convincedBooths.length
                  ? socialMemory.convincedBooths.map((booth) => booth.name).join(', ')
                  : 'No booth yet'}
              </div>
            </div>
          </section>
        ) : null}

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Latest Thought</h3>
          <div className="mt-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100">
            {details.thought || 'No thought yet.'}
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Latest Speech</h3>
          <div className="mt-2 rounded-md border border-cyan-900/60 bg-cyan-950/40 px-3 py-2 text-xs leading-relaxed text-cyan-50">
            {details.dialogue || 'No speech yet.'}
          </div>
        </section>
      </div>
    </aside>
  );
}

function TranscriptPanel() {
  const [minimized, setMinimized] = useState(false);
  const [draft, setDraft] = useState('');
  const player = useConferenceStore((state) => state.player);
  const activeConversations = useConferenceStore((state) => state.activeConversations);
  const chatHistories = useConferenceStore((state) => state.chatHistories);
  const addChatMessage = useConferenceStore((state) => state.addChatMessage);

  const humanConversation = useMemo(
    () =>
      Object.values(activeConversations).find((conversation) =>
        conversation.participants.includes(player.id),
      ),
    [activeConversations, player.id],
  );

  const threadId = humanConversation?.id ?? 'conference';
  const messages = (chatHistories[threadId] ?? chatHistories.conference ?? []).slice(-8);

  const submit = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !humanConversation) return;
    addChatMessage(humanConversation.id, {
      speakerId: player.id,
      speakerName: player.name,
      type: 'human',
      text,
    });
    setDraft('');
  };

  if (minimized) {
    return (
      <RestorePanelButton
        className="bottom-4 left-4"
        label={humanConversation ? 'Human Chat' : 'Transcript'}
        detail={`${messages.length} recent messages`}
        onClick={() => setMinimized(false)}
      />
    );
  }

  return (
    <section className="fixed bottom-4 left-4 z-20 w-[min(420px,calc(100vw-32px))] rounded-md border border-slate-700 bg-slate-950/85 shadow-xl backdrop-blur">
      <div className="border-b border-slate-700 px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
            {humanConversation ? 'Human Conversation' : 'Live Transcript'}
          </h2>
          <MinimizeButton onClick={() => setMinimized(true)} />
        </div>
      </div>
      <div className="max-h-56 space-y-2 overflow-y-auto px-3 py-3">
        {messages.length ? (
          messages.map((message) => (
            <div key={message.id} className="text-xs leading-relaxed">
              <span className="font-semibold text-cyan-200">{message.speakerName}: </span>
              <span className="text-slate-100">{message.text}</span>
            </div>
          ))
        ) : (
          <div className="text-xs text-slate-400">No messages yet.</div>
        )}
      </div>
      {humanConversation ? (
        <form onSubmit={submit} className="flex gap-2 border-t border-slate-700 p-3">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            placeholder="Reply"
          />
          <button
            type="submit"
            className="rounded-md bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
          >
            Send
          </button>
        </form>
      ) : null}
    </section>
  );
}

function ProjectAttribution() {
  return (
    <div className="fixed bottom-4 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-md border border-slate-700 bg-slate-950/82 px-3 py-2 text-[11px] font-medium text-slate-300 shadow-xl backdrop-blur md:flex">
      <span>
        Built By{' '}
        <a
          href="https://harishkotra.me"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-cyan-200 transition hover:text-cyan-100"
        >
          Harish Kotra
        </a>
      </span>
      <span className="text-slate-600">/</span>
      <a
        href="https://dailybuild.xyz"
        target="_blank"
        rel="noreferrer"
        className="font-semibold text-amber-200 transition hover:text-amber-100"
      >
        Checkout my other builds
      </a>
    </div>
  );
}

export default function App() {
  return (
    <main className="relative h-full w-full overflow-hidden bg-slate-950">
      <ConferenceMap />
      <StatusPanel />
      <ConferenceDirector />
      <TranscriptPanel />
      <Scoreboard />
      <AgentDetailPanel />
      <AgentSettings />
      <HighlightReel />
      <ProjectAttribution />
    </main>
  );
}

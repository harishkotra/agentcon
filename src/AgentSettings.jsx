import { useMemo, useState } from 'react';
import {
  BOOTHS,
  LOCAL_LM_STUDIO_MODELS,
  VENUE_ZONES,
  getTargetName,
  useConferenceStore,
} from './store.js';

const ATTENDEE_STATE_OPTIONS = [
  'IDLE',
  'MOVING_TO_BOOTH',
  'MOVING_TO_LOUNGE',
  'MOVING_TO_ZONE',
  'WATCHING_STAGE',
  'TAKING_SELFIE',
  'BROWSING_BOOTH',
  'CONVERSATION_EVENT',
];

const REP_STATE_OPTIONS = ['MANNING_BOOTH', 'BOOTH_CONVERSATION'];

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function TextInput(props) {
  return (
    <input
      {...props}
      className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none transition focus:border-cyan-400"
    />
  );
}

function SelectInput(props) {
  return (
    <select
      {...props}
      className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none transition focus:border-cyan-400"
    />
  );
}

function ModelInput({ value, onChange }) {
  return (
    <>
      <TextInput
        list="local-lm-studio-models"
        value={value}
        placeholder="nvidia/nemotron-3-nano-4b"
        onChange={onChange}
      />
      <datalist id="local-lm-studio-models">
        {LOCAL_LM_STUDIO_MODELS.map((model) => (
          <option key={model} value={model} />
        ))}
      </datalist>
    </>
  );
}

function InferenceFields({ profile, updateProfile }) {
  return (
    <>
      <Field label="Inference Type">
        <SelectInput
          value={profile.inference_type}
          onChange={(event) => updateProfile({ inference_type: event.target.value })}
        >
          <option value="local">local</option>
          <option value="remote">remote</option>
        </SelectInput>
      </Field>
      <Field label="API URL">
        <TextInput
          value={profile.api_url}
          placeholder="http://localhost:1234/v1"
          onChange={(event) => updateProfile({ api_url: event.target.value })}
        />
      </Field>
      <Field label="Model Name">
        <ModelInput
          value={profile.model_name}
          onChange={(event) => updateProfile({ model_name: event.target.value })}
        />
      </Field>
      <Field label="API Key">
        <TextInput
          type="password"
          value={profile.api_key}
          placeholder="optional for LM Studio/Ollama"
          onChange={(event) => updateProfile({ api_key: event.target.value })}
        />
      </Field>
    </>
  );
}

export default function AgentSettings() {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState('attendees');
  const [selectedId, setSelectedId] = useState('agent_1');
  const [selectedRepId, setSelectedRepId] = useState('rep_ai_1');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState('');

  const agents = useConferenceStore((state) => state.agents);
  const boothReps = useConferenceStore((state) => state.boothReps);
  const updateAgentProfile = useConferenceStore((state) => state.updateAgentProfile);
  const updateBoothRepProfile = useConferenceStore((state) => state.updateBoothRepProfile);

  const selectedAgent = agents.find((agent) => agent.id === selectedId) ?? agents[0];
  const selectedRep = boothReps.find((rep) => rep.id === selectedRepId) ?? boothReps[0];
  const configJson = useMemo(() => JSON.stringify({ agents }, null, 2), [agents]);

  const updateSelectedAgent = (patch) => {
    if (!selectedAgent) return;
    updateAgentProfile(selectedAgent.id, patch);
  };

  const updateSelectedRep = (patch) => {
    if (!selectedRep) return;
    updateBoothRepProfile(selectedRep.id, patch);
  };

  const applyJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft || configJson);
      if (!Array.isArray(parsed.agents) || parsed.agents.length !== 5) {
        throw new Error('JSON must contain exactly 5 agents.');
      }
      parsed.agents.forEach((incoming, index) => {
        const target = agents[index];
        if (!target) return;
        updateAgentProfile(target.id, {
          name: incoming.name,
          personality: incoming.personality,
          inference_type: incoming.inference_type,
          api_url: incoming.api_url,
          model_name: incoming.model_name,
          api_key: incoming.api_key,
          current_state: incoming.current_state,
          position: incoming.position,
          target_booth: incoming.target_booth,
        });
      });
      setJsonError('');
    } catch (error) {
      setJsonError(error.message);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 top-4 z-30 rounded-md border border-cyan-300/40 bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg transition hover:bg-cyan-300"
      >
        Settings
      </button>

      {open ? (
        <div className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-sm" onClick={() => setOpen(false)} />
      ) : null}

      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-[580px] flex-col border-l border-slate-700 bg-slate-900 shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Agent Configuration</h2>
            <p className="text-sm text-slate-400">Roaming attendees plus booth-specific representatives.</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 transition hover:border-slate-400"
          >
            Close
          </button>
        </div>

        <div className="border-b border-slate-700 px-3 pt-3">
          <div className="mb-3 grid grid-cols-2 gap-2 rounded-md bg-slate-950 p-1">
            {[
              ['attendees', 'Attendees'],
              ['reps', 'Booth Reps'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setSection(value)}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition ${
                  section === value ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {section === 'attendees' ? (
            <div className="flex">
              {agents.map((agent, index) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => setSelectedId(agent.id)}
                  className={`min-w-0 flex-1 rounded-t-md px-2 py-2 text-xs font-semibold transition ${
                    selectedAgent?.id === agent.id
                      ? 'bg-slate-800 text-cyan-200'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  Agent {index + 1}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex">
              {boothReps.map((rep, index) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setSelectedRepId(rep.id)}
                  className={`min-w-0 flex-1 rounded-t-md px-2 py-2 text-xs font-semibold transition ${
                    selectedRep?.id === rep.id
                      ? 'bg-slate-800 text-emerald-200'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  Rep {index + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        {section === 'attendees' && selectedAgent ? (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name">
                <TextInput
                  value={selectedAgent.name}
                  onChange={(event) => updateSelectedAgent({ name: event.target.value })}
                />
              </Field>
              <InferenceFields profile={selectedAgent} updateProfile={updateSelectedAgent} />
              <Field label="Current State">
                <SelectInput
                  value={selectedAgent.current_state}
                  onChange={(event) => updateSelectedAgent({ current_state: event.target.value })}
                >
                  {ATTENDEE_STATE_OPTIONS.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Target Zone">
                <SelectInput
                  value={selectedAgent.target_booth ?? ''}
                  onChange={(event) =>
                    updateSelectedAgent({ target_booth: event.target.value || null })
                  }
                >
                  <option value="">none</option>
                  {VENUE_ZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                  {BOOTHS.map((booth) => (
                    <option key={booth.id} value={booth.id}>
                      {booth.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Position X">
                <TextInput
                  type="number"
                  step="0.1"
                  value={selectedAgent.position.x}
                  onChange={(event) =>
                    updateSelectedAgent({
                      position: { ...selectedAgent.position, x: Number(event.target.value) },
                    })
                  }
                />
              </Field>
              <Field label="Position Z">
                <TextInput
                  type="number"
                  step="0.1"
                  value={selectedAgent.position.z}
                  onChange={(event) =>
                    updateSelectedAgent({
                      position: { ...selectedAgent.position, z: Number(event.target.value) },
                    })
                  }
                />
              </Field>
            </div>

            <Field label="Personality Prompt">
              <textarea
                value={selectedAgent.personality}
                onChange={(event) => updateSelectedAgent({ personality: event.target.value })}
                rows={5}
                className="w-full resize-y rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm leading-relaxed text-white outline-none transition focus:border-cyan-400"
              />
            </Field>

            <div className="border-t border-slate-700 pt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Exact JSON Schema
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setJsonDraft(configJson);
                    setJsonError('');
                  }}
                  className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-200 transition hover:border-slate-400"
                >
                  Load Current
                </button>
              </div>
              <textarea
                value={jsonDraft || configJson}
                onChange={(event) => setJsonDraft(event.target.value)}
                rows={12}
                spellCheck={false}
                className="w-full resize-y rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs leading-relaxed text-slate-100 outline-none transition focus:border-cyan-400"
              />
              <div className="mt-3 flex items-center justify-between">
                <p className="text-xs text-rose-300">{jsonError}</p>
                <button
                  type="button"
                  onClick={applyJson}
                  className="rounded-md bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
                >
                  Apply JSON
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {section === 'reps' && selectedRep ? (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name">
                <TextInput
                  value={selectedRep.name}
                  onChange={(event) => updateSelectedRep({ name: event.target.value })}
                />
              </Field>
              <Field label="Assigned Booth">
                <TextInput value={getTargetName(selectedRep.booth_id) ?? selectedRep.booth_id} readOnly />
              </Field>
              <InferenceFields profile={selectedRep} updateProfile={updateSelectedRep} />
              <Field label="Current State">
                <SelectInput
                  value={selectedRep.current_state}
                  onChange={(event) => updateSelectedRep({ current_state: event.target.value })}
                >
                  {REP_STATE_OPTIONS.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Position X">
                <TextInput
                  type="number"
                  step="0.1"
                  value={selectedRep.position.x}
                  onChange={(event) =>
                    updateSelectedRep({
                      position: { ...selectedRep.position, x: Number(event.target.value) },
                    })
                  }
                />
              </Field>
              <Field label="Position Z">
                <TextInput
                  type="number"
                  step="0.1"
                  value={selectedRep.position.z}
                  onChange={(event) =>
                    updateSelectedRep({
                      position: { ...selectedRep.position, z: Number(event.target.value) },
                    })
                  }
                />
              </Field>
            </div>

            <Field label="Booth Rep Personality Prompt">
              <textarea
                value={selectedRep.personality}
                onChange={(event) => updateSelectedRep({ personality: event.target.value })}
                rows={6}
                className="w-full resize-y rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm leading-relaxed text-white outline-none transition focus:border-cyan-400"
              />
            </Field>
          </div>
        ) : null}
      </aside>
    </>
  );
}

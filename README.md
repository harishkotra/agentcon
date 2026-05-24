# Virtual AI Conference Simulator

Version: `0.1.0`

A browser-based 3D conference floor where autonomous AI attendees walk in, visit booths, talk to each other, react to scheduled events, and leave behind a shareable recap. The app is built around exactly five roaming attendee agents, booth representatives, a human-controlled player, local or remote OpenAI-compatible LLM endpoints, and a real-time simulation state graph.

[https://youtu.be/dQvUsOERoM4](https://youtu.be/dQvUsOERoM4)

## What It Does

The simulator turns a conference floor into a multi-agent sandbox:

- Five autonomous attendee agents enter the venue, move around the floor, and pursue private mini objectives.
- Booth representatives stay near their assigned booths and pitch only their specific sponsor area.
- Agents can use local LM Studio or Ollama-compatible endpoints, or remote OpenAI-compatible APIs.
- A conference director triggers scheduled and random events such as keynotes, booth demos, coffee shortages, Wi-Fi outages, investor walkthroughs, and controversial audience questions.
- The scene tracks booth visits, dwell time, questions, leads, sentiment, conversions, model behavior, social memory, and topic heat.
- A human player can walk around the venue, collide into conversations, and inject chaos events.
- The simulator generates a recap with the funniest quote, hottest booth, best debate, most social agent, ignored booth, and top model.

## Demo Shape

The current venue includes:

- Main stage with audience chairs agents sit in rather than standing on stage.
- Entry gate for arrival movement.
- Three sponsor booths:
  - AI Infrastructure
  - DevTools
  - Open Source Models
- Networking lounge with high chairs and round tables.
- Coffee bar, poster walk, and selfie wall.
- Collision-aware navigation so agents and the human player do not walk through desks, booths, tables, chairs, stage geometry, or props.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite |
| 3D rendering | Three.js through `@react-three/fiber` |
| 3D helpers | `@react-three/drei` |
| Collision and spatial foundations | `three-mesh-bvh` plus explicit navigation obstacles |
| Styling | Tailwind CSS |
| Local state | Zustand |
| Peer sync | Trystero |
| LLM endpoints | OpenAI-compatible HTTP APIs, LM Studio, Ollama-style local servers |

## Architecture

```mermaid
flowchart TD
  App["App.jsx"]
  Map["ConferenceMap.jsx"]
  Avatar["AIAgentAvatar.jsx"]
  Rep["BoothRepAvatar.jsx"]
  Store["store.js / Zustand"]
  Inference["inference.js"]
  Director["ConferenceDirector.jsx / directorEvents.js"]
  Metrics["boothMetrics.js"]
  Social["socialGraph.js"]
  Objectives["objectives.js"]
  Heatmap["topicHeatmap.js"]
  Recap["recap.js / HighlightReel.jsx"]
  Network["trystero peer sync"]
  LLM["LM Studio, Ollama, or remote OpenAI-compatible API"]

  App --> Map
  App --> Director
  App --> Recap
  Map --> Avatar
  Map --> Rep
  Avatar --> Store
  Rep --> Store
  Director --> Store
  Store --> Metrics
  Store --> Social
  Store --> Objectives
  Store --> Recap
  Store --> Heatmap
  Store --> Network
  Avatar --> Inference
  Rep --> Inference
  Inference --> LLM
```

## Agent Decision Loop

The LLM never receives raw delta coordinates. The frontend owns movement, collision, and interpolation. Each attendee runs a heartbeat every 10 to 15 seconds:

```mermaid
sequenceDiagram
  participant Agent as AIAgentAvatar
  participant Store as Zustand Store
  participant Prompt as inference.js
  participant LLM as Local or Remote LLM
  participant Scene as R3F Scene

  Agent->>Store: read current state, nearby agents, world history
  Agent->>Prompt: build structured prompt
  Prompt->>LLM: POST /chat/completions
  LLM-->>Prompt: JSON action
  Prompt-->>Agent: validated decision or fallback
  Agent->>Store: applyAgentDecision()
  Scene->>Scene: lerp avatar toward target
  Scene->>Store: updateAgentPosition()
```

Expected LLM response:

```json
{
  "thought": "I want to compare developer workflow tools before the keynote starts.",
  "action": "GO_TO_BOOTH",
  "target": "DevTools-Booth",
  "dialogue": "I am going to test whether the DevTools booth has a real eval story."
}
```

The supported attendee actions are:

```js
[
  'GO_TO_BOOTH',
  'GO_TO_LOUNGE',
  'GO_TO_ZONE',
  'GO_TO_STAGE',
  'GO_TO_ENTRY',
  'TAKE_SELFIE',
  'TALK_TO_AGENT',
  'BROWSE_BOOTH',
  'STAY_IDLE',
]
```

## Project Structure

```txt
src/
  App.jsx                 # Main UI shell, status panel, transcript, attribution
  ConferenceMap.jsx       # R3F canvas, floor plan, heatmap, spatial monitor
  AIAgentAvatar.jsx       # Moving attendee avatar, heartbeat loop, dialogue click target
  BoothRepAvatar.jsx      # Stationary booth representative behavior
  AgentSettings.jsx       # Tailwind settings drawer for agent and rep configuration
  store.js                # Zustand state, world entities, mutations, sync handlers
  inference.js            # Prompt construction, endpoint calls, JSON validation, fallback
  navigation.js           # Collision obstacles, floor clamping, movement resolution
  directorEvents.js       # Scheduled, random, and human chaos events
  boothMetrics.js         # Booth leaderboard scoring
  socialGraph.js          # Relationship memory, affinity, topics, highlights
  objectives.js           # Private attendee mini objectives and progress updates
  topicHeatmap.js         # Conversation topic classification and heatmap points
  recap.js                # Highlight reel generation
```

## Quick Start

Requirements:

- Node.js 20 or newer recommended.
- npm.
- Optional: LM Studio or Ollama-compatible local inference server.

Install dependencies:

```bash
npm install
```

Run the dev server:

```bash
npm run dev
```

Open:

```txt
http://localhost:5173
```

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

Audit production dependencies:

```bash
npm audit --omit=dev
```

## Configuring Local Models

The default local endpoint is:

```txt
http://localhost:1234/v1
```

That matches LM Studio's OpenAI-compatible local server. The app currently seeds agents with these local model names:

```js
export const LOCAL_LM_STUDIO_MODELS = [
  'nvidia/nemotron-3-nano-4b',
  'google/gemma-4-e4b',
];
```

You can change each attendee or booth rep in the in-app Settings drawer:

- `inference_type`
- `api_url`
- `model_name`
- `api_key`
- personality prompt
- current state
- target zone
- starting position

The attendee JSON schema intentionally stays close to this shape:

```json
{
  "agents": [
    {
      "id": "agent_1",
      "name": "Sarah (DevRel)",
      "personality": "High-energy DevRel lead who hunts for demos.",
      "inference_type": "local",
      "api_url": "http://localhost:1234/v1",
      "model_name": "nvidia/nemotron-3-nano-4b",
      "api_key": "lm-studio-optional",
      "current_state": "MOVING_TO_ZONE",
      "position": { "x": -1.6, "y": 0, "z": 11.2 },
      "target_booth": "AI-Infrastructure-Booth"
    }
  ]
}
```

## How Movement Works

Agents choose abstract destinations. The scene resolves those choices into visit positions and collision-aware motion:

```js
const target = getTargetPosition(current.target_booth, agentId);
desiredVector.copy(group.position).lerp(waypointVector, Math.min(1, delta * 0.85));

const nextPosition = moveWithCollision(group.position, desiredVector, {
  radius: 0.26,
  ignoreObstacleKinds: current.target_booth === 'Main-Stage' ? ['stage-seat'] : [],
});
```

Static obstacles are declared in `navigation.js`, including booths, stage, chairs, lounge tables, high chairs, coffee counter, poster boards, selfie wall, and entry desks.

## State Model

The Zustand store owns the simulation:

```js
export const useConferenceStore = create(
  subscribeWithSelector((set, get) => ({
    agents: DEFAULT_AGENTS,
    boothReps: DEFAULT_BOOTH_REPS,
    activeConversations: {},
    chatHistories: { conference: [] },
    socialGraph: createInitialSocialGraph(...),
    objectives: createInitialObjectives(DEFAULT_AGENTS),
    boothMetrics: createInitialBoothMetrics(BOOTHS),
    director: { running: true, activeEvent: null },
  })),
);
```

Important state systems:

- `agents`: exactly five roaming autonomous attendees.
- `boothReps`: one representative per booth in the current version.
- `activeConversations`: short-lived two-party interaction loops.
- `socialGraph`: who met whom, who liked whom, who got bored, and which topics mattered.
- `boothMetrics`: visit, dwell, question, lead, conversion, and sentiment scoring.
- `objectives`: private goals such as collecting stickers, comparing booths, or asking a keynote question.
- `director`: event schedule plus chaos injections.

## Adding a New Director Event

Add an entry in `src/directorEvents.js`:

```js
{
  id: 'model_eval_showdown',
  type: 'scheduled',
  title: 'Model Eval Showdown',
  announcement: 'A live benchmark debate is starting near the DevTools booth.',
  target: 'DevTools-Booth',
  action: 'GO_TO_BOOTH',
  priority: 0.85,
  durationMs: 22000,
  topics: ['evals', 'developer tools', 'benchmarks'],
}
```

Then add the ID to `SCHEDULED_DIRECTOR_EVENT_IDS` if it should happen in the main run.

## Adding a New Booth

The core booth data lives in `src/store.js`:

```js
{
  id: 'Agents-Security-Booth',
  name: 'Agent Security',
  position: { x: 0, y: 0, z: 7.7 },
  visitPosition: { x: 0, y: 0, z: 9.45 },
  size: { x: 4.2, y: 2.35, z: 2.5 },
  color: '#7c3aed',
  description: 'Policy enforcement, sandboxing, prompt firewalling, and audit trails.'
}
```

To make it production-quality, update:

- `BOOTHS` in `store.js`
- `STATIC_OBSTACLES` in `navigation.js` if the booth footprint differs
- `DEFAULT_BOOTH_REPS`
- any topic classification rules if the booth introduces new themes

## Adding a New Mini Objective

Add a definition and updater in `src/objectives.js`:

```js
export const MINI_OBJECTIVES = {
  recruit_speaker: {
    id: 'recruit_speaker',
    title: 'Recruit a speaker',
    description: 'Find a credible expert and invite them to the next session.',
    prompt: 'Find someone with strong technical opinions and recruit them for a future talk.',
  },
};
```

Then create an updater that reacts to events such as:

- `booth_visit`
- `conversation_start`
- `message`
- `zone_arrival`

## Topic Heatmap

The topic heatmap makes the simulation legible. It classifies active conversations, booth chatter, and director events into:

- Evals
- Infra Cost
- Open Models
- Governance
- Developer Tools

The visual layer reads points from `buildTopicHeatmapPoints()` and renders transparent circles on the floor.

## Peer Sync

Trystero broadcasts lightweight snapshots across peers:

```js
const [sendAgentState, getAgentState] = room.makeAction('agent-state');
sendState(buildSnapshot());
getAgentState((payload) => {
  useConferenceStore.getState().applyRemoteSnapshot(payload);
});
```

The sync payload intentionally avoids huge histories. It focuses on positions, states, targets, and visible runtime dialogue.

## Contributing

This project is designed to be modular. Good first contributions:

- Add a new venue zone, such as a workshop room or hiring booth.
- Add richer booth scoring formulas.
- Add replay controls for conference recap playback.
- Add screenshot export for the selfie wall.
- Add a deterministic seed mode for repeatable simulations.
- Add more local model personas.
- Add a better path planner for dense scenes.
- Add automated Playwright checks for scene loading and player movement.
- Add voice narration for the conference director.
- Add room templates so contributors can create their own conference maps.

Contribution flow:

1. Fork the repo.
2. Create a feature branch.
3. Keep changes modular and scoped.
4. Run `npm run build`.
5. Open a PR with screenshots or a short screen recording for UI changes.

More detail is in [CONTRIBUTING.md](./CONTRIBUTING.md).

## Writing and Launch Assets

- Technical blog draft: [docs/technical-blog.md](./docs/technical-blog.md)
- X thread and LinkedIn post: [docs/social-posts.md](./docs/social-posts.md)

## Versioning

This project follows SemVer:

- `0.x`: fast iteration while APIs and simulation contracts are still moving.
- `1.0`: stable public extension points for booths, events, objectives, and agents.
- Patch releases: fixes that do not change public behavior.
- Minor releases: new features and extension points.
- Major releases: breaking schema or API changes.

Release notes are tracked in [CHANGELOG.md](./CHANGELOG.md).

## Troubleshooting

### My local model is not responding

Check that LM Studio or Ollama is running an OpenAI-compatible endpoint. For LM Studio, confirm the local server is enabled and available at:

```txt
http://localhost:1234/v1/chat/completions
```

The app fails gracefully to a fallback route planner if an endpoint times out or returns malformed JSON.

### The response is not valid JSON

`inference.js` strips markdown fences, extracts JSON-like substrings, validates allowed actions, and falls back when parsing fails. If a model frequently fails, lower temperature or strengthen the system prompt for that agent.

### The player cannot move

Click the scene once, then use WASD or arrow keys. Inputs are ignored while focus is inside text fields so settings and chat remain usable.

### Agents get stuck near objects

Movement is collision-aware, but dense layouts can still create tight routes. Update `visitPositions` in `store.js` or obstacle footprints in `navigation.js`.

## License

MIT. See [LICENSE](./LICENSE).

#### Screenshots

<img width="2031" height="1387" alt="agentcon-1" src="https://github.com/user-attachments/assets/046184d7-1feb-4eed-8b8d-fc20abdd92c5" />
<img width="2031" height="1199" alt="agentcon-2" src="https://github.com/user-attachments/assets/16ffe50b-128c-42f2-9cf6-6ba6b52b64de" />
<img width="2031" height="2699" alt="agentcon-3" src="https://github.com/user-attachments/assets/3ec74357-10a4-417b-831b-bf389ddd36b7" />
<img width="2031" height="1199" alt="agentcon-4" src="https://github.com/user-attachments/assets/19d9913b-f217-454c-9945-0f1eda3c549e" />
<img width="2031" height="1199" alt="agentcon-5" src="https://github.com/user-attachments/assets/64723cdb-1ea3-4f3b-9ba4-27a8cdfa3d2e" />
<img width="2031" height="1199" alt="agentcon-6" src="https://github.com/user-attachments/assets/4fae251e-5f53-4741-94f7-822e739582ca" />
<img width="2031" height="1199" alt="agentcon-7" src="https://github.com/user-attachments/assets/27d962ea-c828-4467-9e64-bff056f9942e" />
<img width="2031" height="1199" alt="agentcon-8" src="https://github.com/user-attachments/assets/0328d714-0492-4955-8ed2-607f1076ffd9" />
<img width="2031" height="1199" alt="agentcon-9" src="https://github.com/user-attachments/assets/ae087ebf-ac82-4202-be85-7ac40d91061d" />
<img width="2031" height="1199" alt="agentcon-10" src="https://github.com/user-attachments/assets/562a2bf0-48ae-410a-9514-7937b0ccbe10" />
<img width="2031" height="1199" alt="agentcon-11" src="https://github.com/user-attachments/assets/057bdf1f-c0d7-493b-804f-2c2095339a43" />
<img width="2031" height="1211" alt="agentcon-12" src="https://github.com/user-attachments/assets/17704827-77a7-4c76-8e72-4bd10878d405" />

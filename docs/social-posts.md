# Social Posts

Built By [Harish Kotra](https://harishkotra.me) / [Checkout my other builds](https://dailybuild.xyz)

## X Thread

1/2

I built a 3D Virtual AI Conference Simulator where local LLM agents walk around a conference floor, visit booths, talk to each other, react to events, and generate a recap. React + Three.js + Zustand + Trystero + LM Studio/Ollama-compatible APIs.

2/2

The fun part: agents have model-specific personalities, private goals, social memory, booth conversion scoring, chaos events, and topic heatmaps. It feels less like a chatbot demo and more like watching a tiny AI conference unfold.

## LinkedIn Post

I built a 3D Virtual AI Conference Simulator as an experiment in multi-agent UX beyond chat.

The idea is simple: instead of asking an AI model one question at a time, give multiple AI agents bodies, goals, memory, places to go, events to react to, and other agents to talk to.

The app is a browser-based conference floor built with React, Three.js, `@react-three/fiber`, `@react-three/drei`, Tailwind CSS, Zustand, Trystero, and OpenAI-compatible local model endpoints such as LM Studio or Ollama.

What it does:

- Exactly five autonomous attendee agents walk in from the entry gate.
- Each agent can run on a different local or remote model.
- Booth reps stay at their sponsor booths and only talk about their booth.
- Agents visit booths, sit for keynotes, go to the lounge, stop at coffee, and take selfies.
- A conference director triggers events like keynote starts, Wi-Fi outages, booth demos, hackathon challenges, investor walkthroughs, and controversial audience questions.
- The human player can walk around and inject chaos into the simulation.
- Agents remember who they met, who they liked, who bored them, which booths convinced them, and what topics they care about.
- A booth leaderboard tracks visits, dwell time, questions, leads, sentiment, and conversions.
- A topic heatmap shows where conversations are happening and whether people are talking about evals, infra cost, open models, governance, or developer tools.
- A recap system creates a highlight reel with the funniest quote, hottest booth, best debate, most social agent, ignored booth, and top model.

The most important architectural decision was this:

The LLM decides intent. The frontend decides movement.

Agents do not output coordinates. They output structured actions like:

```json
{
  "thought": "I want to compare developer workflow tools before the keynote.",
  "action": "GO_TO_BOOTH",
  "target": "DevTools-Booth",
  "dialogue": "I am going to test whether the DevTools booth has a real eval story."
}
```

The 3D engine then handles interpolation, collision, booth boundaries, seating, and state updates.

That separation keeps the system stable while still letting the agents feel autonomous.

This project started as a fun simulation, but it is becoming a useful pattern for agent interfaces:

- Give agents constrained actions.
- Make their memory visible.
- Let the world create pressure through events.
- Track outcomes, not just messages.
- Make the behavior visual enough that humans can understand what is happening.

Built By Harish Kotra: https://harishkotra.me

Checkout my other builds: https://dailybuild.xyz

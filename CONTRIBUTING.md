# Contributing

Thanks for considering a contribution to the Virtual AI Conference Simulator.

The goal is to keep the project easy to extend without turning the codebase into a pile of one-off demo logic. Prefer small, modular changes with clear ownership.

Built By [Harish Kotra](https://harishkotra.me) / [Checkout my other builds](https://dailybuild.xyz)

## Local Setup

```bash
npm install
npm run dev
```

Open:

```txt
http://localhost:5173
```

Before opening a PR:

```bash
npm run build
npm audit --omit=dev
```

## Project Principles

- Keep LLM actions abstract. Do not ask models to emit raw coordinates.
- Keep movement and collision deterministic in the frontend.
- Keep agent state in Zustand, not scattered across components.
- Keep new simulation systems in separate modules when they can stand alone.
- Keep UI dense and useful. This is an operational simulator, not a landing page.
- Handle malformed LLM output without crashing the render loop.
- Do not add heavyweight dependencies unless they remove real complexity.

## Good Areas to Contribute

- New venue zones and props.
- More booth templates.
- More model personas.
- More director events.
- New mini objectives.
- Richer social graph scoring.
- Better booth leaderboard formulas.
- Replay and timeline controls.
- Screenshot or video export for highlight reels.
- Playwright scene smoke tests.
- Persistent session save/load.
- Optional backend sync for hosted multiplayer rooms.

## File Ownership Guide

| Feature Area | Primary File |
| --- | --- |
| Global state and entities | `src/store.js` |
| 3D floor and venue rendering | `src/ConferenceMap.jsx` |
| Attendee movement and heartbeat | `src/AIAgentAvatar.jsx` |
| Booth rep behavior | `src/BoothRepAvatar.jsx` |
| LLM prompt and endpoint handling | `src/inference.js` |
| Collision and obstacles | `src/navigation.js` |
| Director events | `src/directorEvents.js` |
| Booth scoring | `src/boothMetrics.js` |
| Social memory | `src/socialGraph.js` |
| Mini objectives | `src/objectives.js` |
| Topic heatmap | `src/topicHeatmap.js` |
| Recap generation | `src/recap.js` |

## Pull Request Checklist

- The change is scoped to one feature or fix.
- `npm run build` passes.
- No generated `dist/` or local cache files are committed.
- New UI is usable on common desktop widths.
- New movement targets include safe visit positions.
- New physical objects are represented in collision data when needed.
- New LLM-facing behavior has validation or fallback behavior.
- The README or relevant docs are updated when public behavior changes.

## Versioning

This repo follows SemVer. While the project is under `0.x`, minor releases may still change internal APIs, but public schemas should be documented in the changelog.

- Patch: bug fixes and small cleanup.
- Minor: features, new systems, new extension points.
- Major: breaking schema or extension API changes.

Update `CHANGELOG.md` when a user-visible behavior changes.

# Changelog

All notable changes to this project will be documented in this file.

This project follows [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-05-24

### Added

- 3D conference floor built with React, Three.js, `@react-three/fiber`, and `@react-three/drei`.
- Exactly five autonomous attendee agents with configurable local or remote LLM endpoints.
- LM Studio-friendly default local models:
  - `nvidia/nemotron-3-nano-4b`
  - `google/gemma-4-e4b`
- Booth representatives assigned to specific sponsor booths.
- Sponsor booths for AI Infrastructure, DevTools, and Open Source Models.
- Main stage with audience seating, networking lounge, coffee bar, poster walk, entry gate, and selfie wall.
- Collision-aware navigation for agents and the human player.
- Zustand global simulation store.
- OpenAI-compatible inference connector with JSON parsing, validation, timeout handling, and fallback behavior.
- Scheduled and random conference director events.
- Human chaos operator controls.
- Agent social graph with relationship memory, topic tracking, affinity, and boredom signals.
- Booth leaderboard tracking visits, dwell time, questions, leads, sentiment, and conversions.
- Model-vs-model persona layer for visible behavior differences.
- Shareable conference highlight reel.
- Topic heatmap for evals, infra cost, open models, governance, and developer tools.
- Mini objectives for attendees.
- Trystero peer sync for lightweight multiplayer state sharing.
- Tailwind settings drawer for configuring attendees and booth reps.
- OSS documentation, contribution guide, license, and social launch copy.
- Minimize and restore controls for the major on-screen overlays.

### Documentation

- Added detailed README.
- Added technical blog draft.
- Added two-post X thread and LinkedIn post draft.
- Added contribution guidelines.

### Repository

- Added MIT license.
- Added expanded `.gitignore`.
- Added package metadata for OSS distribution.

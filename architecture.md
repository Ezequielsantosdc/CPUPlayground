# CPU Playground — Architecture & Design

## Design exploration

1. **Laboratório editorial / instrument cluster** — interface escura, tipografia monoespaçada, trilhas de sinal e acentos elétricos que fazem a CPU parecer um instrumento científico. (probabilidade 0.06)
2. **Terminal retro-futurista** — quase todo o produto se comporta como um terminal neon, com alto contraste e densidade máxima. (probabilidade 0.03)
3. **Caderno de aula modular** — cartões claros, notas adesivas e diagramas suaves, priorizando uma leitura mais escolar. (probabilidade 0.02)

Chosen direction: **Laboratório editorial / instrument cluster**.

### Design Movement
Editorial scientific instrumentation: the visual language of a mixed-signal lab bench translated into a calm, premium educational tool.

### Core Principles
- Make state legible before making it decorative.
- Use one strong signal color for live data and one warning color for hazards.
- Prefer dense, aligned information rails over generic card grids.
- Every animation must explain a CPU transition, never compete with it.

### Color Philosophy
The canvas is a warm graphite rather than pure black so long sessions feel comfortable. Electric mint marks valid signal flow and writes; amber marks hazards and memory attention; violet is reserved for control-flow events. Panels use layered graphite surfaces with hairline borders, like cards in a measurement console.

### Layout Paradigm
A fixed instrument header anchors the session. Below it, the app is split into a code bay and a wide CPU bay. The CPU bay reads left-to-right like a datapath: pipeline rail first, then state readouts. On small screens, the bays become a deliberate vertical sequence rather than a shrunken desktop.

### Signature Elements
- **Signal rail:** a thin mint line that runs beneath the five pipeline stages.
- **Cycle beacon:** a large indexed cycle counter with a live pulse and status phrase.
- **Hazard annotation:** amber callouts attach directly to the stage or register responsible for the stall.

### Interaction Philosophy
The interface should feel safe to experiment with. Run is prominent but never destructive; reset and rewind are always nearby. Code is editable at any point, and changing the program makes the simulator state explicit instead of silently preserving stale execution.

### Animation
Use short 180–320ms transitions for stage movement, with an occasional 1.2s live pulse on the cycle beacon. Hazards enter with a small horizontal nudge and amber glow. Avoid continuous motion except the signal rail shimmer while the CPU is running. Respect reduced-motion preferences.

### Typography System
Use `Inter`-like system sans for labels and explanatory copy, and `IBM Plex Mono`-like system monospace for instructions, addresses, registers, and cycle data. Uppercase micro-labels use 0.12em tracking. Headline hierarchy is compact: 13px eyebrow, 28–36px product title, 11–12px data labels.

### Brand Essence
A browser-native CPU lab for seeing architecture concepts click, one cycle at a time. Personality: **precise, inviting, kinetic**.

### Brand Voice
Short, concrete, teacherly, never corporate.
- Headline: “Veja a CPU pensar.”
- CTA: “Rodar um ciclo”

### Wordmark & Logo
The mark is a bracketed five-node signal path: `[●—●—●—●—●]`. The wordmark pairs a compact `CPU` label with a lighter `PLAYGROUND` counter-label, suggesting a real instrument panel with a playful learning surface.

### Signature Brand Color
**Signal Mint `#9BF5C8`** — the recognizable CPU Playground signal color, used for active stages, valid writes, and the primary action.

## Technical architecture

- Vite + React + TypeScript, client-only static app.
- `src/simulator/assembler.ts`: parser and assembler for the supported simplified RISC-V subset.
- `src/simulator/cpu.ts`: deterministic five-stage pipeline simulator, hazard detector, optional forwarding, memory/cache model, rewind history.
- `src/simulator/examples.ts`: curated teaching programs with metadata and expected lesson.
- `src/App.tsx`: state orchestration and interaction surface.
- `src/styles.css`: responsive instrument-console design system.
- `src/simulator/simulator.test.ts`: behavior tests for assembly, hazards, memory and rewind.
- `/manus-routes.json`: single public route for preview and crawler tooling.

No backend is needed: programs, execution state and sharing payloads stay in the browser. The share action encodes the editor program into the URL hash so a link opens a reproducible lab state without authentication or storage.

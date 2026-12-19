# CPU Playground — Product Requirements

## Product promise
CPU Playground lets a student write simplified RISC-V assembly and see a five-stage CPU pipeline execute it cycle by cycle in the browser.

## Required capabilities

1. **Assembly editor** with a clear monospace code surface and line-level syntax/error feedback.
2. **Assembler** supporting `add`, `sub`, `addi`, `lw`, `sw`, `beq`, and `nop`, labels, comments, register aliases `zero`, `ra`, `sp`, `t0–t6`, `s0–s7`, and `a0–a7`.
3. **Five-stage pipeline visualization**: Fetch, Decode, Execute, Memory and Write-back. Each stage shows the current instruction or an explicit bubble.
4. **Controls**: Run/Pause, single-cycle Step, Reset, and Rewind one cycle.
5. **Architectural state**: register bank, selected memory locations, program counter, cache hit/miss counters and a compact event timeline.
6. **Hazards**: data hazards are detected and shown as amber annotations; stalls are inserted when forwarding cannot resolve the dependency. Forwarding is toggleable and visible.
7. **Branch behavior**: `beq` changes control flow and reports a flush/control event.
8. **Examples**: clickable programs for a hazard lab, Fibonacci, factorial and bubble sort, each with a short teaching note.
9. **Shareable URL**: encode the current program in the URL hash and restore it on load.
10. **Responsive visual design**: desktop-first instrument console with a usable narrow-screen layout and reduced-motion support.
11. **Quality**: deterministic simulator tests, build validation, route manifest, project metadata and a README that explains the educational model.

## Explicit non-goals for this version

- Full RISC-V ISA compatibility or binary ELF loading.
- User accounts, cloud persistence or classroom collaboration.
- Hardware-accurate timing for every microarchitectural edge case.
- WASM/Rust compilation before the TypeScript simulator is stable and testable.

## Acceptance criteria

- Opening the app shows a working example and a visible five-stage pipeline without setup.
- `Run` advances cycles visibly; `Step` advances exactly one cycle; `Rewind` restores the previous observable state.
- A dependent instruction produces a visible hazard/stall in no-forwarding mode and a forwarding annotation when forwarding is enabled.
- A load/store example changes memory and exposes cache activity.
- Invalid assembly reports a useful line number and does not crash the app.
- `Share` changes the URL hash and loading that URL restores the program.
- `npm test` and `npm run build` pass.

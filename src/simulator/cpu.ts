import type { CpuEvent, CpuSnapshot, CpuStats, Instruction, PipelineSlot, StageName } from './types';

const STAGES: StageName[] = ['Fetch', 'Decode', 'Execute', 'Memory', 'WriteBack'];

function emptyStats(): CpuStats {
  return { instructionsCompleted: 0, hazards: 0, stalls: 0, forwards: 0, branches: 0, cacheHits: 0, cacheMisses: 0 };
}

function cloneSlot(slot: PipelineSlot | null | undefined): PipelineSlot | null {
  return slot ? { ...slot, instruction: { ...slot.instruction } } : null;
}

function cloneSnapshot(snapshot: CpuSnapshot): CpuSnapshot {
  const pipeline: CpuSnapshot['pipeline'] = {};
  for (const stage of STAGES) pipeline[stage] = cloneSlot(snapshot.pipeline[stage]);
  return {
    ...snapshot,
    regs: [...snapshot.regs],
    memory: { ...snapshot.memory },
    cache: { ...snapshot.cache, touchedLines: [...snapshot.cache.touchedLines] },
    pipeline,
    events: snapshot.events.map((event) => ({ ...event })),
    stats: { ...snapshot.stats },
  };
}

function slot(stage: StageName, instruction: Instruction): PipelineSlot {
  return { stage, instruction };
}

export class CpuSimulator {
  readonly program: Instruction[];
  readonly forwarding: boolean;
  private state: CpuSnapshot;
  private history: CpuSnapshot[] = [];

  constructor(program: Instruction[], forwarding = true) {
    this.program = program;
    this.forwarding = forwarding;
    this.state = this.initialState();
  }

  private initialState(): CpuSnapshot {
    const regs = Array.from({ length: 32 }, () => 0);
    regs[2] = 128;
    return {
      cycle: 0,
      pc: 0,
      regs,
      memory: { '0': 3, '4': 8, '8': 13, '16': 0 },
      cache: { hits: 0, misses: 0, lastAddress: null, lastResult: null, touchedLines: [] },
      pipeline: Object.fromEntries(STAGES.map((stage) => [stage, null])),
      events: [{ cycle: 0, type: 'info', title: 'Pronto para simular', detail: 'Pressione Step ou Run para injetar a primeira instrução.' }],
      stats: emptyStats(),
      halted: false,
    };
  }

  getSnapshot(): CpuSnapshot {
    return cloneSnapshot(this.state);
  }

  reset(): CpuSnapshot {
    this.history = [];
    this.state = this.initialState();
    return this.getSnapshot();
  }

  rewind(): CpuSnapshot {
    const previous = this.history.pop();
    if (previous) this.state = previous;
    return this.getSnapshot();
  }

  canRewind(): boolean {
    return this.history.length > 0;
  }

  private readRegister(index: number | undefined): number {
    if (index === undefined || index === 0) return 0;
    return this.state.regs[index] ?? 0;
  }

  private readForwardedRegister(index: number | undefined, producer: PipelineSlot | null | undefined): number {
    if (index === undefined || index === 0) return 0;
    if (this.forwarding && producer) {
      const destination = this.destinationRegister(producer.instruction);
      if (destination === index && producer.result !== undefined) return producer.result;
    }
    return this.readRegister(index);
  }

  private addEvent(event: CpuEvent): void {
    this.state.events = [event, ...this.state.events].slice(0, 8);
  }

  private accessCache(address: number): void {
    const line = Math.floor(address / 16);
    const cached = this.state.cache.touchedLines.includes(line);
    if (cached) {
      this.state.cache.hits += 1;
      this.state.cache.lastResult = 'hit';
      this.state.stats.cacheHits += 1;
      this.addEvent({ cycle: this.state.cycle, type: 'memory', title: 'Cache hit', detail: `Linha ${line} respondeu ao endereço ${address}.` });
    } else {
      this.state.cache.touchedLines = [...this.state.cache.touchedLines.slice(-7), line];
      this.state.cache.misses += 1;
      this.state.cache.lastResult = 'miss';
      this.state.stats.cacheMisses += 1;
      this.addEvent({ cycle: this.state.cycle, type: 'memory', title: 'Cache miss', detail: `Linha ${line} foi trazida para o cache.` });
    }
    this.state.cache.lastAddress = address;
  }

  private sourceRegisters(instruction: Instruction): number[] {
    if (instruction.op === 'add' || instruction.op === 'sub' || instruction.op === 'beq') return [instruction.rs1 ?? 0, instruction.rs2 ?? 0];
    if (instruction.op === 'addi' || instruction.op === 'lw' || instruction.op === 'sw') return [instruction.rs1 ?? 0];
    return [];
  }

  private destinationRegister(instruction: Instruction): number | undefined {
    if (instruction.op === 'add' || instruction.op === 'sub' || instruction.op === 'addi' || instruction.op === 'lw') return instruction.rd;
    return undefined;
  }

  private detectHazard(decode: PipelineSlot | null, execute: PipelineSlot | null, memory: PipelineSlot | null): { kind: 'stall' | 'forward'; producer?: string } | null {
    if (!decode) return null;
    const sources = this.sourceRegisters(decode.instruction).filter((register) => register !== 0);
    const producers = [execute, memory].filter(Boolean) as PipelineSlot[];
    for (const producer of producers) {
      const destination = this.destinationRegister(producer.instruction);
      if (destination === undefined || !sources.includes(destination)) continue;
      const isLoadInExecute = producer.stage === 'Execute' && producer.instruction.op === 'lw';
      if (!this.forwarding || isLoadInExecute) return { kind: 'stall', producer: `x${destination}` };
      return { kind: 'forward', producer: `x${destination}` };
    }
    return null;
  }

  step(): CpuSnapshot {
    if (this.state.halted) return this.getSnapshot();
    this.history.push(cloneSnapshot(this.state));
    this.state.cycle += 1;
    const current = this.state.pipeline;
    const writeBack = current.WriteBack;
    const memory = current.Memory;
    const execute = current.Execute;
    const decode = current.Decode;
    const fetch = current.Fetch;

    if (writeBack) {
      const destination = this.destinationRegister(writeBack.instruction);
      if (destination !== undefined && destination !== 0 && writeBack.result !== undefined) {
        this.state.regs[destination] = writeBack.result;
        this.addEvent({ cycle: this.state.cycle, type: 'writeback', title: 'Write-back', detail: `x${destination} recebeu ${writeBack.result}.`, line: writeBack.instruction.line });
      }
      this.state.regs[0] = 0;
      this.state.stats.instructionsCompleted += 1;
    }

    if (memory) {
      const instruction = memory.instruction;
      const address = memory.effectiveAddress ?? 0;
      if (instruction.op === 'lw') {
        this.accessCache(address);
        memory.result = this.state.memory[String(address)] ?? 0;
        memory.annotation = `M[${address}] → ${memory.result}`;
      } else if (instruction.op === 'sw') {
        this.accessCache(address);
        const value = this.readRegister(instruction.rs2);
        this.state.memory[String(address)] = value;
        memory.annotation = `M[${address}] ← ${value}`;
      }
    }

    let branchFlush = false;
    if (execute) {
      const instruction = execute.instruction;
      const left = this.readForwardedRegister(instruction.rs1, memory);
      const right = this.readForwardedRegister(instruction.rs2, memory);
      if (instruction.op === 'add') execute.result = left + right;
      if (instruction.op === 'sub') execute.result = left - right;
      if (instruction.op === 'addi') execute.result = left + (instruction.imm ?? 0);
      if (instruction.op === 'lw' || instruction.op === 'sw') execute.effectiveAddress = left + (instruction.imm ?? 0);
      if (instruction.op === 'beq') {
        execute.branchTaken = left === right;
        this.state.stats.branches += 1;
        if (execute.branchTaken && instruction.target !== undefined) {
          this.state.pc = instruction.target;
          branchFlush = true;
          execute.annotation = `taken → ${instruction.target}`;
          this.addEvent({ cycle: this.state.cycle, type: 'control', title: 'Branch tomado', detail: `PC reposicionado para a instrução ${instruction.target}.`, line: instruction.line });
        } else {
          execute.annotation = 'not taken';
        }
      }
    }

    const hazard = this.detectHazard(decode ?? null, execute ?? null, memory ?? null);
    if (hazard && hazard.kind === 'forward') {
      this.state.stats.forwards += 1;
      if (decode) decode.annotation = `forward ${hazard.producer}`;
      this.addEvent({ cycle: this.state.cycle, type: 'forward', title: 'Forwarding', detail: `Dado de ${hazard.producer} bypassou o write-back.`, line: decode?.instruction.line });
    }
    if (hazard && hazard.kind === 'stall' && !branchFlush) {
      this.state.stats.hazards += 1;
      this.state.stats.stalls += 1;
      if (decode) decode.annotation = `stall • espera ${hazard.producer}`;
      this.addEvent({ cycle: this.state.cycle, type: 'hazard', title: 'Data hazard', detail: `Decode espera ${hazard.producer}; uma bolha entrou no Execute.`, line: decode?.instruction.line });
      this.state.pipeline = { Fetch: fetch, Decode: decode, Execute: null, Memory: execute, WriteBack: memory };
    } else {
      const nextFetch = this.state.pc < this.program.length ? slot('Fetch', this.program[this.state.pc]) : null;
      if (nextFetch) this.state.pc += 1;
      this.state.pipeline = branchFlush
        ? { Fetch: null, Decode: null, Execute: decode, Memory: execute, WriteBack: memory }
        : { Fetch: nextFetch, Decode: fetch, Execute: decode, Memory: execute, WriteBack: memory };
    }

    const pipelineEmpty = STAGES.every((stage) => !this.state.pipeline[stage]);
    if (this.state.pc >= this.program.length && pipelineEmpty) {
      this.state.halted = true;
      this.addEvent({ cycle: this.state.cycle, type: 'info', title: 'Programa concluído', detail: 'O pipeline está vazio. Você pode voltar, resetar ou editar o programa.' });
    }
    return this.getSnapshot();
  }
}

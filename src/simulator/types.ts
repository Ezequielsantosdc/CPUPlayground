export type OpCode = 'add' | 'sub' | 'addi' | 'lw' | 'sw' | 'beq' | 'nop';

export type Instruction = {
  id: number;
  op: OpCode;
  rd?: number;
  rs1?: number;
  rs2?: number;
  imm?: number;
  target?: number;
  args: string[];
  raw: string;
  line: number;
  address: number;
};

export type AssemblyError = { line: number; message: string };

export type AssemblyResult = {
  instructions: Instruction[];
  labels: Record<string, number>;
  errors: AssemblyError[];
};

export type StageName = 'Fetch' | 'Decode' | 'Execute' | 'Memory' | 'WriteBack';

export type PipelineSlot = {
  stage: StageName;
  instruction: Instruction;
  result?: number;
  effectiveAddress?: number;
  branchTaken?: boolean;
  annotation?: string;
};

export type CpuEventType = 'info' | 'hazard' | 'forward' | 'memory' | 'control' | 'writeback';

export type CpuEvent = {
  cycle: number;
  type: CpuEventType;
  title: string;
  detail: string;
  line?: number;
};

export type CpuStats = {
  instructionsCompleted: number;
  hazards: number;
  stalls: number;
  forwards: number;
  branches: number;
  cacheHits: number;
  cacheMisses: number;
};

export type CacheState = {
  hits: number;
  misses: number;
  lastAddress: number | null;
  lastResult: 'hit' | 'miss' | null;
  touchedLines: number[];
};

export type CpuSnapshot = {
  cycle: number;
  pc: number;
  regs: number[];
  memory: Record<string, number>;
  cache: CacheState;
  pipeline: Partial<Record<StageName, PipelineSlot | null>>;
  events: CpuEvent[];
  stats: CpuStats;
  halted: boolean;
};

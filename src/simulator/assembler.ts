import type { AssemblyResult, Instruction, OpCode } from './types';

const REGISTER_ALIASES: Record<string, number> = {
  zero: 0, ra: 1, sp: 2, gp: 3, tp: 4,
  t0: 5, t1: 6, t2: 7, s0: 8, fp: 8, s1: 9,
  a0: 10, a1: 11, a2: 12, a3: 13, a4: 14, a5: 15, a6: 16, a7: 17,
  s2: 18, s3: 19, s4: 20, s5: 21, s6: 22, s7: 23,
  s8: 24, s9: 25, s10: 26, s11: 27, t3: 28, t4: 29, t5: 30, t6: 31,
};

const SUPPORTED = new Set<OpCode>(['add', 'sub', 'addi', 'lw', 'sw', 'beq', 'nop']);

function parseRegister(value: string): number | undefined {
  const normalized = value.trim().toLowerCase().replace(/^x/, 'x');
  if (/^x(?:[0-9]|[12][0-9]|3[01])$/.test(normalized)) return Number(normalized.slice(1));
  return REGISTER_ALIASES[normalized];
}

function parseImmediate(value: string): number | undefined {
  const normalized = value.trim();
  if (/^-?0x[0-9a-f]+$/i.test(normalized)) return Number.parseInt(normalized, 16);
  if (/^-?\d+$/.test(normalized)) return Number(normalized);
  return undefined;
}

function cleanLine(raw: string): string {
  return raw.split(/[;#]/, 1)[0].trim();
}

function splitArgs(value: string): string[] {
  return value.split(',').map((part) => part.trim()).filter(Boolean);
}

function memoryOperand(value: string): { imm?: number; base?: number } {
  const match = value.trim().match(/^(-?(?:0x[0-9a-f]+|\d+))\(([^)]+)\)$/i);
  if (!match) return {};
  return { imm: parseImmediate(match[1]), base: parseRegister(match[2]) };
}

export function assemble(source: string): AssemblyResult {
  const labels: Record<string, number> = {};
  const errors: AssemblyResult['errors'] = [];
  const lines = source.split(/\r?\n/);
  let address = 0;

  for (let index = 0; index < lines.length; index += 1) {
    let line = cleanLine(lines[index]);
    if (!line) continue;
    const labelMatch = line.match(/^([A-Za-z_][\w]*):/);
    if (labelMatch) {
      const label = labelMatch[1].toLowerCase();
      if (labels[label] !== undefined) errors.push({ line: index + 1, message: `Label duplicado: ${label}` });
      else labels[label] = address;
      line = line.slice(labelMatch[0].length).trim();
      if (!line) continue;
    }
    address += 1;
  }

  const instructions: Instruction[] = [];
  address = 0;
  for (let index = 0; index < lines.length; index += 1) {
    let line = cleanLine(lines[index]);
    if (!line) continue;
    const labelMatch = line.match(/^([A-Za-z_][\w]*):/);
    if (labelMatch) line = line.slice(labelMatch[0].length).trim();
    if (!line) continue;

    const [opRaw, ...rest] = line.trim().split(/\s+/);
    const op = opRaw.toLowerCase() as OpCode;
    const args = splitArgs(rest.join(' '));
    const fail = (message: string) => errors.push({ line: index + 1, message });
    if (!SUPPORTED.has(op)) { fail(`Instrução não suportada: ${opRaw}`); address += 1; continue; }

    const instruction: Instruction = { id: instructions.length, op, args, raw: line.trim(), line: index + 1, address };
    if (op === 'nop') {
      if (args.length) fail('nop não recebe argumentos');
    } else if (op === 'add' || op === 'sub') {
      if (args.length !== 3) fail(`${op} exige rd, rs1, rs2`);
      instruction.rd = parseRegister(args[0]);
      instruction.rs1 = parseRegister(args[1]);
      instruction.rs2 = parseRegister(args[2]);
      if (instruction.rd === undefined || instruction.rs1 === undefined || instruction.rs2 === undefined) fail('Registro inválido; use x0–x31 ou um alias RISC-V.');
    } else if (op === 'addi') {
      if (args.length !== 3) fail('addi exige rd, rs1, imediato');
      instruction.rd = parseRegister(args[0]);
      instruction.rs1 = parseRegister(args[1]);
      instruction.imm = parseImmediate(args[2]);
      if (instruction.rd === undefined || instruction.rs1 === undefined || instruction.imm === undefined) fail('addi precisa de dois registros e um imediato numérico.');
    } else if (op === 'lw' || op === 'sw') {
      if (args.length !== 2) fail(`${op} exige registro e deslocamento(base)`);
      const dataRegister = parseRegister(args[0]);
      const memory = memoryOperand(args[1]);
      if (op === 'lw') instruction.rd = dataRegister;
      else instruction.rs2 = dataRegister;
      instruction.rs1 = memory.base;
      instruction.imm = memory.imm;
      if (dataRegister === undefined || memory.base === undefined || memory.imm === undefined) fail(`${op} espera algo como ${op === 'lw' ? 't0' : 't0'}, 0(sp).`);
    } else if (op === 'beq') {
      if (args.length !== 3) fail('beq exige rs1, rs2, label');
      instruction.rs1 = parseRegister(args[0]);
      instruction.rs2 = parseRegister(args[1]);
      const numericTarget = parseImmediate(args[2]);
      const labelTarget = labels[args[2].toLowerCase()];
      instruction.target = numericTarget ?? labelTarget;
      if (instruction.rs1 === undefined || instruction.rs2 === undefined || instruction.target === undefined) fail('beq precisa de dois registros válidos e um label existente.');
    }
    instructions.push(instruction);
    address += 1;
  }

  return { instructions, labels, errors };
}

export function registerName(index: number): string {
  const aliases = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
  return aliases[index] ? `${aliases[index]} (x${index})` : `x${index}`;
}

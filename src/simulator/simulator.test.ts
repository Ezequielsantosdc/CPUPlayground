import { describe, expect, it } from 'vitest';
import { assemble } from './assembler';
import { CpuSimulator } from './cpu';

function run(source: string, forwarding = true, cycles = 80) {
  const result = assemble(source);
  expect(result.errors).toEqual([]);
  const simulator = new CpuSimulator(result.instructions, forwarding);
  for (let index = 0; index < cycles && !simulator.getSnapshot().halted; index += 1) simulator.step();
  return simulator;
}

describe('assembler', () => {
  it('resolves labels and register aliases', () => {
    const result = assemble('start: addi t0, zero, 4\nbeq t0, zero, start');
    expect(result.errors).toEqual([]);
    expect(result.instructions[0].rd).toBe(5);
    expect(result.instructions[1].target).toBe(0);
  });

  it('reports invalid syntax without throwing', () => {
    const result = assemble('wat t0, zero, 1\naddi t0, nope, 1');
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
    expect(result.errors[0].line).toBe(1);
  });
});

describe('five-stage simulator', () => {
  it('writes arithmetic results back to registers', () => {
    const simulator = run('addi t0, zero, 7\naddi t1, t0, 5');
    const snapshot = simulator.getSnapshot();
    expect(snapshot.regs[5]).toBe(7);
    expect(snapshot.regs[6]).toBe(12);
  });

  it('exposes a stall when forwarding is disabled', () => {
    const simulator = run('addi t0, zero, 7\nadd t1, t0, t0', false);
    expect(simulator.getSnapshot().stats.stalls).toBeGreaterThan(0);
  });

  it('records cache miss and hit for repeated access', () => {
    const simulator = run('addi t0, zero, 42\nsw t0, 16(zero)\nlw t1, 16(zero)\nlw t2, 16(zero)');
    const snapshot = simulator.getSnapshot();
    expect(snapshot.memory['16']).toBe(42);
    expect(snapshot.cache.misses).toBeGreaterThan(0);
    expect(snapshot.cache.hits).toBeGreaterThan(0);
  });

  it('rewinds one observable cycle', () => {
    const simulator = run('addi t0, zero, 1', true, 1);
    const after = simulator.getSnapshot();
    expect(after.cycle).toBe(1);
    simulator.rewind();
    expect(simulator.getSnapshot().cycle).toBe(0);
  });
});

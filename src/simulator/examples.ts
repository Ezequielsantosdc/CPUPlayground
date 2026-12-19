export type Example = {
  id: string;
  title: string;
  kicker: string;
  description: string;
  code: string;
  lesson: string;
  accent: 'mint' | 'amber' | 'violet';
};

export const EXAMPLES: Example[] = [
  {
    id: 'hazard-lab',
    title: 'Hazard lab',
    kicker: 'DATA HAZARD',
    description: 'Dependências em sequência: compare stall sem forwarding e bypass com forwarding.',
    lesson: 'A segunda instrução quer ler t0 antes de addi terminar o write-back.',
    accent: 'amber',
    code: `addi t0, zero, 7\naddi t1, t0, 5\nadd  t2, t1, t0\nsub  t3, t2, t1`,
  },
  {
    id: 'fibonacci',
    title: 'Fibonacci',
    kicker: 'CONTROL + DATA',
    description: 'Loop compacto para observar branch, flush e dependências recorrentes.',
    lesson: 'O branch tomado limpa o que estava entrando no pipeline e reposiciona o Fetch.',
    accent: 'violet',
    code: `addi t0, zero, 0\naddi t1, zero, 1\naddi t2, zero, 6\nloop: add t3, t0, t1\nadd  t0, t1, zero\nadd  t1, t3, zero\naddi t2, t2, -1\nbeq  t2, zero, done\nbeq  zero, zero, loop\ndone: add a0, t1, zero`,
  },
  {
    id: 'factorial',
    title: 'Factorial',
    kicker: 'LOOP TRACE',
    description: 'Acompanhe um acumulador e veja os registradores mudarem no ritmo do loop.',
    lesson: 'Cada iteração é uma conversa entre o contador, o acumulador e o branch de saída.',
    accent: 'mint',
    code: `addi t0, zero, 5\naddi t1, zero, 1\nloop: addi t0, t0, -1\nadd  t1, t1, t0\nbeq  t0, zero, done\nbeq  zero, zero, loop\ndone: add a0, t1, zero`,
  },
  {
    id: 'memory-cache',
    title: 'Cache peek',
    kicker: 'MEMORY + CACHE',
    description: 'Escrita e leitura no mesmo endereço para produzir miss seguido de hit.',
    lesson: 'O primeiro acesso busca a linha; o segundo encontra o dado no cache visual.',
    accent: 'amber',
    code: `addi t0, zero, 42\nsw   t0, 16(zero)\nlw   t1, 16(zero)\nlw   t2, 16(zero)\nadd  a0, t1, t2`,
  },
  {
    id: 'bubble-sort',
    title: 'Bubble sort',
    kicker: 'EXTENDED TRACE',
    description: 'Um esqueleto de ordenação para explorar memória e dependências em uma sequência maior.',
    lesson: 'Use Step e Rewind para comparar o custo visual de cada acesso e dependência.',
    accent: 'violet',
    code: `addi t0, zero, 9\naddi t1, zero, 4\naddi t2, zero, 2\nsw   t0, 0(zero)\nsw   t1, 4(zero)\nsw   t2, 8(zero)\nlw   t3, 0(zero)\nlw   t4, 4(zero)\nsub  t5, t3, t4\nbeq  t5, zero, done\ndone: add a0, t3, zero`,
  },
];

export const DEFAULT_CODE = EXAMPLES[0].code;

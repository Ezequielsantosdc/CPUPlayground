# CPU Playground

> Veja a CPU pensar — ciclo a ciclo, direto no navegador.

CPU Playground é um laboratório visual para estudar arquitetura de computadores sem instalar toolchain. Escreva um subconjunto didático de RISC-V, rode uma instrução por vez e observe o pipeline de cinco estágios, registradores, memória, cache, hazards, stalls e forwarding.

## Por que existe

Muita gente entende cada instrução isoladamente, mas trava quando Fetch, Decode, Execute, Memory e Write-back acontecem ao mesmo tempo. O CPU Playground torna esse intervalo visível: o estado não é uma caixa-preta, é uma timeline que pode ser pausada e revisitada com **Step** e **Rewind**.

## O que está implementado

- Assembler próprio para `add`, `sub`, `addi`, `lw`, `sw`, `beq` e `nop`.
- Labels, comentários com `#`/`;`, registradores `x0–x31` e aliases RISC-V (`t0`, `a0`, `sp` etc.).
- Pipeline didático de cinco estágios.
- Detecção visual de data hazards.
- Forwarding opcional e stalls para dependências não resolvidas.
- Branch tomado com reposicionamento do PC e flush dos estágios jovens.
- Memória byte-addressed simplificada e cache visual de linhas de 16 bytes.
- Run, Pause, Step, Reset e Rewind.
- URL compartilhável: o programa é codificado no hash do link.
- Exemplos: Hazard lab, Fibonacci, Factorial, Cache peek e Bubble sort.

## Rodando localmente

```bash
npm install
npm run dev
```

Para validar a lógica do simulador e gerar o build de produção:

```bash
npm test
npm run build
```

O repositório também executa esses dois comandos automaticamente em cada push para `main` e em pull requests, via GitHub Actions.

## Publicação no GitHub Pages

O workflow `Deploy CPU Playground to GitHub Pages` testa, compila e publica automaticamente o diretório `dist/` a cada push na branch `main`. Depois da primeira execução bem-sucedida, o site fica disponível em:

<https://ezequielsantosdc.github.io/CPUPlayground/>

O deploy pode ser iniciado manualmente pela aba **Actions** usando **Run workflow**.

## Modelo mental

A CPU usa `pc` como índice da próxima instrução do programa. A cada ciclo, as instruções presentes nos estágios avançam, enquanto uma dependência pode segurar o Decode e inserir uma bolha no Execute. Com forwarding ligado, dependências de ALU são marcadas como bypass; loads ainda podem exigir um ciclo de espera, refletindo o clássico load-use hazard.

Este é um simulador para aprender, não uma implementação completa da especificação RISC-V. A restrição é intencional: menos instruções, mais atenção ao que o pipeline está fazendo.

## Próximos passos

1. Modo de comparação lado a lado entre forwarding e no-forwarding.
2. Exportação de uma timeline de ciclos em CSV/PNG.
3. Painel de branch prediction e penalidade de misprediction.
4. Backend WASM opcional para programas longos, mantendo a mesma interface visual.

## Licença

MIT — use em aulas, workshops e experimentos.

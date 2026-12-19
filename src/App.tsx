import { useEffect, useMemo, useState } from 'react';
import { assemble, registerName } from './simulator/assembler';
import { CpuSimulator } from './simulator/cpu';
import { DEFAULT_CODE, EXAMPLES } from './simulator/examples';
import type { CpuSnapshot, PipelineSlot, StageName } from './simulator/types';

const STAGE_META: Record<StageName, { short: string; label: string; note: string }> = {
  Fetch: { short: 'IF', label: 'Fetch', note: 'busca instrução' },
  Decode: { short: 'ID', label: 'Decode', note: 'lê registradores' },
  Execute: { short: 'EX', label: 'Execute', note: 'ALU / branch' },
  Memory: { short: 'MEM', label: 'Memory', note: 'acessa memória' },
  WriteBack: { short: 'WB', label: 'Write-back', note: 'escreve resultado' },
};

const STAGES: StageName[] = ['Fetch', 'Decode', 'Execute', 'Memory', 'WriteBack'];

function encodeShare(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function decodeShare(value: string): string | null {
  try {
    const binary = atob(value);
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

function formatValue(value: number): string {
  return value.toString().padStart(3, ' ');
}

function syntaxLine(line: string, index: number, activeLine: number | null) {
  const commentIndex = line.search(/[;#]/);
  const code = commentIndex >= 0 ? line.slice(0, commentIndex) : line;
  const comment = commentIndex >= 0 ? line.slice(commentIndex) : '';
  const tokens = code.split(/(\s+|,|\(|\))/g).filter(Boolean);
  return (
    <div className={`syntax-line ${activeLine === index + 1 ? 'is-active' : ''}`} key={`${index}-${line}`}>
      {tokens.map((token, tokenIndex) => {
        const normalized = token.toLowerCase();
        const cls = /^\s+$/.test(token) ? 'space' : token === ',' || token === '(' || token === ')' ? 'punctuation' : token.endsWith(':') ? 'label' : /^(add|sub|addi|lw|sw|beq|nop)$/.test(normalized) ? 'opcode' : /^([a-z]+|x\d+|\d+|-\d+)$/.test(normalized) ? 'operand' : '';
        return <span className={cls} key={`${tokenIndex}-${token}`}>{token}</span>;
      })}
      {comment && <span className="comment">{comment}</span>}
      {!line && <span>&nbsp;</span>}
    </div>
  );
}

function PipelineCard({ stage, data, currentLine }: { stage: StageName; data: PipelineSlot | null | undefined; currentLine: number | null }) {
  const meta = STAGE_META[stage];
  const isHazard = data?.annotation?.includes('stall');
  const isForward = data?.annotation?.includes('forward');
  return (
    <article className={`pipeline-card ${data ? 'is-live' : 'is-empty'} ${isHazard ? 'is-hazard' : ''} ${isForward ? 'is-forward' : ''}`}>
      <div className="stage-topline">
        <span className="stage-index">{meta.short}</span>
        <span className="stage-name">{meta.label}</span>
        {data && <span className="stage-dot" />}
      </div>
      <div className="stage-instruction">{data ? data.instruction.raw : '— bubble —'}</div>
      <div className="stage-note">{data ? data.annotation ?? meta.note : 'pipeline aguardando sinal'}</div>
      {data && currentLine === data.instruction.line && <span className="line-badge">linha {data.instruction.line}</span>}
    </article>
  );
}

function App() {
  const initialCode = useMemo(() => {
    const hash = window.location.hash.replace(/^#program=/, '');
    return hash ? decodeShare(hash) ?? DEFAULT_CODE : DEFAULT_CODE;
  }, []);
  const [code, setCode] = useState(initialCode);
  const [forwarding, setForwarding] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [shareState, setShareState] = useState<'idle' | 'copied'>('idle');
  const [activeExample, setActiveExample] = useState('hazard-lab');
  const [snapshot, setSnapshot] = useState<CpuSnapshot | null>(null);
  const [editorScroll, setEditorScroll] = useState(0);

  const assembly = useMemo(() => assemble(code), [code]);
  const simulator = useMemo(() => new CpuSimulator(assembly.instructions, forwarding), [assembly.instructions, forwarding]);
  const currentSnapshot = snapshot ?? simulator.getSnapshot();
  const activeLine = STAGES.map((stage) => currentSnapshot.pipeline[stage]?.instruction.line).find(Boolean) ?? null;
  const codeLines = code.split('\n');

  useEffect(() => {
    setSnapshot(simulator.getSnapshot());
    setIsRunning(false);
  }, [simulator]);

  useEffect(() => {
    if (!isRunning || assembly.errors.length) return undefined;
    const timer = window.setInterval(() => {
      const next = simulator.step();
      setSnapshot(next);
      if (next.halted) setIsRunning(false);
    }, 720);
    return () => window.clearInterval(timer);
  }, [assembly.errors.length, isRunning, simulator]);

  const updateSnapshot = (next: CpuSnapshot) => setSnapshot(next);
  const step = () => {
    if (assembly.errors.length) return;
    updateSnapshot(simulator.step());
  };
  const reset = () => {
    setIsRunning(false);
    updateSnapshot(simulator.reset());
  };
  const rewind = () => {
    setIsRunning(false);
    updateSnapshot(simulator.rewind());
  };
  const toggleRun = () => {
    if (assembly.errors.length) return;
    if (currentSnapshot.halted) {
      reset();
      setIsRunning(true);
      return;
    }
    setIsRunning((running) => !running);
  };
  const loadExample = (id: string, exampleCode: string) => {
    setIsRunning(false);
    setActiveExample(id);
    setCode(exampleCode);
  };
  const share = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#program=${encodeShare(code)}`;
    window.history.replaceState({}, '', shareUrl);
    try {
      await navigator.clipboard?.writeText(shareUrl);
    } catch {
      // The URL is still updated when clipboard permission is unavailable.
    }
    setShareState('copied');
    window.setTimeout(() => setShareState('idle'), 2200);
  };

  const visibleMemory = Object.entries(currentSnapshot.memory).sort(([a], [b]) => Number(a) - Number(b)).slice(0, 8);
  const latestEvent = currentSnapshot.events[0];
  const ipc = currentSnapshot.cycle ? (currentSnapshot.stats.instructionsCompleted / currentSnapshot.cycle).toFixed(2) : '0.00';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true"><span>●</span><i /><span>●</span><i /><span>●</span><i /><span>●</span><i /><span>●</span></div>
          <div><div className="brand-name">CPU <em>PLAYGROUND</em></div><div className="brand-caption">visual architecture lab / rev 01</div></div>
        </div>
        <div className="topbar-right">
          <span className="support-chip"><span className="status-dot" /> browser-native / no setup</span>
          <a className="github-link" href="https://github.com" target="_blank" rel="noreferrer">GitHub <span>↗</span></a>
        </div>
      </header>

      <main className="main-frame">
        <section className="intro-row">
          <div>
            <p className="eyebrow">MICROARCHITECTURE, MADE VISIBLE</p>
            <h1>Veja a CPU <span>pensar.</span></h1>
            <p className="intro-copy">Escreva assembly. Injete uma instrução. Observe o sinal atravessar o pipeline — com os conflitos que normalmente ficam escondidos.</p>
          </div>
          <div className="session-card">
            <div className="session-label">CURRENT SESSION</div>
            <div className="session-name">{EXAMPLES.find((example) => example.id === activeExample)?.title ?? 'custom program'}</div>
            <div className="session-meta"><span>RV32I / simplified</span><span>•</span><span>{assembly.instructions.length} instructions</span></div>
          </div>
        </section>

        <div className="workspace">
          <section className="panel editor-panel">
            <div className="panel-header">
              <div><p className="eyebrow">01 / INPUT</p><h2>Assembly editor</h2></div>
              <div className="editor-actions"><span className="language-badge">RISC-V · RV32I</span><button className="text-button" onClick={share}>{shareState === 'copied' ? 'Link copied ✓' : 'Share program ↗'}</button></div>
            </div>
            <div className="editor-shell">
              <div className="line-numbers" style={{ transform: `translateY(-${editorScroll}px)` }}>{codeLines.map((_, index) => <span className={activeLine === index + 1 ? 'active-line-number' : ''} key={index}>{String(index + 1).padStart(2, '0')}</span>)}</div>
              <div className="syntax-layer" style={{ transform: `translateY(-${editorScroll}px)` }}>{codeLines.map((line, index) => syntaxLine(line, index, activeLine))}</div>
              <textarea
                aria-label="Assembly code editor"
                className="code-input"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                onScroll={(event) => setEditorScroll(event.currentTarget.scrollTop)}
                spellCheck={false}
              />
            </div>
            <div className="editor-status">
              {assembly.errors.length > 0 ? <><span className="error-icon">!</span><strong>{assembly.errors.length} error{assembly.errors.length > 1 ? 's' : ''}</strong><span>{assembly.errors[0].message} · linha {assembly.errors[0].line}</span></> : <><span className="success-icon">✓</span><strong>Assembly válido</strong><span>labels resolvidos / pronto para injetar</span></>}
            </div>
            <div className="editor-hint"><span>⌘</span><span>Edite livremente e use <strong>Step</strong> para controlar o tempo.</span><span className="hint-right">comments: # ou ;</span></div>
          </section>

          <section className="panel cpu-panel">
            <div className="panel-header cpu-header">
              <div><p className="eyebrow">02 / EXECUTION TRACE</p><h2>Pipeline live view</h2></div>
              <div className={`cycle-beacon ${isRunning ? 'is-running' : ''}`}><span className="beacon-ring" /><div><span className="beacon-label">CYCLE</span><strong>{String(currentSnapshot.cycle).padStart(2, '0')}</strong></div><span className="beacon-state">{currentSnapshot.halted ? 'HALTED' : isRunning ? 'RUNNING' : 'PAUSED'}</span></div>
            </div>
            <div className="control-bar">
              <button className={`primary-button ${isRunning ? 'pause' : ''}`} onClick={toggleRun} disabled={assembly.errors.length > 0}><span>{isRunning ? 'Ⅱ' : '▶'}</span>{isRunning ? 'Pause' : 'Run'}</button>
              <button className="control-button" onClick={step} disabled={assembly.errors.length > 0 || currentSnapshot.halted}><span>→</span> Step</button>
              <button className="control-button" onClick={rewind} disabled={!simulator.canRewind()}><span>↶</span> Rewind</button>
              <button className="control-button quiet" onClick={reset}><span>↺</span> Reset</button>
              <label className="toggle-control"><input type="checkbox" checked={forwarding} onChange={(event) => setForwarding(event.target.checked)} /><span className="toggle-track" /><span>forwarding <b>{forwarding ? 'ON' : 'OFF'}</b></span></label>
            </div>
            <div className="telemetry-grid">
              <div className="telemetry-cell"><span>PROGRAM COUNTER</span><strong>0x{(currentSnapshot.pc * 4).toString(16).padStart(4, '0').toUpperCase()}</strong><small>next fetch</small></div>
              <div className="telemetry-cell"><span>IPC</span><strong>{ipc}</strong><small>instructions / cycle</small></div>
              <div className="telemetry-cell warning"><span>HAZARDS</span><strong>{currentSnapshot.stats.hazards.toString().padStart(2, '0')}</strong><small>{currentSnapshot.stats.stalls} stalls injected</small></div>
              <div className="telemetry-cell cache"><span>CACHE</span><strong>{currentSnapshot.cache.hits}H <i>/</i> {currentSnapshot.cache.misses}M</strong><small>direct-mapped view</small></div>
            </div>
            <div className="pipeline-heading"><span>FIVE-STAGE DATAPATH</span><span className="pipeline-mode"><i className="legend-dot mint" /> live signal <i className="legend-dot amber" /> hazard</span></div>
            <div className="pipeline-rail">{STAGES.map((stage) => <PipelineCard key={stage} stage={stage} data={currentSnapshot.pipeline[stage]} currentLine={activeLine} />)}</div>
            <div className="signal-line"><span className="signal-start" />{isRunning && <span className="signal-pulse" />}<span className="signal-end" /></div>
            {latestEvent && <div className={`event-banner ${latestEvent.type}`}><span className="event-mark">{latestEvent.type === 'hazard' ? '!' : latestEvent.type === 'forward' ? '↗' : latestEvent.type === 'memory' ? '◫' : latestEvent.type === 'control' ? '⌁' : '·'}</span><div><strong>{latestEvent.title}</strong><span>{latestEvent.detail}</span></div><small>cycle {String(latestEvent.cycle).padStart(2, '0')}</small></div>}
          </section>
        </div>

        <div className="lower-grid">
          <section className="panel state-panel">
            <div className="panel-header compact"><div><p className="eyebrow">03 / STATE</p><h2>Register bank</h2></div><span className="read-only-label">read / write</span></div>
            <div className="register-grid">{[5, 6, 7, 8, 9, 10, 11, 12].map((register) => <div className={`register-cell ${currentSnapshot.regs[register] !== 0 ? 'has-value' : ''}`} key={register}><span>{registerName(register).split(' ')[0]}</span><strong>{formatValue(currentSnapshot.regs[register])}</strong><small>x{register}</small></div>)}</div>
            <div className="state-footer"><span>stack pointer <strong>{currentSnapshot.regs[2]}</strong></span><span>zero register <strong>0</strong></span><span className="mint-text">{currentSnapshot.stats.forwards} forwarded</span></div>
          </section>
          <section className="panel memory-panel">
            <div className="panel-header compact"><div><p className="eyebrow">04 / DATA BUS</p><h2>Memory + cache</h2></div><span className={`cache-pill ${currentSnapshot.cache.lastResult ?? ''}`}>{currentSnapshot.cache.lastResult ? `last ${currentSnapshot.cache.lastResult}` : 'waiting'}</span></div>
            <div className="memory-table"><div className="memory-row table-head"><span>ADDRESS</span><span>VALUE</span><span>LINE</span><span>STATE</span></div>{visibleMemory.map(([address, value]) => <div className="memory-row" key={address}><span>0x{Number(address).toString(16).padStart(4, '0').toUpperCase()}</span><strong>{value}</strong><span>{Math.floor(Number(address) / 16)}</span><span className={Number(address) === currentSnapshot.cache.lastAddress ? 'memory-live' : ''}>{Number(address) === currentSnapshot.cache.lastAddress ? 'active' : 'resident'}</span></div>)}</div>
            <div className="cache-footer"><span className="cache-track"><i style={{ width: `${Math.min(100, currentSnapshot.cache.touchedLines.length * 12.5)}%` }} /></span><span>{currentSnapshot.cache.touchedLines.length}/8 cache lines touched</span></div>
          </section>
          <section className="panel events-panel">
            <div className="panel-header compact"><div><p className="eyebrow">05 / OBSERVABILITY</p><h2>Event stream</h2></div><span className="live-label"><i /> live</span></div>
            <div className="events-list">{currentSnapshot.events.slice(0, 5).map((event, index) => <div className={`event-row ${event.type}`} key={`${event.cycle}-${event.title}-${index}`}><span className="event-cycle">{String(event.cycle).padStart(2, '0')}</span><span className="event-type">{event.type}</span><div><strong>{event.title}</strong><small>{event.detail}</small></div></div>)}</div>
          </section>
        </div>

        <section className="examples-section">
          <div className="section-heading"><div><p className="eyebrow">TEACHING LIBRARY</p><h2>Comece por um experimento.</h2></div><p>Exemplos curados para tornar cada conceito observável.</p></div>
          <div className="examples-row">{EXAMPLES.map((example) => <button className={`example-card ${example.accent} ${activeExample === example.id ? 'selected' : ''}`} key={example.id} onClick={() => loadExample(example.id, example.code)}><div className="example-card-top"><span>{example.kicker}</span><span className="load-arrow">↗</span></div><h3>{example.title}</h3><p>{example.description}</p><div className="example-code">{example.code.split('\n').slice(0, 2).join('  ·  ')}</div><div className="example-lesson"><span>lesson</span>{example.lesson}</div></button>)}</div>
        </section>
      </main>

      <footer className="footer"><span>CPU PLAYGROUND / OPEN EDUCATIONAL TOOL</span><span>built for the curious mind <b>·</b> {new Date().getFullYear()}</span></footer>
    </div>
  );
}

export default App;

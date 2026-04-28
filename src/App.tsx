/**
 * App — RE → DFA Educational Tool
 * 2-Step Pipeline: RE → ε-NFA (Thompson's) → DFA (Subset Construction + Minimization)
 */
import { useState } from 'react';
import type { Automaton, DFA, EpsilonClosureEntry, SubsetRow } from './engine/types';
import { parseRegex, extractAlphabet } from './engine/parser';
import { thompsonConstruction } from './engine/thompson';
import { subsetConstruction } from './engine/subsetConstruction';
import { minimizeDFA } from './engine/minimization';
import AutomatonDiagram from './components/AutomatonDiagram';
import TransitionTable from './components/TransitionTable';

type Step = 0 | 1 | 2;

export default function App() {
  const [regex, setRegex] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(0);
  const [epsilonNFA, setEpsilonNFA] = useState<Automaton | null>(null);
  const [dfaData, setDfaData] = useState<DFA | null>(null);
  const [closureTable, setClosureTable] = useState<EpsilonClosureEntry[]>([]);
  const [subsetTable, setSubsetTable] = useState<SubsetRow[]>([]);
  const [parsedInfo, setParsedInfo] = useState<{ postfix: string; withConcat: string } | null>(null);

  function reset() {
    setStep(0); setEpsilonNFA(null); setDfaData(null);
    setClosureTable([]); setSubsetTable([]); setParsedInfo(null); setError(null);
  }

  function runConversion(re: string) {
    try {
      const parsed = parseRegex(re);
      const alphabet = extractAlphabet(re);
      const eNFA = thompsonConstruction(parsed.postfix, alphabet);
      setEpsilonNFA(eNFA);
      setParsedInfo(parsed);

      const { dfa: rawDfa, closureTable: ct, constructionTable: st } = subsetConstruction(eNFA);
      const minDfa = minimizeDFA(rawDfa);
      setDfaData(minDfa);
      setClosureTable(ct);
      setSubsetTable(st);
      setStep(2);
      setError(null);
    } catch (e: any) {
      setError(e.message || 'Invalid regular expression');
    }
  }

  function doStep1(re: string) {
    try {
      const parsed = parseRegex(re);
      const alphabet = extractAlphabet(re);
      const eNFA = thompsonConstruction(parsed.postfix, alphabet);
      setEpsilonNFA(eNFA);
      setParsedInfo(parsed);
      setStep(1);
      setError(null);
    } catch (e: any) {
      setError(e.message || 'Invalid regular expression');
    }
  }

  function doStep2() {
    if (!epsilonNFA) return;
    const { dfa: rawDfa, closureTable: ct, constructionTable: st } = subsetConstruction(epsilonNFA);
    const minDfa = minimizeDFA(rawDfa);
    setDfaData(minDfa);
    setClosureTable(ct);
    setSubsetTable(st);
    setStep(2);
  }

  function nextStep() {
    if (step === 0) doStep1(regex);
    else if (step === 1) doStep2();
  }

  const EXAMPLES = ['a|b', 'a*b', '(a|b)*', '(a|b)*abb', 'a(b|c)*', 'ab|cd'];

  return (
    <div className="min-h-screen bg-surface-900 text-white">
      <header className="border-b border-white/10 bg-surface-800/50 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cyan-400">RE → DFA Converter</h1>
            <p className="text-xs text-slate-500 mt-0.5">RE → ε-NFA → DFA | Educational Tool</p>
          </div>
          <div className="text-xs text-slate-600">Automata Theory</div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* INPUT */}
        <section className="bg-surface-800/40 rounded-xl border border-white/10 p-6">
          <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4">Input Regular Expression</h2>
          <div className="flex gap-3 mb-3">
            <input type="text" value={regex}
              onChange={e => { setRegex(e.target.value); setError(null); }}
              onKeyDown={e => { if (e.key === 'Enter') runConversion(regex); }}
              placeholder="e.g. (a|b)*abb"
              className="flex-1 px-4 py-2.5 rounded-lg bg-surface-700 border border-white/10 text-white font-mono text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-400/50" />
            <button onClick={() => runConversion(regex)} className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold">Convert All</button>
            <button onClick={nextStep} disabled={step >= 2} className="px-5 py-2.5 rounded-lg bg-surface-600 hover:bg-surface-500 text-slate-300 text-sm border border-white/10 disabled:opacity-40 disabled:cursor-not-allowed">Next Step →</button>
            <button onClick={() => { reset(); setRegex(''); }} className="px-4 py-2.5 rounded-lg bg-surface-600 hover:bg-surface-500 text-slate-400 text-sm border border-white/10">Reset</button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-500">Examples:</span>
            {EXAMPLES.map(ex => (
              <button key={ex} onClick={() => { setRegex(ex); runConversion(ex); }}
                className={`px-2.5 py-1 rounded text-xs font-mono border ${regex === ex ? 'bg-cyan-600/20 text-cyan-300 border-cyan-400/30' : 'bg-surface-700 border-white/5 text-slate-400 hover:text-cyan-300 hover:border-cyan-400/30'}`}>
                {ex}
              </button>
            ))}
          </div>
          {error && <div className="mt-3 px-4 py-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-sm text-rose-400">{error}</div>}
          {parsedInfo && (
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="px-3 py-2 rounded-lg bg-surface-700/50 border border-white/5">
                <span className="text-slate-500">With concat: </span><span className="text-cyan-300 font-mono">{parsedInfo.withConcat}</span>
              </div>
              <div className="px-3 py-2 rounded-lg bg-surface-700/50 border border-white/5">
                <span className="text-slate-500">Postfix: </span><span className="text-cyan-300 font-mono">{parsedInfo.postfix}</span>
              </div>
            </div>
          )}
        </section>

        {/* STEP 1: ε-NFA */}
        {step >= 1 && epsilonNFA && (
          <section className="bg-surface-800/40 rounded-xl border border-cyan-400/20 p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="px-2.5 py-1 rounded-full bg-cyan-400/10 text-cyan-400 text-xs font-bold">Step 1</span>
              <h2 className="text-base font-bold text-slate-200">RE → ε-NFA (Thompson's Construction)</h2>
            </div>
            <p className="text-sm text-slate-400 mb-4">
              ε-NFA with <strong className="text-white">{epsilonNFA.states.length} states</strong> and <strong className="text-white">{epsilonNFA.transitions.length} transitions</strong>.
              Start: <code className="text-emerald-400">q{epsilonNFA.startState}</code>, Accept: <code className="text-emerald-400">q{epsilonNFA.acceptStates[0]}</code>.
            </p>
            {/* Diagram centered, full width */}
            <div className="flex justify-center mb-6">
              <AutomatonDiagram automaton={epsilonNFA} colorScheme="cyan" />
            </div>
            {/* Transition table below */}
            <TransitionTable automaton={epsilonNFA} showEpsilon={true} title="ε-NFA Transition Table" />
          </section>
        )}

        {/* STEP 2: DFA */}
        {step >= 2 && dfaData && (
          <section className="bg-surface-800/40 rounded-xl border border-violet-400/20 p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="px-2.5 py-1 rounded-full bg-violet-400/10 text-violet-400 text-xs font-bold">Step 2</span>
              <h2 className="text-base font-bold text-slate-200">ε-NFA → DFA (Subset Construction + Minimization)</h2>
            </div>
            <p className="text-sm text-slate-400 mb-4">
              Minimized DFA with <strong className="text-white">{dfaData.states.length} states</strong>.
              Accept: {dfaData.acceptStates.map(s => <code key={s} className="text-emerald-400 mx-0.5">q{s}</code>)}.
            </p>
            {/* DFA Diagram centered, full width */}
            <div className="flex justify-center mb-6">
              <AutomatonDiagram dfa={dfaData} colorScheme="purple" />
            </div>
            {/* DFA Transition table */}
            <TransitionTable dfa={dfaData} title="Minimized DFA Transition Table" />

            {/* 5-Tuple Formal Definition */}
            <div className="mt-6 p-5 rounded-lg bg-surface-700/30 border border-violet-400/10">
              <h4 className="text-sm font-bold text-violet-300 mb-3">Formal Definition — DFA = (Q, Σ, δ, q₀, F)</h4>
              <div className="space-y-2 text-sm font-mono">
                <div className="flex gap-3">
                  <span className="text-slate-400 w-8 shrink-0">Q</span>
                  <span className="text-white">= {'{'} {dfaData.states.map(s => `q${s.id}`).join(', ')} {'}'}</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-400 w-8 shrink-0">Σ</span>
                  <span className="text-white">= {'{'} {dfaData.alphabet.join(', ')} {'}'}</span>
                </div>
                <div className="flex gap-3 items-start">
                  <span className="text-slate-400 w-8 shrink-0">δ</span>
                  <div className="text-white">
                    <span>= {'{'} </span>
                    {dfaData.transitions.map((t, idx) => (
                      <span key={idx}>
                        <span className="text-slate-400">δ(</span>
                        <span className="text-violet-300">q{t.from}</span>
                        <span className="text-slate-400">, </span>
                        <span className="text-cyan-300">{t.symbol}</span>
                        <span className="text-slate-400">) = </span>
                        <span className="text-emerald-400">q{t.to}</span>
                        {idx < dfaData.transitions.length - 1 && <span className="text-slate-500">,{' '}</span>}
                      </span>
                    ))}
                    <span> {'}'}</span>
                  </div>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-400 w-8 shrink-0">q₀</span>
                  <span className="text-emerald-400">= q{dfaData.startState}</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-400 w-8 shrink-0">F</span>
                  <span className="text-emerald-400">= {'{'} {dfaData.acceptStates.map(s => `q${s}`).join(', ')} {'}'}</span>
                </div>
              </div>
            </div>

            {/* ε-Closure and Subset tables in a collapsible details section */}
            <details className="mt-6">
              <summary className="text-sm font-semibold text-slate-400 cursor-pointer hover:text-slate-200">
                Show Construction Details (ε-Closure & Subset Tables)
              </summary>
              <div className="mt-4 space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-300 mb-2">ε-Closure Table</h4>
                  <div className="overflow-x-auto border border-white/10 rounded-lg max-h-60 overflow-y-auto">
                    <table className="w-full text-xs font-mono border-collapse">
                      <thead className="sticky top-0"><tr className="bg-surface-700">
                        <th className="px-3 py-2 text-left text-slate-400 border-b border-white/10">State</th>
                        <th className="px-3 py-2 text-left text-amber-400 border-b border-white/10">ε-closure</th>
                      </tr></thead>
                      <tbody>
                        {closureTable.map(e => (
                          <tr key={e.state} className="border-b border-white/5 hover:bg-white/5">
                            <td className="px-3 py-2 text-cyan-300">q{e.state}</td>
                            <td className="px-3 py-2 text-slate-300">{'{' + e.closure.map(s => `q${s}`).join(', ') + '}'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-300 mb-2">Subset Construction Table</h4>
                  <div className="overflow-x-auto border border-white/10 rounded-lg">
                    <table className="w-full text-xs font-mono border-collapse">
                      <thead><tr className="bg-surface-700">
                        <th className="px-3 py-2 text-left text-slate-400 border-b border-white/10">DFA State</th>
                        <th className="px-3 py-2 text-left text-violet-400 border-b border-white/10">NFA States</th>
                        {dfaData.alphabet.map(a => <th key={a} className="px-3 py-2 text-center text-slate-400 border-b border-white/10">δ(·, {a})</th>)}
                      </tr></thead>
                      <tbody>
                        {subsetTable.map(row => {
                          const isAcc = dfaData.acceptStates.includes(row.dfaStateId);
                          const isSt = row.dfaStateId === dfaData.startState;
                          const pfx = (isSt ? '→' : '') + (isAcc ? '*' : '');
                          return (
                            <tr key={row.dfaStateId} className="border-b border-white/5 hover:bg-white/5">
                              <td className="px-3 py-2 text-violet-300 whitespace-nowrap">
                                {pfx && <span className="text-emerald-400 mr-1">{pfx}</span>}q{row.dfaStateId}
                              </td>
                              <td className="px-3 py-2 text-slate-400">{'{' + row.nfaStates.map(s => `q${s}`).join(', ') + '}'}</td>
                              {dfaData.alphabet.map(a => {
                                const t = row.transitions.find(tr => tr.symbol === a);
                                return <td key={a} className="px-3 py-2 text-center">
                                  {t ? <div className="text-slate-300">q{t.targetDfaId}</div> : <span className="text-slate-600">∅</span>}
                                </td>;
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </details>
          </section>
        )}

        {step > 0 && (
          <div className="flex items-center justify-center gap-2 py-4">
            {[1, 2].map(s => (
              <div key={s} className={`px-3 py-1.5 rounded-full text-xs font-medium ${step >= s ? 'bg-cyan-400/10 text-cyan-400' : 'bg-surface-700 text-slate-600'}`}>
                Step {s}: {s === 1 ? 'ε-NFA' : 'DFA'} {step >= s ? '✓' : ''}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

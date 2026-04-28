/**
 * TransitionTable — Renders a transition table for any automaton.
 * Shows states as rows, symbols as columns, targets as cell values.
 */

import type { Automaton, DFA } from '../engine/types';

interface Props {
  automaton?: Automaton | null;
  dfa?: DFA | null;
  showEpsilon?: boolean;
  title?: string;
}

export default function TransitionTable({ automaton, dfa, showEpsilon = false, title }: Props) {
  if (!automaton && !dfa) return null;

  // Build the table data
  let stateIds: number[] = [];
  let stateLabel = (id: number) => `q${id}`;
  let alphabet: string[] = [];
  let startState = 0;
  let acceptStates = new Set<number>();
  let transMap = new Map<string, Set<string>>(); // "stateId-symbol" → set of target labels

  if (dfa) {
    stateIds = dfa.states.map(s => s.id);
    stateLabel = (id: number) => {
      const s = dfa.states.find(st => st.id === id);
      return s ? `q${s.id}` : `q${id}`;
    };
    alphabet = dfa.alphabet;
    startState = dfa.startState;
    acceptStates = new Set(dfa.acceptStates);

    for (const t of dfa.transitions) {
      const key = `${t.from}-${t.symbol}`;
      if (!transMap.has(key)) transMap.set(key, new Set());
      transMap.get(key)!.add(stateLabel(t.to));
    }
  } else if (automaton) {
    stateIds = automaton.states;
    alphabet = showEpsilon ? [...automaton.alphabet, 'ε'] : automaton.alphabet;
    startState = automaton.startState;
    acceptStates = new Set(automaton.acceptStates);

    for (const t of automaton.transitions) {
      if (!showEpsilon && t.symbol === 'ε') continue;
      const key = `${t.from}-${t.symbol}`;
      if (!transMap.has(key)) transMap.set(key, new Set());
      transMap.get(key)!.add(`q${t.to}`);
    }
  }

  return (
    <div>
      {title && <h4 className="text-sm font-semibold text-slate-300 mb-2">{title}</h4>}
      <div className="overflow-x-auto border border-white/10 rounded-lg">
        <table className="w-full text-xs font-mono border-collapse">
          <thead>
            <tr className="bg-surface-700">
              <th className="px-3 py-2 text-left text-slate-400 border-b border-white/10">State</th>
              {alphabet.map(a => (
                <th key={a} className={`px-3 py-2 text-center border-b border-white/10 ${a === 'ε' ? 'text-amber-400' : 'text-slate-400'}`}>{a}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stateIds.map(id => {
              const isStart = id === startState;
              const isAccept = acceptStates.has(id);
              const prefix = (isStart ? '→' : '') + (isAccept ? '*' : '');
              const label = dfa ? stateLabel(id) : `q${id}`;

              return (
                <tr key={id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="px-3 py-2 text-cyan-300 whitespace-nowrap">
                    {prefix && <span className="text-emerald-400 mr-1">{prefix}</span>}
                    {label}
                    {dfa && (
                      <span className="text-slate-500 ml-1 text-[10px]">
                        {dfa.states.find(s => s.id === id)?.label}
                      </span>
                    )}
                  </td>
                  {alphabet.map(a => {
                    const key = `${id}-${a}`;
                    const targets = transMap.get(key);
                    const cellText = targets ? `{${[...targets].join(', ')}}` : '∅';
                    return (
                      <td key={a} className={`px-3 py-2 text-center ${targets ? 'text-slate-300' : 'text-slate-600'}`}>
                        {cellText}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

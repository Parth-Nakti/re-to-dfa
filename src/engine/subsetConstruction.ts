/**
 * Subset Construction — ε-NFA → DFA (direct, no intermediate NFA)
 *
 * Standard textbook algorithm with ε-closures:
 *   DFA start = ε-closure({ε-NFA start})
 *   δ_DFA(S, a) = ε-closure( move(S, a) )
 *   S is accepting if S ∩ F_εNFA ≠ ∅
 */
import type { Automaton, DFA, DFAState, Transition, EpsilonClosureEntry, SubsetRow } from './types';

/** Compute ε-closure of a set of states */
function epsilonClosure(stateIds: number[], transitions: Transition[]): number[] {
  const result = new Set(stateIds);
  const stack = [...stateIds];
  while (stack.length > 0) {
    const s = stack.pop()!;
    for (const t of transitions) {
      if (t.from === s && t.symbol === 'ε' && !result.has(t.to)) {
        result.add(t.to);
        stack.push(t.to);
      }
    }
  }
  return [...result].sort((a, b) => a - b);
}

function setKey(s: number[]): string { return s.join(','); }
function setLabel(s: number[]): string {
  if (s.length === 0) return '∅';
  return '{' + s.map(x => `q${x}`).join(', ') + '}';
}

/**
 * Build DFA directly from ε-NFA using subset construction with ε-closures.
 * Also returns the ε-closure table and construction steps for display.
 */
export function subsetConstruction(enfa: Automaton): {
  dfa: DFA;
  closureTable: EpsilonClosureEntry[];
  constructionTable: SubsetRow[];
} {
  const { states, transitions, startState, acceptStates, alphabet } = enfa;

  // Compute ε-closure table for display
  const closureTable: EpsilonClosureEntry[] = states.map(s => ({
    state: s,
    closure: epsilonClosure([s], transitions),
  }));

  // Build transition lookup: state → symbol → set of targets (non-ε only)
  const transMap = new Map<number, Map<string, Set<number>>>();
  for (const t of transitions) {
    if (t.symbol === 'ε') continue;
    if (!transMap.has(t.from)) transMap.set(t.from, new Map());
    const m = transMap.get(t.from)!;
    if (!m.has(t.symbol)) m.set(t.symbol, new Set());
    m.get(t.symbol)!.add(t.to);
  }

  // move(S, a) = union of δ(q, a) for q ∈ S (non-ε transitions only)
  function move(stateSet: number[], symbol: string): number[] {
    const result = new Set<number>();
    for (const q of stateSet) {
      const m = transMap.get(q);
      if (m) {
        const targets = m.get(symbol);
        if (targets) for (const t of targets) result.add(t);
      }
    }
    return [...result].sort((a, b) => a - b);
  }

  // DFA construction
  const startClosure = epsilonClosure([startState], transitions);
  let nextId = 0;
  const keyToId = new Map<string, number>();
  const dfaStates: DFAState[] = [];
  const dfaTransitions: Transition[] = [];
  const constructionTable: SubsetRow[] = [];
  const queue: number[][] = [];

  const startDFA: DFAState = {
    id: nextId++,
    label: setLabel(startClosure),
    nfaStateIds: startClosure,
    isAccepting: startClosure.some(s => acceptStates.includes(s)),
  };
  keyToId.set(setKey(startClosure), startDFA.id);
  dfaStates.push(startDFA);
  queue.push(startClosure);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentId = keyToId.get(setKey(current))!;
    const currentDFA = dfaStates.find(s => s.id === currentId)!;
    const rowTransitions: SubsetRow['transitions'] = [];

    for (const a of alphabet) {
      const moveResult = move(current, a);
      if (moveResult.length === 0) continue;

      const targetClosure = epsilonClosure(moveResult, transitions);
      if (targetClosure.length === 0) continue;

      const targetKey = setKey(targetClosure);
      let targetId: number;

      if (keyToId.has(targetKey)) {
        targetId = keyToId.get(targetKey)!;
      } else {
        const newDFA: DFAState = {
          id: nextId++,
          label: setLabel(targetClosure),
          nfaStateIds: targetClosure,
          isAccepting: targetClosure.some(s => acceptStates.includes(s)),
        };
        keyToId.set(targetKey, newDFA.id);
        dfaStates.push(newDFA);
        queue.push(targetClosure);
        targetId = newDFA.id;
      }

      dfaTransitions.push({ from: currentId, to: targetId, symbol: a });
      const td = dfaStates.find(s => s.id === targetId)!;
      rowTransitions.push({
        symbol: a,
        targetNfaStates: targetClosure,
        targetDfaId: targetId,
        targetDfaLabel: td.label,
      });
    }

    constructionTable.push({
      dfaStateId: currentId,
      dfaLabel: currentDFA.label,
      nfaStates: current,
      transitions: rowTransitions,
    });
  }

  return {
    dfa: {
      states: dfaStates,
      transitions: dfaTransitions,
      startState: 0,
      acceptStates: dfaStates.filter(s => s.isAccepting).map(s => s.id),
      alphabet,
    },
    closureTable,
    constructionTable,
  };
}

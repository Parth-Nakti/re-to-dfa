import type { DFA, DFAState, Transition } from './types';

export function minimizeDFA(dfa: DFA): DFA {
  const { states, transitions, startState, acceptStates, alphabet } = dfa;
  if (states.length <= 1) return dfa;

  // Build transition lookup
  const transMap = new Map<string, number>();
  for (const t of transitions) {
    transMap.set(`${t.from}-${t.symbol}`, t.to);
  }
  function getTarget(sid: number, sym: string): number {
    return transMap.get(`${sid}-${sym}`) ?? -1;
  }

  const acceptSet = new Set(acceptStates);
  const stateIds = states.map(s => s.id);

  // Initial partition: accepting vs non-accepting
  const acc = stateIds.filter(id => acceptSet.has(id));
  const nonAcc = stateIds.filter(id => !acceptSet.has(id));
  let partitions: number[][] = [];
  if (nonAcc.length > 0) partitions.push(nonAcc);
  if (acc.length > 0) partitions.push(acc);

  // Build a fast stateId → partition index map
  let stateToPartition = new Map<number, number>();
  function rebuildMap() {
    stateToPartition = new Map();
    partitions.forEach((group, idx) => {
      for (const s of group) stateToPartition.set(s, idx);
    });
  }
  rebuildMap();

  // Refine until stable
  let changed = true;
  while (changed) {
    changed = false;
    const newPartitions: number[][] = [];

    for (const group of partitions) {
      if (group.length <= 1) { newPartitions.push(group); continue; }

      const subGroups = new Map<string, number[]>();
      for (const sid of group) {
        const sig = alphabet.map(a => {
          const target = getTarget(sid, a);
          return target === -1 ? -1 : stateToPartition.get(target) ?? -1;
        }).join(',');

        if (!subGroups.has(sig)) subGroups.set(sig, []);
        subGroups.get(sig)!.push(sid);
      }

      if (subGroups.size > 1) changed = true;
      for (const sg of subGroups.values()) newPartitions.push(sg);
    }

    partitions = newPartitions;
    rebuildMap();
  }

  // Reorder partitions so the one containing startState is index 0
  const startIdx = partitions.findIndex(g => g.includes(startState));
  if (startIdx > 0) {
    const tmp = partitions[0];
    partitions[0] = partitions[startIdx];
    partitions[startIdx] = tmp;
  }

  // Build old→new mapping
  const oldToNew = new Map<number, number>();
  partitions.forEach((group, idx) => {
    for (const s of group) oldToNew.set(s, idx);
  });

  // Build new states
  const newStates: DFAState[] = partitions.map((group, idx) => {
    const allNfa = new Set<number>();
    for (const id of group) {
      const st = states.find(s => s.id === id);
      if (st) for (const n of st.nfaStateIds) allNfa.add(n);
    }
    const nfaIds = [...allNfa].sort((a, b) => a - b);
    return {
      id: idx,
      label: '{' + nfaIds.map(n => `q${n}`).join(', ') + '}',
      nfaStateIds: nfaIds,
      isAccepting: group.some(s => acceptSet.has(s)),
    };
  });

  // Build new transitions
  const newTransitions: Transition[] = [];
  const seen = new Set<string>();
  for (const t of transitions) {
    const from = oldToNew.get(t.from)!;
    const to = oldToNew.get(t.to)!;
    const key = `${from}-${t.symbol}-${to}`;
    if (!seen.has(key)) {
      seen.add(key);
      newTransitions.push({ from, to, symbol: t.symbol });
    }
  }

  return {
    states: newStates,
    transitions: newTransitions,
    startState: 0,
    acceptStates: newStates.filter(s => s.isAccepting).map(s => s.id),
    alphabet,
  };
}

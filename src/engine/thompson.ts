/**
 * Thompson's Construction — RE → ε-NFA
 * States are renumbered so start state is always q0 (BFS order).
 */
import type { Automaton, Transition } from './types';

interface Fragment { start: number; accept: number; }

let counter = 0;
let allTrans: Transition[] = [];
function ns(): number { return counter++; }
function at(f: number, t: number, s: string) { allTrans.push({ from: f, to: t, symbol: s }); }

function literal(ch: string): Fragment { const s = ns(), a = ns(); at(s, a, ch); return { start: s, accept: a }; }
function union(A: Fragment, B: Fragment): Fragment {
  const s = ns(), a = ns();
  at(s, A.start, 'ε'); at(s, B.start, 'ε');
  at(A.accept, a, 'ε'); at(B.accept, a, 'ε');
  return { start: s, accept: a };
}
function concat(A: Fragment, B: Fragment): Fragment { at(A.accept, B.start, 'ε'); return { start: A.start, accept: B.accept }; }
function star(A: Fragment): Fragment {
  const s = ns(), a = ns();
  at(s, A.start, 'ε'); at(s, a, 'ε');
  at(A.accept, A.start, 'ε'); at(A.accept, a, 'ε');
  return { start: s, accept: a };
}
function plus(A: Fragment): Fragment {
  // A+ = one or more: like star but NO bypass (start→accept) so A must match at least once
  const s = ns(), a = ns();
  at(s, A.start, 'ε');             // enter A
  at(A.accept, A.start, 'ε');      // loop back
  at(A.accept, a, 'ε');            // exit to accept
  return { start: s, accept: a };
}

export function thompsonConstruction(postfix: string, alphabet: string[]): Automaton {
  counter = 0; allTrans = [];
  const stack: Fragment[] = [];

  for (const ch of postfix) {
    switch (ch) {
      case '.': { const B = stack.pop()!, A = stack.pop()!; stack.push(concat(A, B)); break; }
      case '|': { const B = stack.pop()!, A = stack.pop()!; stack.push(union(A, B)); break; }
      case '*': { const A = stack.pop()!; stack.push(star(A)); break; }
      case '+': { const A = stack.pop()!; stack.push(plus(A)); break; }
      default:  { stack.push(literal(ch)); break; }
    }
  }

  const result = stack.pop()!;

  // Renumber states via BFS so start = q0
  const oldToNew = new Map<number, number>();
  const visited = new Set<number>();
  const queue = [result.start];
  let nextId = 0;

  while (queue.length > 0) {
    const s = queue.shift()!;
    if (visited.has(s)) continue;
    visited.add(s);
    oldToNew.set(s, nextId++);
    for (const t of allTrans) {
      if (t.from === s && !visited.has(t.to)) queue.push(t.to);
    }
  }
  // Any unreachable states
  for (let i = 0; i < counter; i++) {
    if (!oldToNew.has(i)) oldToNew.set(i, nextId++);
  }

  const newTrans = allTrans.map(t => ({
    from: oldToNew.get(t.from)!,
    to: oldToNew.get(t.to)!,
    symbol: t.symbol,
  }));

  return {
    states: Array.from({ length: counter }, (_, i) => i),
    transitions: newTrans,
    startState: 0,
    acceptStates: [oldToNew.get(result.accept)!],
    alphabet,
  };
}

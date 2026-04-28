/**
 * Core types for the RE → DFA converter.
 * Simple, textbook-style data structures.
 */

export interface Transition {
  from: number;
  to: number;
  symbol: string; // 'ε' for epsilon transitions
}

/** Generic automaton (used for ε-NFA and NFA) */
export interface Automaton {
  states: number[];
  transitions: Transition[];
  startState: number;
  acceptStates: number[];
  alphabet: string[]; // excludes ε
}

/** DFA state = set of NFA states */
export interface DFAState {
  id: number;
  label: string;           // e.g. "{q0, q1}"
  nfaStateIds: number[];   // sorted
  isAccepting: boolean;
}

export interface DFA {
  states: DFAState[];
  transitions: Transition[];
  startState: number;
  acceptStates: number[];
  alphabet: string[];
}

/** For showing ε-closure table */
export interface EpsilonClosureEntry {
  state: number;
  closure: number[];
}

/** For showing subset construction steps */
export interface SubsetRow {
  dfaStateId: number;
  dfaLabel: string;
  nfaStates: number[];
  transitions: { symbol: string; targetNfaStates: number[]; targetDfaId: number; targetDfaLabel: string }[];
}

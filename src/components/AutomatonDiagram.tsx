/**
 * AutomatonDiagram — SVG graph using Dagre layout.
 *
 * CLEAN RENDERING RULES:
 * - Merge all symbols between same pair into ONE arrow (e.g. "a, b")
 * - Self-loops rendered above nodes
 * - Forward edges: straight lines
 * - Reverse edges (same pair, opposite direction): gentle curves
 * - Backward edges (right→left, spanning multiple nodes): routed below
 *   with STAGGERED heights to prevent overlap
 */
import { useMemo } from 'react';
import Dagre from '@dagrejs/dagre';
import type { Automaton, DFA } from '../engine/types';

interface Props {
  automaton?: Automaton | null;
  dfa?: DFA | null;
  colorScheme?: 'cyan' | 'purple';
}

interface NodePos { id: number; x: number; y: number; label: string; isStart: boolean; isAccept: boolean }
interface EdgeInfo {
  from: number; to: number; label: string;
  isSelf: boolean; isEpsilon: boolean;
  curveOffset: number; isBackward: boolean;
  backwardLevel: number; // 0=not backward, 1/2/3=arc height level
}

const R = 28;
const PAD = 60;

export default function AutomatonDiagram({ automaton, dfa, colorScheme = 'cyan' }: Props) {
  const { nodes, edges, width, height } = useMemo(() => {
    if (!automaton && !dfa) return { nodes: [] as NodePos[], edges: [] as EdgeInfo[], width: 400, height: 200 };

    let stateIds: number[] = [];
    const labels = new Map<number, string>();
    let trans: { from: number; to: number; symbol: string }[] = [];
    let start = 0;
    const acceptSet = new Set<number>();

    if (dfa) {
      stateIds = dfa.states.map(s => s.id);
      dfa.states.forEach(s => labels.set(s.id, `q${s.id}`));
      trans = dfa.transitions;
      start = dfa.startState;
      dfa.acceptStates.forEach(s => acceptSet.add(s));
    } else if (automaton) {
      stateIds = automaton.states;
      automaton.states.forEach(s => labels.set(s, `q${s}`));
      trans = automaton.transitions;
      start = automaton.startState;
      automaton.acceptStates.forEach(s => acceptSet.add(s));
    }

    if (stateIds.length === 0) return { nodes: [] as NodePos[], edges: [] as EdgeInfo[], width: 400, height: 200 };

    // Dagre layout
    const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', nodesep: 100, ranksep: 150, marginx: 60, marginy: 60 });
    stateIds.forEach(id => g.setNode(String(id), { width: 70, height: 70 }));
    const dagEdges = new Set<string>();
    trans.forEach(t => {
      const k = `${t.from}-${t.to}`;
      if (!dagEdges.has(k) && t.from !== t.to) { dagEdges.add(k); g.setEdge(String(t.from), String(t.to)); }
    });
    Dagre.layout(g);

    const nodeList: NodePos[] = stateIds.map(id => {
      const n = g.node(String(id));
      return { id, x: n.x, y: n.y, label: labels.get(id) || `${id}`, isStart: id === start, isAccept: acceptSet.has(id) };
    });

    const nodePos = new Map<number, { x: number; y: number }>();
    nodeList.forEach(n => nodePos.set(n.id, { x: n.x, y: n.y }));

    // ====== BUILD EDGES ======
    // Group symbols per ordered pair: merge all symbols into one label
    const pairSymbols = new Map<string, string[]>(); // "from->to" → symbols
    trans.forEach(t => {
      const k = `${t.from}->${t.to}`;
      if (!pairSymbols.has(k)) pairSymbols.set(k, []);
      const arr = pairSymbols.get(k)!;
      if (!arr.includes(t.symbol)) arr.push(t.symbol);
    });

    // Check reverse pairs
    const hasReverse = new Set<string>();
    pairSymbols.forEach((_, k) => {
      const [f, t] = k.split('->');
      if (f !== t && pairSymbols.has(`${t}->${f}`)) hasReverse.add(k);
    });

    // Separate ε and non-ε, then build visual edges
    const epsEdges: EdgeInfo[] = [];
    const symEdges: EdgeInfo[] = [];

    // Collect all backward edges to assign staggered levels
    const backwardEdgeKeys: { key: string; dist: number }[] = [];
    pairSymbols.forEach((_, k) => {
      const [fStr, tStr] = k.split('->');
      const from = parseInt(fStr), to = parseInt(tStr);
      if (from === to) return;
      const sp = nodePos.get(from), tp = nodePos.get(to);
      if (sp && tp && tp.x < sp.x - 20) {
        backwardEdgeKeys.push({ key: k, dist: Math.abs(sp.x - tp.x) });
      }
    });
    // Sort by distance (shortest arc first, tallest arc last)
    backwardEdgeKeys.sort((a, b) => a.dist - b.dist);
    const backwardLevelMap = new Map<string, number>();
    backwardEdgeKeys.forEach((e, i) => backwardLevelMap.set(e.key, i + 1));

    pairSymbols.forEach((symbols, k) => {
      const [fStr, tStr] = k.split('->');
      const from = parseInt(fStr), to = parseInt(tStr);
      const isSelf = from === to;

      const epsSyms = symbols.filter(s => s === 'ε');
      const nonEpsSyms = symbols.filter(s => s !== 'ε');

      const sp = nodePos.get(from), tp = nodePos.get(to);
      const isBackward = !isSelf && sp && tp && tp.x < sp.x - 20;
      const bLevel = backwardLevelMap.get(k) || 0;

      // Build merged visual edges
      const visualEdges: { label: string; isEps: boolean }[] = [];
      if (nonEpsSyms.length > 0) visualEdges.push({ label: nonEpsSyms.sort().join(', '), isEps: false });
      if (epsSyms.length > 0) visualEdges.push({ label: 'ε', isEps: true });

      // Determine curve offset for non-backward edges
      const needsCurve = !isSelf && !isBackward && (hasReverse.has(k) || visualEdges.length > 1);

      visualEdges.forEach((e, idx) => {
        let offset = 0;
        if (!isBackward && needsCurve) {
          const step = 40;
          const isForward = from < to;
          const baseDir = isForward ? 1 : -1;
          const startOff = visualEdges.length === 1 ? step : step * 0.5;
          offset = (startOff + idx * step) * baseDir;
        }

        const info: EdgeInfo = {
          from, to, label: e.label, isSelf,
          isEpsilon: e.isEps, curveOffset: offset,
          isBackward: !!isBackward, backwardLevel: bLevel,
        };
        if (e.isEps) epsEdges.push(info); else symEdges.push(info);
      });
    });

    // ε first, then symbols on top
    const edgeList = [...epsEdges, ...symEdges];

    // SVG bounds
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    nodeList.forEach(n => {
      minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
    });
    const maxBackLevel = backwardEdgeKeys.length;
    const bottomPad = maxBackLevel > 0 ? 60 + maxBackLevel * 40 : 40;
    const offX = PAD - minX + 55, offY = PAD - minY + 45;
    nodeList.forEach(n => { n.x += offX; n.y += offY; });

    return {
      nodes: nodeList,
      edges: edgeList,
      width: Math.max(maxX - minX + PAD * 2 + 140, 350),
      height: Math.max(maxY - minY + PAD * 2 + 90 + bottomPad, 250),
    };
  }, [automaton, dfa]);

  const nodeMap = useMemo(() => { const m = new Map<number, NodePos>(); nodes.forEach(n => m.set(n.id, n)); return m; }, [nodes]);
  const col = colorScheme === 'purple' ? '#a78bfa' : '#67e8f9';
  const epsCol = '#fbbf24';

  return (
    <div className="overflow-x-auto border border-white/10 rounded-lg bg-surface-900/50">
      <svg width={width} height={height} className="block mx-auto" style={{ minWidth: width }}>
        <defs>
          <marker id={`arr-${colorScheme}`} viewBox="0 0 10 7" refX="9" refY="3.5" markerWidth="9" markerHeight="7" orient="auto-start-reverse">
            <polygon points="0 0, 10 3.5, 0 7" fill={col} />
          </marker>
          <marker id="arr-eps" viewBox="0 0 10 7" refX="9" refY="3.5" markerWidth="9" markerHeight="7" orient="auto-start-reverse">
            <polygon points="0 0, 10 3.5, 0 7" fill={epsCol} />
          </marker>
        </defs>

        {/* Edges */}
        {edges.map((e, i) => {
          const sn = nodeMap.get(e.from), tn = nodeMap.get(e.to);
          if (!sn || !tn) return null;
          const stroke = e.isEpsilon ? epsCol : col;
          const mid = e.isEpsilon ? 'arr-eps' : `arr-${colorScheme}`;
          const labelW = e.label.length * 8 + 14;

          // Self-loop
          if (e.isSelf) {
            const r = 20, arcY = sn.y - R - 2;
            return (<g key={`e${i}`}>
              <path d={`M ${sn.x-r} ${arcY} A ${r} ${r} 0 1 1 ${sn.x+r} ${arcY}`} fill="none" stroke={stroke} strokeWidth={1.5} markerEnd={`url(#${mid})`} />
              <rect x={sn.x - labelW/2} y={arcY-r-16} width={labelW} height={18} rx={4} fill="#0f172a" fillOpacity={0.95} />
              <text x={sn.x} y={arcY-r-2} textAnchor="middle" fill={stroke} fontSize={13} fontFamily="monospace" fontWeight="bold">{e.label}</text>
            </g>);
          }

          const dx = tn.x - sn.x, dy = tn.y - sn.y, dist = Math.sqrt(dx*dx + dy*dy);
          if (dist === 0) return null;

          let path: string, lx: number, ly: number;

          if (e.isBackward) {
            // Route BELOW graph with STAGGERED heights
            let bottomY = 0;
            nodes.forEach(n => { if (n.y > bottomY) bottomY = n.y; });
            const arcBottom = bottomY + R + 30 + e.backwardLevel * 38;

            const sx = sn.x, sy = sn.y + R + 2;
            const tx = tn.x, ty = tn.y + R + 4;
            path = `M ${sx} ${sy} C ${sx} ${arcBottom} ${tx} ${arcBottom} ${tx} ${ty}`;
            lx = (sx + tx) / 2;
            // Place label ON the curve (at the lowest point of the bezier)
            ly = arcBottom - 5;
          } else if (Math.abs(e.curveOffset) > 1) {
            // Curved
            const nx = -dy/dist, ny = dx/dist;
            const off = e.curveOffset;
            const mx = (sn.x+tn.x)/2 + nx*off, my = (sn.y+tn.y)/2 + ny*off;
            const aS = Math.atan2(my-sn.y, mx-sn.x);
            const aE = Math.atan2(my-tn.y, mx-tn.x);
            const sx = sn.x + Math.cos(aS)*(R+2), sy = sn.y + Math.sin(aS)*(R+2);
            const tx = tn.x + Math.cos(aE)*(R+5), ty = tn.y + Math.sin(aE)*(R+5);
            path = `M ${sx} ${sy} Q ${mx} ${my} ${tx} ${ty}`;
            lx = (sx + 2*mx + tx) / 4;
            ly = (sy + 2*my + ty) / 4 - 8;
          } else {
            // Straight
            const ux = dx/dist, uy = dy/dist;
            const sx = sn.x + ux*(R+2), sy = sn.y + uy*(R+2);
            const tx = tn.x - ux*(R+5), ty = tn.y - uy*(R+5);
            path = `M ${sx} ${sy} L ${tx} ${ty}`;
            lx = (sx+tx)/2;
            ly = (sy+ty)/2 - 10;
          }

          return (<g key={`e${i}`}>
            <path d={path} fill="none" stroke={stroke} strokeWidth={1.5} markerEnd={`url(#${mid})`} />
            <rect x={lx - labelW/2} y={ly-10} width={labelW} height={18} rx={4} fill="#0f172a" fillOpacity={0.95} />
            <text x={lx} y={ly+2} textAnchor="middle" fill={stroke} fontSize={13} fontFamily="monospace" fontWeight="bold">{e.label}</text>
          </g>);
        })}

        {/* Nodes */}
        {nodes.map(n => (<g key={`n${n.id}`}>
          {n.isStart && <line x1={n.x-R-32} y1={n.y} x2={n.x-R-2} y2={n.y} stroke={col} strokeWidth={2} markerEnd={`url(#arr-${colorScheme})`} />}
          {n.isAccept && <circle cx={n.x} cy={n.y} r={R+5} fill="none" stroke={col} strokeWidth={1.5} opacity={0.6} />}
          <circle cx={n.x} cy={n.y} r={R} fill="#0f172a" stroke={col} strokeWidth={2} />
          <text x={n.x} y={n.y+5} textAnchor="middle" fill={col} fontSize={14} fontFamily="monospace" fontWeight="bold">{n.label}</text>
        </g>))}
      </svg>
    </div>
  );
}

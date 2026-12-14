import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Maximize2 } from 'lucide-react';
import type { NpcState } from '../types';
import { GENDER_META, isRomanticRelation } from '../simulation/relationships';

interface RelationshipGraphProps {
  npcs: NpcState[];
  selectedNpcId: string | null;
  onSelectNpc: (npcId: string) => void;
}

type LinkTier = 'romantic' | 'close' | 'neutral' | 'hostile';
type GraphFilter = 'all' | LinkTier;

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  role: string;
  accent: string;
  jacket: string;
  moodLabel: string;
  degree: number;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  id: string;
  sourceId: string;
  targetId: string;
  relation: string;
  affinity: number;
  tier: LinkTier;
}

function classifyLink(relation: string, affinity: number): LinkTier {
  if (isRomanticRelation(relation)) return 'romantic';
  if (affinity < 50) return 'hostile';
  if (affinity >= 75) return 'close';
  return 'neutral';
}

const TIER_META: Record<
  LinkTier,
  { label: string; color: string; textClass: string; dashed: boolean }
> = {
  romantic: {
    label: '情感',
    color: '#F472B6',
    textClass: 'text-pink-300',
    dashed: false,
  },
  close: {
    label: '亲密',
    color: '#22D3EE',
    textClass: 'text-cyan-300',
    dashed: false,
  },
  neutral: {
    label: '熟络',
    color: '#64748B',
    textClass: 'text-slate-300',
    dashed: false,
  },
  hostile: {
    label: '对立',
    color: '#F43F5E',
    textClass: 'text-rose-400',
    dashed: true,
  },
};

export function RelationshipGraph({
  npcs,
  selectedNpcId,
  onSelectNpc,
}: RelationshipGraphProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const zoomTransformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const nodePosCacheRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const simulationRef = useRef<d3.Simulation<GraphNode, GraphLink> | null>(null);

  const [filter, setFilter] = useState<GraphFilter>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 390, height: 360 });
  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;

  const onSelectNpcRef = useRef(onSelectNpc);
  onSelectNpcRef.current = onSelectNpc;

  // Build stable topology signature so walking NPC ticks NEVER restart the D3 simulation!
  const topologyKey = useMemo(() => {
    const nodeSig = npcs
      .map((n) => `${n.id}:${n.name}:${n.gender}:${n.appearance.accent}`)
      .sort()
      .join('|');
    const relSig = npcs
      .flatMap((n) =>
        n.relationships.map((r) => `${n.id}>${r.targetId}:${r.relation}:${r.affinity}`),
      )
      .sort()
      .join('|');
    return `${filter}##${nodeSig}##${relSig}`;
  }, [npcs, filter]);

  // Deduplicate & build graph dataset
  const { allNodes, allLinks, stats } = useMemo(() => {
    const npcById = new Map(npcs.map((n) => [n.id, n]));
    const linkMap = new Map<
      string,
      {
        sourceId: string;
        targetId: string;
        relations: string[];
        affinities: number[];
      }
    >();

    for (const npc of npcs) {
      for (const rel of npc.relationships) {
        if (!npcById.has(rel.targetId) || rel.targetId === npc.id) continue;
        const [a, b] = npc.id < rel.targetId ? [npc.id, rel.targetId] : [rel.targetId, npc.id];
        const key = `${a}__${b}`;
        const existing = linkMap.get(key);
        if (existing) {
          if (!existing.relations.includes(rel.relation)) {
            existing.relations.push(rel.relation);
          }
          existing.affinities.push(rel.affinity);
        } else {
          linkMap.set(key, {
            sourceId: a,
            targetId: b,
            relations: [rel.relation],
            affinities: [rel.affinity],
          });
        }
      }
    }

    const degreeMap = new Map<string, number>();
    const links: GraphLink[] = [];
    let romanticCount = 0;
    let closeCount = 0;
    let hostileCount = 0;

    for (const [key, entry] of linkMap.entries()) {
      const avgAffinity = Math.round(
        entry.affinities.reduce((sum, v) => sum + v, 0) / entry.affinities.length,
      );
      const relationText = entry.relations.slice(0, 2).join(' / ');
      const tier = classifyLink(relationText, avgAffinity);
      if (tier === 'romantic') romanticCount++;
      if (tier === 'close') closeCount++;
      if (tier === 'hostile') hostileCount++;

      degreeMap.set(entry.sourceId, (degreeMap.get(entry.sourceId) ?? 0) + 1);
      degreeMap.set(entry.targetId, (degreeMap.get(entry.targetId) ?? 0) + 1);

      links.push({
        id: key,
        source: entry.sourceId,
        target: entry.targetId,
        sourceId: entry.sourceId,
        targetId: entry.targetId,
        relation: relationText,
        affinity: avgAffinity,
        tier,
      });
    }

    const nodes: GraphNode[] = npcs.map((n) => ({
      id: n.id,
      name: n.name,
      role: n.role,
      accent: n.appearance.accent,
      jacket: n.appearance.jacket,
      moodLabel: n.moodLabel,
      degree: degreeMap.get(n.id) ?? 0,
    }));

    return {
      allNodes: nodes,
      allLinks: links,
      stats: { total: links.length, romanticCount, closeCount, hostileCount },
    };
  }, [npcs]);

  const filteredLinks = useMemo(
    () => (filter === 'all' ? allLinks : allLinks.filter((l) => l.tier === filter)),
    [allLinks, filter],
  );

  // Keep latest graph data in refs so D3 effect only re-runs when topologyKey truly changes
  const graphDataRef = useRef({ allNodes, filteredLinks });
  graphDataRef.current = { allNodes, filteredLinks };

  // Measure SVG host container dynamically (fixed-height inspector prevents hover resize thrash!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.floor(rect.width);
      const nextH = Math.floor(rect.height);
      if (nextW > 120 && nextH > 120) {
        setDimensions((prev) =>
          Math.abs(prev.width - nextW) < 4 && Math.abs(prev.height - nextH) < 4
            ? prev
            : { width: nextW, height: nextH },
        );
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Gently recenter existing simulation on window resize without scrambling nodes
  useEffect(() => {
    const sim = simulationRef.current;
    if (!sim) return;
    sim.force('center', d3.forceCenter(dimensions.width / 2, dimensions.height / 2));
    sim.force('x', d3.forceX(dimensions.width / 2).strength(0.08));
    sim.force('y', d3.forceY(dimensions.height / 2).strength(0.08));
    sim.alpha(0.12).restart();
  }, [dimensions]);

  // Build & run D3 force-directed simulation ONLY when actual graph topology or filter changes
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const { width, height } = dimensionsRef.current;
    const { allNodes: currentNodes, filteredLinks: currentLinks } = graphDataRef.current;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const cx = width / 2;
    const cy = height / 2;
    const initRadius = Math.min(width, height) * 0.34;
    const posCache = nodePosCacheRef.current;
    const hadCached = currentNodes.some((n) => posCache.has(n.id));

    // Seed each node from cached coords (or clean deterministic circle) to eliminate jumpy chaos
    const simNodes: GraphNode[] = currentNodes.map((n, idx) => {
      const cached = posCache.get(n.id);
      if (cached) {
        return { ...n, x: cached.x, y: cached.y };
      }
      const angle = (idx / Math.max(1, currentNodes.length)) * Math.PI * 2 - Math.PI / 2;
      return {
        ...n,
        x: cx + Math.cos(angle) * initRadius,
        y: cy + Math.sin(angle) * initRadius,
      };
    });

    const simLinks: GraphLink[] = currentLinks.map((l) => ({
      ...l,
      source: l.sourceId,
      target: l.targetId,
    }));

    const rootG = svg.append('g').attr('class', 'graph-root');

    // Zoom & pan (preserve prior zoom transform seamlessly)
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.55, 2.4])
      .on('zoom', (event) => {
        zoomTransformRef.current = event.transform;
        rootG.attr('transform', event.transform.toString());
      });
    zoomBehaviorRef.current = zoom;
    svg.call(zoom);
    svg.call(zoom.transform, zoomTransformRef.current);

    // Links layer
    const linkGroup = rootG.append('g').attr('class', 'links');
    const linkSelection = linkGroup
      .selectAll<SVGLineElement, GraphLink>('line')
      .data(simLinks, (d) => d.id)
      .join('line')
      .attr('stroke', (d) => TIER_META[d.tier].color)
      .attr('stroke-width', (d) =>
        d.tier === 'romantic'
          ? 2.5
          : d.tier === 'hostile'
            ? 2.3
            : d.tier === 'close'
              ? 1.8 + (d.affinity - 70) / 22
              : 1.4,
      )
      .attr('stroke-dasharray', (d) => (d.tier === 'hostile' ? '5 3' : null))
      .attr('stroke-opacity', 0.72)
      .attr('stroke-linecap', 'round')
      .style('pointer-events', 'none');

    // Edge affinity micro-labels
    const linkLabelGroup = rootG.append('g').attr('class', 'link-labels');
    const linkLabelSelection = linkLabelGroup
      .selectAll<SVGTextElement, GraphLink>('text')
      .data(simLinks, (d) => d.id)
      .join('text')
      .text((d) => `${d.affinity}`)
      .attr('text-anchor', 'middle')
      .attr('dy', -4)
      .attr('font-size', '9px')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('fill', (d) => TIER_META[d.tier].color)
      .attr('opacity', 0.7)
      .style('pointer-events', 'none');

    // Nodes layer
    const nodeGroup = rootG.append('g').attr('class', 'nodes');
    const nodeSelection = nodeGroup
      .selectAll<SVGGElement, GraphNode>('g')
      .data(simNodes, (d) => d.id)
      .join('g')
      .style('cursor', 'pointer');

    // Generous transparent hit area so hover never flickers on node edges
    nodeSelection
      .append('circle')
      .attr('r', 20)
      .attr('fill', 'transparent');

    // Outer focus ring
    nodeSelection
      .append('circle')
      .attr('class', 'focus-ring')
      .attr('r', 17)
      .attr('fill', 'none')
      .attr('stroke', '#22D3EE')
      .attr('stroke-width', 1.6)
      .attr('opacity', 0)
      .style('pointer-events', 'none');

    // Main node circle
    nodeSelection
      .append('circle')
      .attr('class', 'node-core')
      .attr('r', (d) => Math.min(14, 10 + d.degree * 0.85))
      .attr('fill', '#141E30')
      .attr('stroke', (d) => d.accent)
      .attr('stroke-width', 2.2)
      .style('pointer-events', 'none');

    // Inner color dot
    nodeSelection
      .append('circle')
      .attr('r', 4)
      .attr('fill', (d) => d.accent)
      .attr('opacity', 0.88)
      .style('pointer-events', 'none');

    // Nameplate
    nodeSelection
      .append('text')
      .text((d) => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', 25)
      .attr('font-size', '11px')
      .attr('font-weight', 500)
      .attr('fill', '#E2E8F0')
      .style('pointer-events', 'none')
      .style('user-select', 'none');

    // Force simulation (heavily damped & pre-settled so layout stays calm and readable)
    const simulation = d3
      .forceSimulation<GraphNode>(simNodes)
      .velocityDecay(0.55)
      .force(
        'link',
        d3
          .forceLink<GraphNode, GraphLink>(simLinks)
          .id((d) => d.id)
          .distance((d) =>
            d.tier === 'romantic'
              ? 70
              : d.tier === 'close'
                ? 76
                : d.tier === 'hostile'
                  ? 116
                  : 94,
          )
          .strength((d) => (d.tier === 'romantic' ? 0.6 : d.tier === 'close' ? 0.55 : 0.35)),
      )
      .force('charge', d3.forceManyBody().strength(-220))
      .force('center', d3.forceCenter(cx, cy))
      .force('collide', d3.forceCollide<GraphNode>().radius(34))
      .force('x', d3.forceX(cx).strength(0.09))
      .force('y', d3.forceY(cy).strength(0.09));

    simulationRef.current = simulation;

    const renderPositions = () => {
      for (const n of simNodes) {
        if (n.x !== undefined && n.y !== undefined) {
          posCache.set(n.id, { x: n.x, y: n.y });
        }
      }

      linkSelection
        .attr('x1', (d) => (d.source as GraphNode).x ?? 0)
        .attr('y1', (d) => (d.source as GraphNode).y ?? 0)
        .attr('x2', (d) => (d.target as GraphNode).x ?? 0)
        .attr('y2', (d) => (d.target as GraphNode).y ?? 0);

      linkLabelSelection
        .attr('x', (d) => (((d.source as GraphNode).x ?? 0) + ((d.target as GraphNode).x ?? 0)) / 2)
        .attr('y', (d) => (((d.source as GraphNode).y ?? 0) + ((d.target as GraphNode).y ?? 0)) / 2);

      nodeSelection.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    };

    // Pre-settle synchronously so the network opens already steady instead of flying around
    simulation.stop();
    const settleSteps = hadCached ? 24 : 150;
    for (let i = 0; i < settleSteps; i++) {
      simulation.tick();
    }
    renderPositions();

    // Drag interactions (only gently wakes simulation while user actively drags a node)
    const drag = d3
      .drag<SVGGElement, GraphNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.18).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeSelection.call(drag);

    nodeSelection
      .on('pointerenter', (_event, d) => {
        setHoveredId(d.id);
      })
      .on('pointerleave', () => {
        setHoveredId((prev) => (prev ? null : prev));
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onSelectNpcRef.current(d.id);
      });

    simulation.on('tick', renderPositions);

    return () => {
      simulation.stop();
      if (simulationRef.current === simulation) {
        simulationRef.current = null;
      }
    };
  }, [topologyKey]);

  // Highlight active/hovered node & its neighborhood purely via SVG opacity (zero layout movement!)
  const activeFocusId = hoveredId ?? selectedNpcId;

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);

    if (!activeFocusId) {
      svg.selectAll<SVGLineElement, GraphLink>('g.links line').attr('stroke-opacity', 0.72);
      svg.selectAll<SVGTextElement, GraphLink>('g.link-labels text').attr('opacity', 0.65);
      svg.selectAll<SVGGElement, GraphNode>('g.nodes g').attr('opacity', 1);
      svg.selectAll<SVGCircleElement, GraphNode>('g.nodes circle.focus-ring').attr('opacity', 0);
      return;
    }

    const neighbors = new Set<string>([activeFocusId]);
    for (const l of filteredLinks) {
      if (l.sourceId === activeFocusId) neighbors.add(l.targetId);
      if (l.targetId === activeFocusId) neighbors.add(l.sourceId);
    }

    svg
      .selectAll<SVGLineElement, GraphLink>('g.links line')
      .attr('stroke-opacity', (d) =>
        d.sourceId === activeFocusId || d.targetId === activeFocusId ? 1 : 0.14,
      );

    svg
      .selectAll<SVGTextElement, GraphLink>('g.link-labels text')
      .attr('opacity', (d) =>
        d.sourceId === activeFocusId || d.targetId === activeFocusId ? 1 : 0.08,
      );

    svg
      .selectAll<SVGGElement, GraphNode>('g.nodes g')
      .attr('opacity', (d) => (neighbors.has(d.id) ? 1 : 0.28));

    svg
      .selectAll<SVGCircleElement, GraphNode>('g.nodes circle.focus-ring')
      .attr('opacity', (d) => (d.id === activeFocusId ? 0.95 : 0));
  }, [activeFocusId, filteredLinks, topologyKey]);

  const handleResetZoom = () => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;
    zoomTransformRef.current = d3.zoomIdentity;
    d3.select(svgEl).transition().duration(250).call(zoom.transform, d3.zoomIdentity);
  };

  // Focused resident relationship details
  const focusedNpc = activeFocusId ? npcs.find((n) => n.id === activeFocusId) ?? null : null;
  const focusedLinks = useMemo(() => {
    if (!focusedNpc) return [];
    const npcById = new Map(npcs.map((n) => [n.id, n]));
    return allLinks
      .filter((l) => l.sourceId === focusedNpc.id || l.targetId === focusedNpc.id)
      .map((l) => {
        const otherId = l.sourceId === focusedNpc.id ? l.targetId : l.sourceId;
        const other = npcById.get(otherId);
        return other ? { ...l, other } : null;
      })
      .filter((x): x is GraphLink & { other: NpcState } => x !== null)
      .sort((a, b) => b.affinity - a.affinity);
  }, [focusedNpc, allLinks, npcs]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Filter & Legend Strip */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/70 bg-[#0E1524] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                ['all', `全部 (${stats.total})`],
                ['romantic', `情感 (${stats.romanticCount})`],
                ['close', `亲密 (${stats.closeCount})`],
                ['hostile', `对立 (${stats.hostileCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap font-mono tabular-nums ${
                  filter === id
                    ? id === 'romantic'
                      ? 'bg-pink-500/20 text-pink-300 font-medium'
                      : 'bg-slate-800 text-cyan-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleResetZoom}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors shrink-0"
            title="重置关系图视角"
            aria-label="重置关系图视角"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Non-hue-only Legend */}
        <div className="flex items-center gap-3.5 flex-wrap text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] bg-pink-400 inline-block rounded-full" aria-hidden="true" />
            情感关系
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-cyan-400 inline-block" aria-hidden="true" />
            亲密 (≥75)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-slate-500 inline-block" aria-hidden="true" />
            熟络
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-4 h-0 border-t-2 border-dashed border-rose-500 inline-block"
              aria-hidden="true"
            />
            对立 (&lt;50)
          </span>
        </div>
      </div>

      {/* D3 Interactive Force Canvas */}
      <div
        ref={containerRef}
        className="flex-1 min-h-[240px] relative bg-[#0B101B] overflow-hidden"
      >
        <svg
          ref={svgRef}
          width={dimensions.width}
          height={dimensions.height}
          className="w-full h-full block select-none"
          aria-label="居民亲密度与敌对关系网络图"
        />
        <div className="absolute bottom-2 left-3 pointer-events-none text-[11px] text-slate-500">
          拖拽节点 · 滚轮缩放 · 点击居民聚焦对话
        </div>
      </div>

      {/* Fixed-Height Bottom Inspector (never resizes the SVG canvas on hover!) */}
      <div className="h-[148px] shrink-0 border-t border-slate-800/90 bg-[#0E1524] px-4 py-3 overflow-y-auto">
        {focusedNpc ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xs font-semibold text-slate-100">
                {focusedNpc.name}
                <span className={`ml-1 font-normal ${GENDER_META[focusedNpc.gender].textCls}`}>
                  {GENDER_META[focusedNpc.gender].symbol}
                </span>
                <span className="mx-1.5 text-slate-600 font-normal" aria-hidden="true">·</span>
                <span className="text-slate-400 font-normal">{focusedNpc.role}</span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {focusedLinks.length} 条连线
              </span>
            </div>

            {focusedLinks.length === 0 ? (
              <p className="text-xs text-slate-500">当前筛选下暂无关联连线。</p>
            ) : (
              <div className="space-y-1">
                {focusedLinks.map((item) => {
                  const meta = TIER_META[item.tier];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectNpc(item.other.id)}
                      className="w-full flex items-center justify-between gap-2 text-xs py-1 px-2 -mx-2 rounded-md hover:bg-slate-800/70 transition-colors text-left"
                    >
                      <span className="truncate text-slate-200">
                        {item.other.name}
                        <span className={`ml-1 ${GENDER_META[item.other.gender].textCls}`}>
                          {GENDER_META[item.other.gender].symbol}
                        </span>
                        <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                        <span className={item.tier === 'romantic' ? 'text-pink-300' : 'text-slate-400'}>
                          {item.relation}
                        </span>
                      </span>
                      <span className={`font-mono tabular-nums shrink-0 ${meta.textClass}`}>
                        {meta.label} {item.affinity}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400 leading-relaxed">
            悬停或点击网络中的任意居民节点，查看 TA 与其他居民的亲密度、敌对连线及实时关系标签。
          </p>
        )}
      </div>
    </div>
  );
}

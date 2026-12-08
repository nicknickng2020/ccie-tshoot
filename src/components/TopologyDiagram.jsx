import { Network } from 'lucide-react';

export default function TopologyDiagram({ topology }) {
  if (!topology || !topology.nodes || topology.nodes.length === 0) return null;

  // Normalize coordinates into a spacious 660x210 canvas with plenty of room above & below nodes
  const xs = topology.nodes.map((n) => n.x);
  const ys = topology.nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const mapX = (x) => {
    if (maxX === minX) return 330;
    return 72 + ((x - minX) / (maxX - minX)) * 516;
  };
  const mapY = (y) => {
    if (maxY === minY) return 108;
    return 66 + ((y - minY) / (maxY - minY)) * 84;
  };

  const posMap = Object.fromEntries(
    topology.nodes.map((n) => [n.id, { ...n, cx: mapX(n.x), cy: mapY(n.y) }])
  );

  const computedLinks = (topology.links || [])
    .map((link, idx) => {
      const from = posMap[link.from];
      const to = posMap[link.to];
      if (!from || !to) return null;

      const midX = (from.cx + to.cx) / 2;
      const midY = (from.cy + to.cy) / 2;
      const isHorizontal = Math.abs(from.cy - to.cy) < 16;

      let labelX = midX;
      let labelY = midY;
      let needsLeader = false;

      if (isHorizontal) {
        // Alternate labels clearly above and below the node band (node height is 44px => +/-22px)
        const placeAbove = idx % 2 === 0;
        labelY = placeAbove ? midY - 40 : midY + 42;
        needsLeader = true;
      } else {
        labelY = midY - 2;
      }

      const pillWidth = Math.min(310, Math.max(68, (link.label || '').length * 6.6 + 22));
      labelX = Math.max(pillWidth / 2 + 8, Math.min(660 - pillWidth / 2 - 8, labelX));

      return {
        ...link,
        key: `${link.from}-${link.to}-${idx}`,
        from,
        to,
        midX,
        midY,
        labelX,
        labelY,
        pillWidth,
        needsLeader,
      };
    })
    .filter(Boolean);

  return (
    <section className="panel-card" aria-label="網絡拓撲圖">
      <div className="panel-head">
        <span className="panel-title">
          <Network size={15} />
          <span>故障拓撲 (Topology)</span>
        </span>
        <span className="review-due-label">橙色虛線 = 異常路徑</span>
      </div>

      <div className="topology-wrap">
        <svg
          className="topology-svg"
          viewBox="0 0 660 212"
          role="img"
          aria-label="CCIE 故障排除拓撲示意圖"
        >
          {/* Layer 1: Link lines & subtle leader ticks */}
          {computedLinks.map((link) => (
            <g key={`line-${link.key}`}>
              <line
                x1={link.from.cx}
                y1={link.from.cy}
                x2={link.to.cx}
                y2={link.to.cy}
                stroke={link.fault ? 'var(--amber)' : 'var(--border-strong)'}
                strokeWidth={link.fault ? 2.5 : 2}
                strokeDasharray={link.fault ? '6 4' : undefined}
              />
              {link.label && link.needsLeader && (
                <line
                  x1={link.midX}
                  y1={link.midY}
                  x2={link.labelX}
                  y2={link.labelY > link.midY ? link.labelY - 10 : link.labelY + 10}
                  stroke={link.fault ? 'var(--amber)' : 'var(--border-strong)'}
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                />
              )}
              {link.label && link.needsLeader && (
                <circle
                  cx={link.midX}
                  cy={link.midY}
                  r="3"
                  fill={link.fault ? 'var(--amber)' : 'var(--border-strong)'}
                />
              )}
            </g>
          ))}

          {/* Layer 2: Device Nodes */}
          {Object.values(posMap).map((node) => {
            const isCloud = node.kind === 'cloud';
            const isServer = node.kind === 'server';
            const strokeColor = node.alert ? 'var(--amber)' : 'var(--accent)';
            const fillColor = node.alert ? 'var(--amber-soft)' : 'var(--bg-surface)';

            return (
              <g key={node.id} transform={`translate(${node.cx}, ${node.cy})`}>
                <rect
                  x="-52"
                  y="-22"
                  width="104"
                  height="44"
                  rx={isCloud ? 22 : isServer ? 6 : 10}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="-3"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fontFamily="var(--font-sans)"
                  fill="var(--ink-primary)"
                >
                  {node.label}
                </text>
                {node.sub && (
                  <text
                    x="0"
                    y="12"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="var(--font-mono)"
                    fill="var(--ink-secondary)"
                  >
                    {node.sub}
                  </text>
                )}
              </g>
            );
          })}

          {/* Layer 3: Link Label Pills (always rendered above lines and clear of nodes) */}
          {computedLinks.map((link) =>
            link.label ? (
              <g key={`lbl-${link.key}`}>
                <rect
                  x={link.labelX - link.pillWidth / 2}
                  y={link.labelY - 10}
                  width={link.pillWidth}
                  height={20}
                  rx={5}
                  fill="var(--bg-surface)"
                  stroke={link.fault ? 'var(--amber)' : 'var(--border-strong)'}
                  strokeWidth="1.2"
                />
                <text
                  x={link.labelX}
                  y={link.labelY + 3.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  fontWeight={link.fault ? '600' : '500'}
                  fill={link.fault ? 'var(--amber-ink)' : 'var(--ink-secondary)'}
                >
                  {link.label}
                </text>
              </g>
            ) : null
          )}
        </svg>
      </div>
    </section>
  );
}

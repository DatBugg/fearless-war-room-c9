import { motion } from 'framer-motion';

interface LiquidCompareBarProps {
  label: string;
  blueVal: number;
  redVal: number;
  blueText: string;
  redText: string;
  lowerIsBetter?: boolean;
  heightClass?: string;
}

/** Subtle silky water-fluid dual comparison bar (Blue vs Red) with layered organic SVG waves + glass specular highlight */
export function LiquidCompareBar({
  label,
  blueVal,
  redVal,
  blueText,
  redText,
  lowerIsBetter = false,
  heightClass = 'h-3',
}: LiquidCompareBarProps) {
  const sum = Math.max(0.001, blueVal + redVal);
  const bluePct = Math.max(10, Math.min(90, (blueVal / sum) * 100));
  const redPct = 100 - bluePct;
  const blueBetter = lowerIsBetter ? blueVal < redVal : blueVal > redVal;
  const redBetter = lowerIsBetter ? redVal < blueVal : redVal > blueVal;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className={`font-mono-num font-bold ${blueBetter ? 'text-[#38BDF8]' : 'text-slate-300'}`}>
          {blueText}
        </span>
        <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">{label}</span>
        <span className={`font-mono-num font-bold ${redBetter ? 'text-rose-400' : 'text-slate-300'}`}>
          {redText}
        </span>
      </div>
      <div
        className={`relative flex ${heightClass} w-full overflow-hidden rounded-full border border-slate-700/60 bg-[#050912] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]`}
      >
        {/* Blue Liquid Fill */}
        <motion.div
          initial={{ width: '50%' }}
          animate={{ width: `${bluePct}%` }}
          transition={{ type: 'spring', stiffness: 110, damping: 20 }}
          className="relative h-full overflow-hidden rounded-l-full"
          style={{
            opacity: blueBetter ? 1 : 0.58,
            boxShadow: blueBetter ? '0 0 16px rgba(0,174,239,0.45)' : 'none',
          }}
        >
          <div className="fluid-blue-bg absolute inset-0" />
          {/* Two subtle organic undulating water-caustic SVG wave layers */}
          <svg
            viewBox="0 0 240 20"
            preserveAspectRatio="none"
            className="fluid-wave-a pointer-events-none absolute inset-0 h-full w-[240%]"
          >
            <path
              d="M0 11 Q30 4 60 11 T120 11 T180 11 T240 11 L240 20 L0 20 Z"
              fill="rgba(186, 230, 253, 0.24)"
            />
          </svg>
          <svg
            viewBox="0 0 240 20"
            preserveAspectRatio="none"
            className="fluid-wave-b pointer-events-none absolute inset-0 h-full w-[240%]"
          >
            <path
              d="M0 13 Q30 18 60 13 T120 13 T180 13 T240 13 L240 20 L0 20 Z"
              fill="rgba(2, 132, 199, 0.35)"
            />
          </svg>
          {/* Subtle top glass specular highlight */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/25 to-transparent" />
        </motion.div>

        {/* Soft Luminous Meniscus Divider */}
        <div className="z-10 w-[2px] shrink-0 bg-white/75 shadow-[0_0_8px_rgba(255,255,255,0.85)]" />

        {/* Red Liquid Fill */}
        <motion.div
          initial={{ width: '50%' }}
          animate={{ width: `${redPct}%` }}
          transition={{ type: 'spring', stiffness: 110, damping: 20 }}
          className="relative h-full overflow-hidden rounded-r-full"
          style={{
            opacity: redBetter ? 1 : 0.58,
            boxShadow: redBetter ? '0 0 16px rgba(244,63,94,0.45)' : 'none',
          }}
        >
          <div className="fluid-red-bg absolute inset-0" />
          <svg
            viewBox="0 0 240 20"
            preserveAspectRatio="none"
            className="fluid-wave-b pointer-events-none absolute inset-0 h-full w-[240%]"
          >
            <path
              d="M0 11 Q30 4 60 11 T120 11 T180 11 T240 11 L240 20 L0 20 Z"
              fill="rgba(254, 205, 211, 0.24)"
            />
          </svg>
          <svg
            viewBox="0 0 240 20"
            preserveAspectRatio="none"
            className="fluid-wave-a pointer-events-none absolute inset-0 h-full w-[240%]"
          >
            <path
              d="M0 13 Q30 18 60 13 T120 13 T180 13 T240 13 L240 20 L0 20 Z"
              fill="rgba(159, 18, 57, 0.35)"
            />
          </svg>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/25 to-transparent" />
        </motion.div>
      </div>
    </div>
  );
}

export interface RadarAxis {
  label: string;
  blueNorm: number; // 0 to 1
  redNorm: number; // 0 to 1
  blueLabel: string;
  redLabel: string;
}

/** Animated 6-axis Hexagonal Team Profile Radar Chart (Blue vs Red) */
export function TeamRadarChart({
  axes,
  blueName,
  redName,
}: {
  axes: RadarAxis[];
  blueName: string;
  redName: string;
}) {
  const cx = 135;
  const cy = 122;
  const maxR = 84;
  const n = axes.length;

  const pointAt = (idx: number, radius: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  };

  const toPoly = (norms: number[]) =>
    norms
      .map((v, i) => {
        const pt = pointAt(i, Math.max(0.14, Math.min(1, v)) * maxR);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const bluePoly = toPoly(axes.map((a) => a.blueNorm));
  const redPoly = toPoly(axes.map((a) => a.redNorm));

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 270 245" className="h-[225px] w-full max-w-[270px]">
        <defs>
          <radialGradient id="radarBlueFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#00AEEF" stopOpacity="0.12" />
          </radialGradient>
          <radialGradient id="radarRedFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.10" />
          </radialGradient>
          <filter id="radarGlow">
            <feGaussianBlur stdDeviation="2.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Concentric Hex Rings */}
        {[0.25, 0.5, 0.75, 1].map((lvl) => (
          <polygon
            key={lvl}
            points={axes.map((_, i) => {
              const p = pointAt(i, lvl * maxR);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            }).join(' ')}
            fill="none"
            stroke="#1E293B"
            strokeWidth={lvl === 1 ? 1.2 : 0.8}
            strokeDasharray={lvl === 1 ? undefined : '2 2'}
          />
        ))}

        {/* Axis Spokes & Labels */}
        {axes.map((a, i) => {
          const end = pointAt(i, maxR);
          const lbl = pointAt(i, maxR + 20);
          return (
            <g key={a.label}>
              <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#1E293B" strokeWidth="1" />
              <text
                x={lbl.x}
                y={lbl.y + 3}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9"
                fontWeight="700"
                fontFamily="Inter, sans-serif"
              >
                {a.label}
              </text>
            </g>
          );
        })}

        {/* Red Polygon */}
        <motion.polygon
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1, points: redPoly }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
          fill="url(#radarRedFill)"
          stroke="#F43F5E"
          strokeWidth="2"
          filter="url(#radarGlow)"
        />

        {/* Blue Polygon */}
        <motion.polygon
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1, points: bluePoly }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
          fill="url(#radarBlueFill)"
          stroke="#00AEEF"
          strokeWidth="2.2"
          filter="url(#radarGlow)"
        />

        {/* Glowing Vertex Dots */}
        {axes.map((a, i) => {
          const bp = pointAt(i, Math.max(0.14, Math.min(1, a.blueNorm)) * maxR);
          const rp = pointAt(i, Math.max(0.14, Math.min(1, a.redNorm)) * maxR);
          return (
            <g key={`dots-${a.label}`}>
              <circle cx={rp.x} cy={rp.y} r="3" fill="#F43F5E" stroke="#060911" strokeWidth="1">
                <title>{`${redName} ${a.label}: ${a.redLabel}`}</title>
              </circle>
              <circle cx={bp.x} cy={bp.y} r="3.2" fill="#38BDF8" stroke="#060911" strokeWidth="1">
                <title>{`${blueName} ${a.label}: ${a.blueLabel}`}</title>
              </circle>
            </g>
          );
        })}
      </svg>

      <div className="flex items-center gap-4 text-[11px] font-bold">
        <span className="flex items-center gap-1.5 text-[#38BDF8]">
          <span className="h-2 w-2 rounded-full bg-[#00AEEF] shadow-[0_0_8px_#00AEEF]" />
          {blueName}
        </span>
        <span className="flex items-center gap-1.5 text-rose-400">
          <span className="h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_8px_#F43F5E]" />
          {redName}
        </span>
      </div>
    </div>
  );
}

/** Smooth Animated Bézier Power Curve Chart (Early -> Mid -> Late) for Fearless Draft */
export function PowerCurveChart({
  bluePower,
  redPower,
}: {
  bluePower: { early: number; mid: number; late: number };
  redPower: { early: number; mid: number; late: number };
}) {
  const w = 420;
  const h = 128;
  const padX = 36;
  const padY = 18;
  const xPts = [padX, w / 2, w - padX];
  const toY = (v: number) => h - padY - ((v - 15) / 85) * (h - padY * 2);

  const bPts = [
    { x: xPts[0], y: toY(bluePower.early), val: bluePower.early },
    { x: xPts[1], y: toY(bluePower.mid), val: bluePower.mid },
    { x: xPts[2], y: toY(bluePower.late), val: bluePower.late },
  ];
  const rPts = [
    { x: xPts[0], y: toY(redPower.early), val: redPower.early },
    { x: xPts[1], y: toY(redPower.mid), val: redPower.mid },
    { x: xPts[2], y: toY(redPower.late), val: redPower.late },
  ];

  const smoothLine = (pts: { x: number; y: number }[]) =>
    `M ${pts[0].x},${pts[0].y} C ${(pts[0].x + pts[1].x) / 2},${pts[0].y} ${(pts[0].x + pts[1].x) / 2},${pts[1].y} ${pts[1].x},${pts[1].y} C ${(pts[1].x + pts[2].x) / 2},${pts[1].y} ${(pts[1].x + pts[2].x) / 2},${pts[2].y} ${pts[2].x},${pts[2].y}`;

  const bLine = smoothLine(bPts);
  const rLine = smoothLine(rPts);
  const bArea = `${bLine} L ${bPts[2].x},${h - padY} L ${bPts[0].x},${h - padY} Z`;
  const rArea = `${rLine} L ${rPts[2].x},${h - padY} L ${rPts[0].x},${h - padY} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full rounded-xl bg-[#070C17]">
      <defs>
        <linearGradient id="pcBlueGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#00AEEF" stopOpacity="0.0" />
        </linearGradient>
        <linearGradient id="pcRedGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* Grid Lines */}
      {[25, 50, 75].map((v) => (
        <line
          key={v}
          x1={padX}
          y1={toY(v)}
          x2={w - padX}
          y2={toY(v)}
          stroke="#1E293B"
          strokeDasharray="3 3"
        />
      ))}

      {/* Vertical Phase Dividers & Labels */}
      {['Early (0–15m)', 'Mid (15–25m)', 'Late (25m+)'].map((lbl, i) => (
        <g key={lbl}>
          <line x1={xPts[i]} y1={padY} x2={xPts[i]} y2={h - padY} stroke="#1E293B" strokeOpacity="0.7" />
          <text
            x={xPts[i]}
            y={h - 4}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="9"
            fontWeight="700"
          >
            {lbl}
          </text>
        </g>
      ))}

      {/* Liquid Areas */}
      <path d={rArea} fill="url(#pcRedGrad)" />
      <path d={bArea} fill="url(#pcBlueGrad)" />

      {/* Animated Glowing Curves */}
      <motion.path
        d={rLine}
        fill="none"
        stroke="#F43F5E"
        strokeWidth="2.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
      />
      <motion.path
        d={bLine}
        fill="none"
        stroke="#00AEEF"
        strokeWidth="2.8"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
      />

      {/* Glowing Peak Nodes */}
      {bPts.map((pt, i) => (
        <g key={`b-${i}`}>
          <circle cx={pt.x} cy={pt.y} r="4.5" fill="#00AEEF" stroke="#060911" strokeWidth="1.5" />
          <text x={pt.x - 10} y={pt.y - 7} fill="#7DD3FC" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            {pt.val}
          </text>
        </g>
      ))}
      {rPts.map((pt, i) => (
        <g key={`r-${i}`}>
          <circle cx={pt.x} cy={pt.y} r="4.2" fill="#F43F5E" stroke="#060911" strokeWidth="1.5" />
          <text x={pt.x + 6} y={pt.y + 12} fill="#FDA4AF" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            {pt.val}
          </text>
        </g>
      ))}
    </svg>
  );
}

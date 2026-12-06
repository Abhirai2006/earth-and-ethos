import { rooms } from "@/lib/rooms";

// Traced from the architect's 3D model (a section cut 1.2 m above the floor). Drawing board
// and archives are L-shaped rooms whose doors face the verandah at their inner corners, beside
// the doors of the gallery and the guest lounge; the design library has a glazed front with a
// central door; the study and the front desk are open corners of the hall, with no walls to the
// foyer; the shrine wall closes the courtyard on the south; then the entrance vestibule, the
// open doorway, and the porch with its two pillars and steps.
const OUTER = "M20 20 H380 V379.5 H259.7 M139.4 379.5 H20 V20";
const INNER = [
  "M139.4 20 V111.2 H113.7 M20 139.6 H113.7", // drawing board
  "M113.7 165 V259.9 H20", // gallery
  "M259.7 20 V111.2 H286 M380 139.6 H286", // archives
  "M286 165 V259.9 H380", // guest lounge
  "M140 318.9 H259.5", // the shrine wall
  "M139.4 379.5 V395.9 H180 M220 395.9 H259.7 V379.5", // entrance vestibule and doorway
].join(" ");
const GLASS = "M139.4 110.8 H191.8 M216.3 110.8 H259.7"; // design library's glazed front
const PORCH = "M139.4 395.9 V452 H259.7 V395.9";
const STEPS = "M165 457 H235 M165 463 H235 M165 469 H235 M165 475 H235";

type Door = { h: [number, number]; c: [number, number]; t: [number, number]; sweep: 0 | 1 };
const DOORS: Door[] = [
  { h: [113.7, 111.2], c: [113.7, 139.6], t: [88.3, 111.2], sweep: 1 }, // drawing board
  { h: [113.7, 165], c: [113.7, 139.6], t: [88.3, 165], sweep: 0 }, // gallery
  { h: [286, 111.2], c: [286, 139.6], t: [311.4, 111.2], sweep: 0 }, // archives
  { h: [286, 165], c: [286, 139.6], t: [311.4, 165], sweep: 1 }, // guest lounge
  { h: [191.8, 110.8], c: [204, 110.8], t: [191.8, 98.6], sweep: 0 }, // design library, left leaf
  { h: [216.3, 110.8], c: [204, 110.8], t: [216.3, 98.6], sweep: 1 }, // design library, right leaf
];
const COURT = { x: 139.8, y: 142.3, w: 120.3, h: 175.6 };
const PILLARS: [number, number][] = [
  [139.6, 139.6], [204, 139.6], [260, 139.6], [139.6, 199.5], [260, 199.5], [139.6, 259.9], [260, 259.9],
  [142.6, 449], [257.6, 449], // porch
];
const ARCHIVE = { id: "archive", room: "Archives", label: "All projects", x: 259.7, y: 20, w: 120.3, h: 91.2 };

/** A small architectural floor plan. Each room maps to a page section. */
export default function FloorPlan({
  active,
  interactive = false,
  onPick,
  className,
}: {
  active?: string;
  interactive?: boolean;
  onPick?: (id: string) => void;
  className?: string;
}) {
  const list = interactive ? [...rooms, ARCHIVE] : rooms;
  return (
    <svg viewBox={interactive ? "0 0 400 500" : "0 10 400 450"} className={className} aria-hidden="true" focusable="false">
      {list.map((r) => {
        const cx = r.x + r.w / 2;
        const tall = r.h >= 55;
        const outside = r.id === "top"; // the entrance is named below its steps
        const cy = outside ? 492 : r.y + r.h / 2 + (tall ? -2 : 4);
        return (
          <g
            key={r.id}
            className={`plan__room${active === r.id ? " is-active" : ""}`}
            onClick={interactive && onPick ? () => onPick(r.id) : undefined}
          >
            <rect x={r.x} y={r.y} width={r.w} height={r.h} className="plan__fill" />
            {interactive && (
              <text x={cx} y={cy} textAnchor="middle" className="plan__label">
                <tspan className="plan__name">{r.room}</tspan>
                {tall && !outside && (
                  <tspan x={cx} dy="14" className="plan__sub">
                    {r.label}
                  </tspan>
                )}
              </text>
            )}
          </g>
        );
      })}
      {/* the courtyard: open to the sky */}
      <rect x={COURT.x} y={COURT.y} width={COURT.w} height={COURT.h} className="plan__court" />
      {PILLARS.map(([x, y], i) => (
        <rect key={i} x={x - 3} y={y - 3} width={6} height={6} className="plan__pillar" />
      ))}
      {interactive && (
        <text x={COURT.x + COURT.w / 2} y={COURT.y + COURT.h / 2} textAnchor="middle" className="plan__label plan__label--court">
          <tspan className="plan__name">Courtyard</tspan>
          <tspan x={COURT.x + COURT.w / 2} dy="14" className="plan__sub">Open to the sky</tspan>
        </text>
      )}
      <g className="plan__doors">
        {DOORS.map((d, i) => {
          const r = Math.hypot(d.t[0] - d.h[0], d.t[1] - d.h[1]);
          return (
            <g key={i}>
              <path className="plan__swing" d={`M${d.c[0]} ${d.c[1]} A${r} ${r} 0 0 ${d.sweep} ${d.t[0]} ${d.t[1]}`} />
              <path className="plan__leaf" d={`M${d.h[0]} ${d.h[1]} L${d.t[0]} ${d.t[1]}`} />
            </g>
          );
        })}
      </g>
      <path className="plan__walls plan__walls--inner" d={INNER} />
      <path className="plan__walls" d={OUTER} />
      <path className="plan__glass" d={GLASS} />
      <path className="plan__steps" d={PORCH + " " + STEPS} />
      {interactive && (
        <g className="plan__key">
          <g transform="translate(366 476)">
            <circle r="9" className="plan__ncircle" />
            <path d="M0 -7 L3.4 4 L0 1.8 L-3.4 4 Z" className="plan__npoint" />
          </g>
          <text x="352" y="480" textAnchor="end" className="plan__nlabel">N</text>
        </g>
      )}
    </svg>
  );
}

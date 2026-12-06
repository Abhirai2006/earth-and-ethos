import { rooms } from "@/lib/rooms";

// Drawn from the architect's ground floor plan: three rooms to the north (drawing board,
// design library, archives; the library is set back behind a small lobby that also opens
// into the drawing board and the archives), gallery and guest lounge either side of the open courtyard,
// study and front desk at the front corners, the foyer before the courtyard, and the
// entrance porch with its steps. Outer walls heavier than partitions, as on a drawing.
const OUTER = "M20 20 H380 V359 H226 M173 359 H20 V20";
const INNER = [
  "M20 125 H128 M271 125 H380", // north rooms
  "M128 100 H133 M157 100 H238 M262 100 H271", // design library front, set back, two doors
  "M128 20 V104 M128 122 V125 M271 20 V104 M271 122 V125", // lobby doors to drawing board and archives
  "M128 125 V212 M128 242 V252 M128 282 V359", // west wing, doors to gallery and study
  "M271 125 V212 M271 242 V252 M271 282 V359", // east wing, doors to guest lounge and front desk
  "M20 248 H128 M271 248 H380",
  "M123 359 V398 H160 M239 398 H274 V359", // entrance porch
].join(" ");
const STEPS = "M160 404 H239 M160 410 H239 M160 416 H239 M160 422 H239";

type Door = { h: [number, number]; c: [number, number]; t: [number, number]; sweep: 0 | 1 };
const DOORS: Door[] = [
  { h: [128, 242], c: [128, 212], t: [98, 242], sweep: 0 }, // gallery
  { h: [128, 252], c: [128, 282], t: [98, 252], sweep: 1 }, // study
  { h: [271, 242], c: [271, 212], t: [301, 242], sweep: 1 }, // guest lounge
  { h: [271, 252], c: [271, 282], t: [301, 252], sweep: 0 }, // front desk
  { h: [133, 100], c: [157, 100], t: [133, 76], sweep: 0 }, // design library, left
  { h: [262, 100], c: [238, 100], t: [262, 76], sweep: 1 }, // design library, right
  { h: [128, 104], c: [128, 122], t: [110, 104], sweep: 1 }, // drawing board, from the lobby
  { h: [271, 104], c: [271, 122], t: [289, 104], sweep: 0 }, // archives, from the lobby
  { h: [173, 359], c: [199.5, 359], t: [173, 332.5], sweep: 0 }, // main door, left leaf
  { h: [226, 359], c: [199.5, 359], t: [226, 332.5], sweep: 1 }, // main door, right leaf
];
const COURT = { x: 153, y: 133, w: 94, h: 167 };
const PILLARS: [number, number][] = [
  [153, 133], [247, 133], [153, 216], [247, 216], [153, 300], [247, 300],
];
const ARCHIVE = { id: "archive", room: "Archives", label: "All projects", x: 271, y: 20, w: 109, h: 105 };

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
    <svg viewBox={interactive ? "0 0 400 440" : "0 0 400 400"} className={className} aria-hidden="true" focusable="false">
      {list.map((r) => {
        const cx = r.x + r.w / 2;
        const tall = r.h >= 55;
        const outside = r.id === "top"; // the entrance is named below its steps
        const nudge = r.id === "foyer" ? -13 : 0; // clear of the main door's swing
        const cy = outside ? 434 : r.y + r.h / 2 + (tall ? -2 : 4) + nudge;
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
      <path className="plan__steps" d={STEPS} />
      {interactive && (
        <g className="plan__key">
          <g transform="translate(366 416)">
            <circle r="9" className="plan__ncircle" />
            <path d="M0 -7 L3.4 4 L0 1.8 L-3.4 4 Z" className="plan__npoint" />
          </g>
          <text x="352" y="420" textAnchor="end" className="plan__nlabel">N</text>
        </g>
      )}
    </svg>
  );
}

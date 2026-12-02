import type { SizePoint } from "@/lib/info-content/model"

/** Vị trí nhãn A/B/C trên hình (khớp `SizePoint.key`). */
const MARKERS: Record<SizePoint["key"], { x: number; y: number }> = {
  A: { x: 150, y: 118 },
  B: { x: 150, y: 172 },
  C: { x: 22, y: 138 },
}

/** Nhãn tròn A/B/C, dùng chung cho hình và chú thích. */
function PointBadge({ value }: { value: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border-strong font-mono text-caption text-ink"
    >
      {value}
    </span>
  )
}

/**
 * Hình áo thun vẽ bằng SVG, đánh dấu ba vị trí đo (A ngực, B eo, C dài áo), kèm chú thích. Màu lấy từ token (`fill-*`, `stroke-*`) nên
 * tự đổi theo nền. Điện thoại: hình co theo bề ngang (tối đa 320px, `max-w-80`) và chú thích xếp BÊN DƯỚI; từ `md` chú thích nằm bên phải.
 * Cả hình là một ảnh có nhãn (`role="img"`); chữ trong hình chỉ để nhìn, nội dung đầy đủ nằm ở chú thích.
 */
function SizeMeasureFigure({ label, points }: { label: string; points: SizePoint[] }) {
  return (
    <figure className="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
      <svg viewBox="0 0 300 260" role="img" aria-label={label} className="h-auto w-full max-w-80 shrink-0">
        <path
          d="M100 40 L125 30 Q150 54 175 30 L200 40 L262 72 L244 116 L218 104 L218 240 L82 240 L82 104 L56 116 L38 72 Z"
          className="fill-surface-sunken stroke-ink-muted"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <g className="stroke-ink" strokeWidth={1} strokeDasharray="4 4">
          <line x1={86} y1={118} x2={214} y2={118} />
          <line x1={86} y1={172} x2={214} y2={172} />
          <line x1={22} y1={36} x2={22} y2={240} />
          <line x1={28} y1={36} x2={110} y2={36} className="opacity-40" />
          <line x1={28} y1={240} x2={82} y2={240} className="opacity-40" />
        </g>
        <g className="stroke-ink" strokeWidth={1}>
          <line x1={86} y1={112} x2={86} y2={124} />
          <line x1={214} y1={112} x2={214} y2={124} />
          <line x1={86} y1={166} x2={86} y2={178} />
          <line x1={214} y1={166} x2={214} y2={178} />
          <line x1={16} y1={36} x2={28} y2={36} />
          <line x1={16} y1={240} x2={28} y2={240} />
        </g>
        {points.map((point) => {
          const { x, y } = MARKERS[point.key]
          return (
            <g key={point.key}>
              <circle cx={x} cy={y} r={10} className="fill-canvas stroke-ink" strokeWidth={1} />
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={11}
                fontWeight={600}
                className="fill-ink"
              >
                {point.key}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="min-w-0 flex-1">
        <dl className="flex flex-col gap-4">
          {points.map((point) => (
            <div key={point.key} className="grid grid-cols-[1.75rem_1fr] items-start gap-x-3 gap-y-1">
              <dt className="contents">
                <PointBadge value={point.key} />
                <span className="self-center text-body font-semibold text-ink">{point.title}</span>
              </dt>
              <dd className="col-start-2 text-body-sm text-ink-muted">{point.description}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  )
}

export { SizeMeasureFigure }

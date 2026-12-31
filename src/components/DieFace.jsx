import React from 'react';

const PIP_POSITIONS = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72]
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72]
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72]
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72]
  ],
  6: [
    [28, 26],
    [72, 26],
    [28, 50],
    [72, 50],
    [28, 74],
    [72, 74]
  ]
};

export default function DieFace({
  value,
  size = 44,
  selected = false,
  rerollMarked = false,
  locked = false,
  onClick,
  title
}) {
  const pips = PIP_POSITIONS[value] || [];
  const borderClass = selected
    ? 'border-amber-400 ring-2 ring-amber-400/60 bg-gradient-to-br from-zinc-800 to-zinc-950 scale-105'
    : rerollMarked
      ? 'border-cyan-400 ring-2 ring-cyan-400/50 bg-gradient-to-br from-slate-800 to-slate-950'
      : locked
        ? 'border-rose-500/80 bg-gradient-to-br from-rose-950/90 to-zinc-950'
        : 'border-zinc-500/70 bg-gradient-to-br from-zinc-800 to-zinc-950 hover:border-amber-300/80';

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{ width: size, height: size }}
      className={`relative rounded-xl border-2 shadow-lg transition-all flex items-center justify-center select-none ${
        onClick ? 'cursor-pointer active:scale-95' : 'cursor-default'
      } ${borderClass}`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full p-1">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={9}
            fill={value === 6 ? '#F59E0B' : value === 1 ? '#F43F5E' : '#F4F4F5'}
          />
        ))}
      </svg>
    </button>
  );
}

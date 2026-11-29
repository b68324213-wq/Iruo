import React from 'react';

interface QrMatrixProps {
  value: string;
  size?: number;
}

export const QrMatrix: React.FC<QrMatrixProps> = ({ value, size = 176 }) => {
  const grid = 21;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinderCell = (r: number, c: number): boolean | null => {
    const checkCorner = (cr: number, cc: number): boolean | null => {
      if (r < cr || r >= cr + 7 || c < cc || c >= cc + 7) return null;
      const lr = r - cr;
      const lc = c - cc;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };
    return checkCorner(0, 0) ?? checkCorner(0, grid - 7) ?? checkCorner(grid - 7, 0);
  };

  const cells: boolean[] = [];
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const finder = isFinderCell(r, c);
      if (finder !== null) {
        cells.push(finder);
      } else if ((r === 7 && c < 8) || (c === 7 && r < 8) || (r === 7 && c >= grid - 8) || (c === grid - 8 && r < 8) || (r === grid - 8 && c < 8) || (c === 7 && r >= grid - 8)) {
        cells.push(false);
      } else {
        const seed = (hash ^ ((r + 1) * 73856093) ^ ((c + 1) * 19349663)) >>> 0;
        cells.push(seed % 11 < 5);
      }
    }
  }

  return (
    <div
      className="inline-flex items-center justify-center p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs"
      style={{ width: size, height: size }}
      aria-label={`QR code for ${value}`}
    >
      <svg
        viewBox={`0 0 ${grid} ${grid}`}
        className="w-full h-full"
        shapeRendering="crispEdges"
      >
        <rect width={grid} height={grid} fill="#FFFFFF" />
        {cells.map((filled, idx) => {
          if (!filled) return null;
          const r = Math.floor(idx / grid);
          const c = idx % grid;
          return <rect key={idx} x={c} y={r} width={1} height={1} fill="#0F172A" />;
        })}
      </svg>
    </div>
  );
};

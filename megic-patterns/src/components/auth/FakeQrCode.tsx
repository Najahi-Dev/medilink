import React, { useMemo } from 'react';

const N = 25;
const corners: [number, number][] = [
[0, 0],
[N - 7, 0],
[0, N - 7]];


function cellIsDark(x: number, y: number, rand: () => number) {
  for (const [cx, cy] of corners) {
    if (x >= cx - 1 && x <= cx + 7 && y >= cy - 1 && y <= cy + 7) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return false;
      return dx === 0 || dx === 6 || dy === 0 || dy === 6 || dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
    }
  }
  return rand() > 0.52;
}

export function FakeQrCode({ size = 168 }: {size?: number;}) {
  const cells = useMemo(() => {
    let seed = 20261109;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const dark: [number, number][] = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (cellIsDark(x, y, rand)) dark.push([x, y]);
      }
    }
    return dark;
  }, []);

  return (
    <svg viewBox={`-2 -2 ${N + 4} ${N + 4}`} width={size} height={size} role="img" aria-label="QR code to add MediLink Admin to your authenticator app" shapeRendering="crispEdges">
      <rect x={-2} y={-2} width={N + 4} height={N + 4} fill="#FFFFFF" />
      {cells.map(([x, y]) =>
      <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0F1E2B" />
      )}
    </svg>);

}
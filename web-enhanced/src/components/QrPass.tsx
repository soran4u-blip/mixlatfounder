import React from "react";
import { buildTicketMatrix } from "../utils/format";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";

export function QrMatrix({ code, size = 96 }: { code: string; size?: number }) {
  const grid = buildTicketMatrix(code);
  const label = getDict(useEcosystem().lang).ui.qrLabel;
  const cell = 10;
  const pad = 10;
  const total = grid.length * cell + pad * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      className="rounded-xl border border-outline bg-white p-1"
      role="img"
      aria-label={`${label} ${code}`}
    >
      <rect width={total} height={total} fill="#FFFFFF" rx="8" />
      {grid.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={pad + c * cell}
              y={pad + r * cell}
              width={cell - 1.5}
              height={cell - 1.5}
              rx="2"
              fill="#131313"
            />
          ) : null
        )
      )}
    </svg>
  );
}

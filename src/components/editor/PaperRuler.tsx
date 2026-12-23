import React from 'react';
import { MM_TO_PX_96DPI } from './PaperLayoutConfig';

export interface PaperRulerProps {
  widthMm: number;
  marginMm: number;
  isLightPaper?: boolean;
}

export const PaperRuler: React.FC<PaperRulerProps> = ({
  widthMm,
  marginMm,
  isLightPaper = false,
}) => {
  const widthPx = Math.round(widthMm * MM_TO_PX_96DPI);
  const marginPx = Math.round(marginMm * MM_TO_PX_96DPI);
  const totalCm = Math.floor(widthMm / 10);

  return (
    <div
      id="lexical-paper-ruler"
      contentEditable={false}
      style={{ width: `${widthPx}px` }}
      className={`relative mx-auto mb-2 h-5 rounded-t border select-none overflow-hidden font-mono text-[9px] print:hidden ${
        isLightPaper
          ? 'bg-[#EEF1F5] border-black/15 text-[#59636E]'
          : 'bg-[var(--bg-surface)] border-white/[0.08] text-[var(--text-tertiary)]'
      }`}
      aria-hidden="true"
    >
      {/* Left & Right Margin Shading */}
      <div
        style={{ width: `${marginPx}px` }}
        className={`absolute inset-y-0 left-0 ${
          isLightPaper ? 'bg-black/[0.07]' : 'bg-white/[0.05]'
        }`}
      />
      <div
        style={{ width: `${marginPx}px` }}
        className={`absolute inset-y-0 right-0 ${
          isLightPaper ? 'bg-black/[0.07]' : 'bg-white/[0.05]'
        }`}
      />

      {/* Millimeter / Centimeter Ticks */}
      {Array.from({ length: totalCm + 1 }, (_, cm) => {
        const leftPx = Math.round(cm * 10 * MM_TO_PX_96DPI);
        const halfPx = Math.round((cm * 10 + 5) * MM_TO_PX_96DPI);
        return (
          <React.Fragment key={cm}>
            <div
              style={{ left: `${leftPx}px` }}
              className="absolute bottom-0 flex flex-col items-center -translate-x-1/2"
            >
              {cm > 0 && cm < totalCm && <span className="leading-none mb-0.5">{cm}</span>}
              <span
                className={`w-px h-2 ${
                  isLightPaper ? 'bg-black/30' : 'bg-white/25'
                }`}
              />
            </div>
            {cm < totalCm && (
              <div
                style={{ left: `${halfPx}px` }}
                className={`absolute bottom-0 w-px h-1 ${
                  isLightPaper ? 'bg-black/15' : 'bg-white/15'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

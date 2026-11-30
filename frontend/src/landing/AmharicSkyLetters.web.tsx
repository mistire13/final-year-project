import React, { useId } from "react";
import { AMHARIC_SKY_GLYPHS } from "./amharic-sky-glyphs";

/** Decorative, font-independent illustrations sharing the clouds' palette and depth. */
export default function AmharicSkyLetters({ active }: { active: boolean }) {
  const id = useId().replace(/:/g, "");

  return (
    <div className="hero-sky-letters" data-active={active} aria-hidden="true">
      {AMHARIC_SKY_GLYPHS.map(({ character, offset, path }, index) => {
        const shapeId = `${id}-fidel-${index}`;
        return (
          <div key={character} className={`hero-sky-letter fidel-${index + 1}`}>
            <svg viewBox="0 0 120 120" fill="none" focusable="false">
              <defs>
                <path id={shapeId} d={path} transform={offset} />
                <linearGradient id={`${shapeId}-fill`} x1="0" y1="0" x2="0.65" y2="1">
                  <stop stopColor="var(--ankelba-card)" />
                  <stop offset=".45" stopColor="var(--fidel-fill)" />
                  <stop offset="1" stopColor="var(--fidel-fill)" />
                </linearGradient>
                <clipPath id={`${shapeId}-clip`}><use href={`#${shapeId}`} /></clipPath>
              </defs>
              <g strokeLinejoin="round" strokeLinecap="round">
                <use href={`#${shapeId}`} transform="translate(2 6)" fill="var(--fidel-edge)" stroke="var(--fidel-edge)" strokeWidth="4" opacity=".2" />
                <use href={`#${shapeId}`} fill={`url(#${shapeId}-fill)`} stroke="var(--fidel-edge)" strokeOpacity=".38" strokeWidth="4" />
                <use href={`#${shapeId}`} fill={`url(#${shapeId}-fill)`} stroke="var(--fidel-fill)" strokeWidth="1.5" />
                <g clipPath={`url(#${shapeId}-clip)`}>
                  <use href={`#${shapeId}`} transform="translate(1.5 2.5)" stroke="var(--ankelba-card)" strokeWidth="2.5" strokeOpacity=".85" />
                </g>
              </g>
            </svg>
          </div>
        );
      })}
    </div>
  );
}

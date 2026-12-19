import React from "react";

const snowGlyphs = ["❄", "❅", "❆", "❃", "❊", "✼"];

const snowflakes = Array.from({ length: 54 }, (_, index) => ({
  id: index,
  glyph: snowGlyphs[index % snowGlyphs.length],
  left: `${(index * 37 + 11) % 100}%`,
  size: `${11 + ((index * 7) % 12)}px`,
  opacity: 0.58 + ((index * 13) % 36) / 100,
  duration: `${11 + ((index * 11) % 14)}s`,
  delay: `-${(index * 17) % 24}s`,
  drift: `${((index * 19) % 101) - 50}px`,
  rotation: `${(index * 47) % 360}deg`,
  restingTop: `${(index * 29) % 96}vh`,
}));

export function ChristmasSnowfall() {
  return (
    <div className="pixelpop-snowfall" aria-hidden="true">
      {snowflakes.map((flake) => (
        <span
          key={flake.id}
          className="pixelpop-snowfall__flake"
          style={{
            "--snow-left": flake.left,
            "--snow-size": flake.size,
            "--snow-opacity": flake.opacity,
            "--snow-duration": flake.duration,
            "--snow-delay": flake.delay,
            "--snow-drift": flake.drift,
            "--snow-rotation": flake.rotation,
            "--snow-resting-top": flake.restingTop,
          } as React.CSSProperties}
        >
          {flake.glyph}
        </span>
      ))}
    </div>
  );
}

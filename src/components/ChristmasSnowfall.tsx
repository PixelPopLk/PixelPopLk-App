import React from "react";

const snowflakes = Array.from({ length: 34 }, (_, index) => ({
  id: index,
  left: `${(index * 37 + 11) % 100}%`,
  size: `${3 + ((index * 7) % 5)}px`,
  opacity: 0.38 + ((index * 13) % 55) / 100,
  duration: `${9 + ((index * 11) % 13)}s`,
  delay: `-${(index * 17) % 22}s`,
  drift: `${((index * 19) % 81) - 40}px`,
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
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

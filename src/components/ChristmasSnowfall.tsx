import React from "react";

const snowflakes = Array.from({ length: 64 }, (_, index) => ({
  id: index,
  left: `${(index * 37 + 11) % 100}%`,
  size: `${4 + ((index * 7) % 5)}px`,
  opacity: 0.55 + ((index * 13) % 40) / 100,
  duration: `${9 + ((index * 11) % 13)}s`,
  delay: `-${(index * 17) % 22}s`,
  drift: `${((index * 19) % 101) - 50}px`,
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
            "--snow-resting-top": flake.restingTop,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

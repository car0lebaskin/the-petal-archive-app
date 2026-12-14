import React from "react";
export function Bloom() {
  return (
    <svg
      className="bloom"
      viewBox="-110 -110 220 220"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth=".55"
    >
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} transform={"rotate(" + i * 40 + ")"}>
          {Array.from({ length: 15 }, (_, j) => (
            <path
              key={j}
              transform={"rotate(" + (j - 7) * 1.45 + ")"}
              d={
                "M0 0 C-38 -50 -30 " +
                (-90 + j) +
                " 0 " +
                (-99 + j * 1.4) +
                " C27 -90 42 -42 0 0Z"
              }
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
// One 64-unit grid. The small curved stem repeats the archive mark.
function Sprig({ x, y, size = 1 }) {
  return (
    <g
      transform={"translate(" + x + " " + y + ") scale(" + size + ")"}
      strokeWidth="1.7"
    >
      <path d="M-2 9Q6 5 0 -2C-7 -9 1 -13 1 -3Q2 -10 7 -9Q8 -4 1 -2C-7 0 -10 -5 -8 -6Q-3 -7 0 -2M2 5Q-1 1 -6 4Q-3 8 2 5" />
    </g>
  );
}
export function Jewel({ i }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="jewel"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {
        [
          <g>
            <path d="M8 8C11 23 19 31 30 35M56 8C53 23 45 31 34 35" />
            <ellipse cx="32" cy="34" rx="2.2" ry="3.3" />
            <circle cx="32" cy="47" r="9.5" />
            <Sprig x={32} y={47} size={0.68} />
          </g>,
          <g transform="rotate(-22 32 32)">
            <path
              d="M24 47C-5 40 5 16 32 16S70 40 40 47"
              strokeDasharray="2 4.8"
              strokeWidth="3.7"
            />
            <circle cx="32" cy="48" r="7.5" />
            <Sprig x={32} y={48} size={0.52} />
          </g>,
          <g transform="rotate(24 32 32)">
            <path d="M23 19C4 29 12 56 32 56S60 29 41 19M24 24C11 32 17 51 32 51S53 32 40 24" />
            <ellipse cx="32" cy="17" rx="10" ry="10.5" />
            <Sprig x={32} y={17} size={0.76} />
          </g>,
          <g>
            {[18, 46].map((x) => (
              <g key={x} transform={"translate(" + x + " 0)"}>
                <path d="M5 20C8 5 -8 6 -6 18Q-5 23 0 27V30M0 30C-32 62 32 62 0 30Z" />
                <Sprig x={0} y={44} size={0.7} />
              </g>
            ))}
          </g>,
          <g transform="rotate(-26 32 32)">
            <ellipse cx="32" cy="32" rx="27" ry="16" />
            <path d="M6 28C10 46 54 46 58 28M27 38l-1 9M37 38l1 9" />
          </g>,
          <g>
            <ellipse cx="32" cy="11" rx="5" ry="6" />
            <path d="M32 17v6" />
            {[0, 72, 144, 216, 288].map((a) => (
              <path
                key={a}
                transform={"rotate(" + a + " 32 37)"}
                d="M28 32C15 15 49 15 36 32"
              />
            ))}
            <circle cx="32" cy="37" r="6" />
          </g>,
          <g>
            <ellipse cx="32" cy="10" rx="4" ry="6" />
            <rect x="16" y="16" width="32" height="40" rx="13" />
            <Sprig x={32} y={36} size={1.45} />
          </g>,
          <g transform="rotate(-41 32 32)">
            {[13, 32, 51].map((x) => (
              <rect key={x} x={x - 9} y="25" rx="7" height="14" width="18" />
            ))}
            <path d="M17 32H28M36 32H47" />
          </g>,
          <g>
            <circle cx="32" cy="32" r="23" />
            <circle cx="32" cy="32" r="18.5" strokeWidth="1.15" />
            <Sprig x={32} y={32} size={1.45} />
          </g>,
        ][i]
      }
    </svg>
  );
}

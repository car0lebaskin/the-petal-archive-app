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
export function Jewel({ i }) {
  const id = React.useId().replaceAll(":", "");
  const gold = "url(#g" + id + ")";
  const flower = (x, y, s, color = "#b66c55") => (
    <g
      transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
      stroke="none"
      fill={color}
    >
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse
          key={a}
          cy="-4"
          rx="2.45"
          ry="3.85"
          transform={"rotate(" + a + ")"}
        />
      ))}
      <circle r="2.3" fill="#d3a347" />
    </g>
  );
  const med = (x, y, r, c) => (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fffdf1" strokeWidth="2.4" />
      {flower(x, y, r / 10, c)}
    </g>
  );
  return (
    <svg
      viewBox="0 0 76 62"
      aria-hidden="true"
      className="jewel"
      stroke={gold}
      fill="none"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={"g" + id} x1="0" y1="0" x2="1" y2=".6">
          <stop stopColor="#855224" />
          <stop offset=".26" stopColor="#d4a05c" />
          <stop offset=".51" stopColor="#9f692d" />
          <stop offset=".7" stopColor="#e2be7a" />
          <stop offset="1" stopColor="#91602e" />
        </linearGradient>
      </defs>
      {
        [
          <g>
            <path
              d="M10 6Q17 29 38 34Q57 30 66 6"
              strokeWidth="2"
              strokeDasharray="2 2.7"
            />
            <ellipse cx="38" cy="34" rx="2.5" ry="4" />
            {med(38, 46, 10, "#627f9d")}
          </g>,
          <g transform="rotate(-24 38 31)">
            {Array.from({ length: 18 }, (_, n) => {
              const a = (n * Math.PI) / 9;
              return (
                <ellipse
                  key={n}
                  cx={38 + 28 * Math.cos(a)}
                  cy={31 + 16 * Math.sin(a)}
                  rx="4.8"
                  ry="2.6"
                  strokeWidth="1.8"
                  transform={
                    "rotate(" +
                    (Math.atan2(16 * Math.cos(a), -28 * Math.sin(a)) * 180) /
                      Math.PI +
                    " " +
                    (38 + 28 * Math.cos(a)) +
                    " " +
                    (31 + 16 * Math.sin(a)) +
                    ")"
                  }
                />
              );
            })}
            {med(32, 47, 8, "#ad6278")}
          </g>,
          <g transform="rotate(27 38 31)">
            <ellipse cx="38" cy="34" rx="17" ry="21" strokeWidth="5" />
            <path d="M21 32q-1 23 17 23" stroke="#efd399" strokeWidth="1" />
            {med(38, 15, 11)}
          </g>,
          <g>
            {[23, 51].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="19" rx="8" ry="12" />
                <path d={"M" + x + " 31v5"} />
                {med(x, 44, 10, "#7974a1")}
              </g>
            ))}
          </g>,
          <g transform="rotate(-30 38 31)">
            <ellipse cx="38" cy="31" rx="29" ry="16" strokeWidth="5" />
            <ellipse
              cx="38"
              cy="31"
              rx="29"
              ry="16"
              strokeWidth="1"
              stroke="#efd399"
            />
            {[22, 39, 56].map((x) => (
              <circle
                key={x}
                cx={x}
                cy={x === 39 ? 47 : 44}
                r="3.2"
                fill="white"
                strokeWidth="1.3"
              />
            ))}
          </g>,
          <g>
            <ellipse cx="38" cy="12" rx="6" ry="7" />
            <path d="M38 21v-2" />
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse
                key={a}
                transform={"rotate(" + a + " 38 37)"}
                cx="38"
                cy="26"
                rx="7"
                ry="10"
                fill="#efc5b4"
                strokeWidth="1.6"
              />
            ))}
            <circle cx="38" cy="37" r="5" fill={gold} />
          </g>,
          <g>
            <ellipse cx="38" cy="10" rx="4" ry="6" />
            <rect x="22" y="16" width="32" height="39" rx="11" fill="#fff9e6" />
            <path
              d="M34 48q11-11 4-17m1 10q1-6 9-7m-10 9q-3-6-10-6"
              stroke="#76926b"
              strokeWidth="1.5"
            />
            {flower(36, 29, 1, "#bd7181")}
          </g>,
          <g transform="rotate(-38 38 31)">
            {[10, 28, 46, 64].map((x, n) => (
              <rect
                key={x}
                x={x - 11}
                y={n % 2 ? 25 : 28}
                width="22"
                height={n % 2 ? 12 : 6}
                rx="5"
              />
            ))}
          </g>,
          <g>
            <circle cx="38" cy="31" r="25" fill="#f4e9cd" strokeWidth="1.6" />
            <circle cx="38" cy="31" r="21" strokeWidth=".8" />
            {flower(33, 26, 1.45, "#869c9a")}
            {flower(47, 36, 1.1)}
            {flower(31, 41, 0.65, "#caa05c")}
          </g>,
        ][i]
      }
    </svg>
  );
}

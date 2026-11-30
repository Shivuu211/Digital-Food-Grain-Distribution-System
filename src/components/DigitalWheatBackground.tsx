import React from "react";

export default function DigitalWheatBackground() {
  // Helper to generate a matrix of glowing dots for a single wheat grain kernel
  const renderKernelDots = (
    cx: number,
    cy: number,
    angle: number,
    width = 28,
    height = 12,
    dotDensityX = 4,
    dotDensityY = 3,
    color = "#38bdf8",
    alphaMultiplier = 1
  ) => {
    const dots = [];
    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    for (let ix = -dotDensityX; ix <= dotDensityX; ix++) {
      for (let iy = -dotDensityY; iy <= dotDensityY; iy++) {
        const nx = ix / dotDensityX;
        const ny = iy / dotDensityY;
        if (nx * nx + ny * ny <= 0.9) {
          const px = (ix / dotDensityX) * (width / 2);
          const py = (iy / dotDensityY) * (height / 2);
          
          const rx = px * cos - py * sin;
          const ry = px * sin + py * cos;

          const pseudoAlpha =
            (0.5 + 0.5 * Math.abs(Math.sin((cx + ix * 5 + cy + iy * 11) * 1.4))) * alphaMultiplier;
          const rSize = 1.1 + 0.5 * Math.abs(Math.cos(ix * 2 + iy * 3));

          dots.push(
            <circle
              key={`${cx}-${cy}-${ix}-${iy}`}
              cx={cx + rx}
              cy={cy + ry}
              r={rSize}
              fill={color}
              opacity={pseudoAlpha}
            />
          );
        }
      }
    }
    return dots;
  };

  // Helper to render one full digital wheat stalk
  const renderStalk = (
    baseX: number,
    baseY: number,
    height: number,
    kernelCount: number,
    grainScale = 1,
    color = "#38bdf8",
    lean = 0,
    alpha = 0.8
  ) => {
    const kernels = [];
    const stemDots = [];

    const stemSegments = 26;
    for (let i = 0; i <= stemSegments; i++) {
      const t = i / stemSegments;
      const sx = baseX + lean * Math.pow(t, 1.4) * 35;
      const sy = baseY - t * height;
      const dotRadius = 1.1 + (1 - t) * 0.4;
      stemDots.push(
        <circle
          key={`stem-${baseX}-${i}`}
          cx={sx}
          cy={sy}
          r={dotRadius}
          fill={color}
          opacity={0.45 * alpha}
        />
      );
    }

    const earStartT = 0.25;
    for (let k = 0; k < kernelCount; k++) {
      const t = earStartT + ((1 - earStartT) * k) / kernelCount;
      const sx = baseX + lean * Math.pow(t, 1.4) * 35;
      const sy = baseY - t * height;

      const kernelWidth = (26 + (1 - Math.abs(t - 0.6) * 1.8) * 6) * grainScale;
      const kernelHeight = (11 + (1 - Math.abs(t - 0.6) * 1.8) * 3) * grainScale;

      // Left grain
      kernels.push(
        renderKernelDots(
          sx - 12 * grainScale,
          sy,
          -36 + lean * 8,
          kernelWidth,
          kernelHeight,
          4,
          2,
          color,
          alpha
        )
      );

      // Right grain
      kernels.push(
        renderKernelDots(
          sx + 12 * grainScale,
          sy,
          36 + lean * 8,
          kernelWidth,
          kernelHeight,
          4,
          2,
          color,
          alpha
        )
      );
    }

    // Tip kernel
    const topX = baseX + lean * 35;
    const topY = baseY - height - 10 * grainScale;
    kernels.push(
      renderKernelDots(
        topX,
        topY,
        0 + lean * 10,
        12 * grainScale,
        18 * grainScale,
        3,
        4,
        "#93c5fd",
        alpha
      )
    );

    return (
      <g key={`stalk-${baseX}-${baseY}`}>
        {stemDots}
        {kernels}
      </g>
    );
  };

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0">
      {/* 1. Deep Midnight Navy Atmosphere */}
      <div className="absolute inset-0 bg-[#061126]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1936] via-[#051124] to-[#020713]" />

      {/* 2. Soft Ambient Center Glows (Golden amber and cyan radiance) */}
      <div 
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[360px] rounded-full blur-[110px] opacity-25"
        style={{
          background: "radial-gradient(circle, #f59e0b 0%, #0284c7 50%, transparent 80%)"
        }}
      />
      <div 
        className="absolute top-10 left-1/4 w-[400px] h-[300px] rounded-full blur-[100px] opacity-15"
        style={{ background: "radial-gradient(circle, #38bdf8 0%, transparent 70%)" }}
      />
      <div 
        className="absolute bottom-10 right-1/4 w-[400px] h-[300px] rounded-full blur-[100px] opacity-15"
        style={{ background: "radial-gradient(circle, #0ea5e9 0%, transparent 70%)" }}
      />

      {/* 3. Subtle Digital Supply-Chain Circuit Waves & Nodes */}
      <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="wave-grad-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
            <stop offset="30%" stopColor="#38bdf8" stopOpacity="0.8" />
            <stop offset="70%" stopColor="#f59e0b" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="wave-grad-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.05" />
            <stop offset="50%" stopColor="#0ea5e9" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Dynamic Curved Data Streams */}
        <path
          d="M -100 450 C 250 320, 500 520, 800 390 C 1100 260, 1350 460, 1600 360"
          fill="none"
          stroke="url(#wave-grad-1)"
          strokeWidth="1.5"
          strokeDasharray="4 6"
        />
        <path
          d="M -50 520 C 300 420, 550 580, 850 470 C 1150 360, 1400 520, 1650 440"
          fill="none"
          stroke="url(#wave-grad-2)"
          strokeWidth="1"
          strokeDasharray="3 8"
        />

        {/* Pulse Network Connection Points */}
        {[
          { cx: 260, cy: 375, col: "#38bdf8", size: 3 },
          { cx: 580, cy: 460, col: "#f59e0b", size: 3.5 },
          { cx: 920, cy: 370, col: "#38bdf8", size: 3 },
          { cx: 1240, cy: 450, col: "#10b981", size: 3 }
        ].map((pt, i) => (
          <g key={`net-pt-${i}`}>
            <circle cx={pt.cx} cy={pt.cy} r={pt.size} fill={pt.col} />
            <circle cx={pt.cx} cy={pt.cy} r={pt.size * 2.5} stroke={pt.col} strokeWidth="0.75" opacity="0.5" />
          </g>
        ))}
      </svg>

      {/* 4. Flanking Digital Particle Wheat Sheaves (Framing Left & Right gracefully) */}
      <div className="absolute inset-0 flex justify-between items-center pointer-events-none px-2 sm:px-6 md:px-12 lg:px-20">
        {/* Left Side Wheat Cluster */}
        <svg
          className="w-48 sm:w-60 md:w-72 lg:w-80 h-[500px] md:h-[580px] text-sky-400 opacity-60 md:opacity-75 drop-shadow-[0_0_15px_rgba(56,189,248,0.4)]"
          viewBox="0 0 320 600"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Main outer stalk */}
          {renderStalk(80, 580, 420, 11, 0.95, "#00f0ff", -0.15, 0.9)}
          {/* Secondary inner stalk */}
          {renderStalk(160, 590, 360, 9, 0.82, "#38bdf8", -0.08, 0.75)}
          {/* Third small accent stalk */}
          {renderStalk(230, 600, 290, 8, 0.7, "#0ea5e9", 0.05, 0.55)}
        </svg>

        {/* Right Side Wheat Cluster (Mirrored) */}
        <svg
          className="w-48 sm:w-60 md:w-72 lg:w-80 h-[500px] md:h-[580px] text-sky-400 opacity-60 md:opacity-75 drop-shadow-[0_0_15px_rgba(56,189,248,0.4)] transform -scale-x-100"
          viewBox="0 0 320 600"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Main outer stalk */}
          {renderStalk(80, 580, 420, 11, 0.95, "#00f0ff", -0.15, 0.9)}
          {/* Secondary inner stalk */}
          {renderStalk(160, 590, 360, 9, 0.82, "#38bdf8", -0.08, 0.75)}
          {/* Third small accent stalk */}
          {renderStalk(230, 600, 290, 8, 0.7, "#0ea5e9", 0.05, 0.55)}
        </svg>
      </div>

      {/* 5. Minimal Ambient Floating Dust & Micro-Glints */}
      <div className="absolute inset-0 pointer-events-none">
        {[
          { top: "18%", left: "22%", size: "w-1.5 h-1.5", delay: "0s", opacity: "opacity-40" },
          { top: "26%", left: "78%", size: "w-1.5 h-1.5", delay: "1.4s", opacity: "opacity-50" },
          { top: "68%", left: "18%", size: "w-1 h-1", delay: "2.2s", opacity: "opacity-35" },
          { top: "72%", left: "82%", size: "w-1.5 h-1.5", delay: "0.9s", opacity: "opacity-45" },
          { top: "45%", left: "14%", size: "w-1 h-1", delay: "1.8s", opacity: "opacity-30" },
          { top: "48%", left: "86%", size: "w-1 h-1", delay: "2.7s", opacity: "opacity-35" },
        ].map((p, idx) => (
          <div
            key={`glint-${idx}`}
            className={`absolute ${p.size} rounded-full bg-cyan-300 shadow-[0_0_8px_#38bdf8] ${p.opacity} animate-pulse`}
            style={{
              top: p.top,
              left: p.left,
              animationDelay: p.delay,
              animationDuration: "3.8s"
            }}
          />
        ))}
      </div>

      {/* 6. Soft Perimeter Vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#061126] via-transparent to-[#061126]/60 pointer-events-none" />
    </div>
  );
}


import React, { useId } from "react";
import { motion } from "framer-motion";

const ROTORS = [
  { id: "FL", cx: 74, cy: 74, cw: true, navColor: "#22c55e" },   // Front-Left (Starboard/Port nav)
  { id: "FR", cx: 246, cy: 74, cw: false, navColor: "#22c55e" }, // Front-Right
  { id: "RL", cx: 74, cy: 226, cw: false, navColor: "#ef4444" }, // Rear-Left
  { id: "RR", cx: 246, cy: 226, cw: true, navColor: "#ef4444" }, // Rear-Right
];

export default function DroneCraft({
  powered = false,
  rcLinked = false,
  lightOn = false,
  armed = false,
  tiltX = 0,
  tiltY = 0,
  beamAngle = 0,
  showBeam = true,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");

  return (
    <motion.div
      animate={{
        rotateX: tiltY,
        rotateY: tiltX,
        y: armed ? [0, -4, 0] : 0,
      }}
      transition={{
        rotateX: { type: "spring", stiffness: 120, damping: 18 },
        rotateY: { type: "spring", stiffness: 120, damping: 18 },
        y: armed
          ? { repeat: Infinity, duration: 2.6, ease: "easeInOut" }
          : { duration: 0.4 },
      }}
      style={{ transformStyle: "preserve-3d" }}
      className={`relative select-none ${className}`}
    >
      <svg
        viewBox="0 0 320 300"
        className="h-full w-full overflow-visible"
        aria-label="STM32 Quadcopter Drone"
      >
        <defs>
          {/* Carbon & anodized frame gradient */}
          <linearGradient id={`${uid}-carbon`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#262b34" />
            <stop offset="50%" stopColor="#171a21" />
            <stop offset="100%" stopColor="#0f1217" />
          </linearGradient>

          <linearGradient id={`${uid}-copper`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8c4d2d" />
            <stop offset="50%" stopColor="#c67d58" />
            <stop offset="100%" stopColor="#e29c78" />
          </linearGradient>

          {/* Rotor blur radial gradient */}
          <radialGradient id={`${uid}-propBlur`} cx="50%" cy="50%" r="50%">
            <stop offset="15%" stopColor="#38bdf8" stopOpacity="0.06" />
            <stop offset="68%" stopColor="#94a3b8" stopOpacity="0.16" />
            <stop offset="92%" stopColor="#38bdf8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>

          {/* Gimbal Spotlight Volumetric Beam (crisp studio-white LED) */}
          <linearGradient id={`${uid}-beam`} x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
            <stop offset="22%" stopColor="#f8fafc" stopOpacity="0.34" />
            <stop offset="60%" stopColor="#bae6fd" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0" />
          </linearGradient>

          <radialGradient id={`${uid}-lensFlare`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="45%" stopColor="#e0f2fe" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>

          <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Volumetric Attached Searchlight Cone (Nose-mounted forward/downward beam) */}
        {lightOn && showBeam && (
          <g
            transform={`rotate(${beamAngle} 160 54)`}
            style={{ pointerEvents: "none" }}
          >
            {/* Outer soft spill */}
            <motion.polygon
              initial={{ opacity: 0, scaleY: 0.3 }}
              animate={{ opacity: 1, scaleY: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "160px 54px" }}
              points="148,52 172,52 380,-310 -60,-310"
              fill={`url(#${uid}-beam)`}
            />
            {/* Tighter high-intensity core */}
            <motion.polygon
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.95 }}
              transition={{ duration: 0.3 }}
              points="154,52 166,52 265,-250 55,-250"
              fill={`url(#${uid}-beam)`}
            />
          </g>
        )}

        {/* Rear 2.4GHz ELRS Diversity T-Antenna */}
        <g opacity={rcLinked ? 1 : 0.65}>
          <line x1="160" y1="212" x2="160" y2="254" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="132" y1="254" x2="188" y2="254" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <line x1="133" y1="254" x2="187" y2="254" stroke="#c67d58" strokeWidth="1.2" strokeLinecap="round" />
          {/* RF Signal Arcs when RC linked */}
          {rcLinked && (
            <g fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round">
              <motion.path
                d="M144,264 Q160,273 176,264"
                animate={{ opacity: [0.2, 0.9, 0.2] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
              />
              <motion.path
                d="M134,271 Q160,284 186,271"
                animate={{ opacity: [0.1, 0.7, 0.1] }}
                transition={{ repeat: Infinity, duration: 1.5, delay: 0.35 }}
              />
            </g>
          )}
        </g>

        {/* Carbon X-Frame Arms */}
        <g strokeLinecap="round">
          {/* Diagonal structural struts */}
          <line x1="74" y1="74" x2="246" y2="226" stroke={`url(#${uid}-carbon)`} strokeWidth="15" />
          <line x1="246" y1="74" x2="74" y2="226" stroke={`url(#${uid}-carbon)`} strokeWidth="15" />
          {/* Highlight bevels */}
          <line x1="74" y1="74" x2="246" y2="226" stroke="#3b4351" strokeWidth="1.2" opacity="0.6" />
          <line x1="246" y1="74" x2="74" y2="226" stroke="#3b4351" strokeWidth="1.2" opacity="0.6" />

          {/* Copper PCB ESC Bus Traces along arms */}
          <line
            x1="88"
            y1="86"
            x2="132"
            y2="125"
            stroke={powered ? "#c67d58" : "#52423a"}
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <line
            x1="232"
            y1="86"
            x2="188"
            y2="125"
            stroke={powered ? "#c67d58" : "#52423a"}
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <line
            x1="88"
            y1="214"
            x2="132"
            y2="175"
            stroke={powered ? "#c67d58" : "#52423a"}
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <line
            x1="232"
            y1="214"
            x2="188"
            y2="175"
            stroke={powered ? "#c67d58" : "#52423a"}
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        </g>

        {/* Central Fuselage & Flight Controller Stack */}
        <g>
          {/* Lower Carbon Chassis Plate */}
          <rect
            x="118"
            y="84"
            width="84"
            height="132"
            rx="16"
            fill={`url(#${uid}-carbon)`}
            stroke="#3f4756"
            strokeWidth="1.5"
          />

          {/* Matte Black PCB Flight Controller */}
          <rect
            x="126"
            y="108"
            width="68"
            height="84"
            rx="8"
            fill="#0b1016"
            stroke={powered ? "#c67d58" : "#334155"}
            strokeWidth="1.2"
          />

          {/* M3 Mounting Standoffs (Gold/Brass hex nuts) */}
          {[
            [133, 115],
            [187, 115],
            [133, 185],
            [187, 185],
          ].map(([sx, sy], idx) => (
            <g key={idx}>
              <circle cx={sx} cy={sy} r="3.6" fill="#c67d58" />
              <circle cx={sx} cy={sy} r="1.6" fill="#0b1016" />
            </g>
          ))}

          {/* STM32F4 Flight Controller MCU Package */}
          <rect
            x="145"
            y="135"
            width="30"
            height="30"
            rx="3"
            fill="#141920"
            stroke="#475569"
            strokeWidth="1"
          />
          {/* MCU Pins */}
          {[-10, -5, 0, 5, 10].map((offset) => (
            <React.Fragment key={offset}>
              <line x1={160 + offset} y1="131" x2={160 + offset} y2="135" stroke="#94a3b8" strokeWidth="1.3" />
              <line x1={160 + offset} y1="165" x2={160 + offset} y2="169" stroke="#94a3b8" strokeWidth="1.3" />
              <line x1="141" y1={150 + offset} x2="145" y2={150 + offset} stroke="#94a3b8" strokeWidth="1.3" />
              <line x1="175" y1={150 + offset} x2="179" y2={150 + offset} stroke="#94a3b8" strokeWidth="1.3" />
            </React.Fragment>
          ))}
          <text
            x="160"
            y="149"
            textAnchor="middle"
            fill={powered ? "#e2e8f0" : "#64748b"}
            fontSize="5.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
          >
            STM32
          </text>
          <text
            x="160"
            y="157"
            textAnchor="middle"
            fill={powered ? "#38bdf8" : "#475569"}
            fontSize="4.6"
            fontFamily="JetBrains Mono, monospace"
          >
            FC_F4
          </text>

          {/* Silkscreen labels */}
          <text
            x="160"
            y="121"
            textAnchor="middle"
            fill="#64748b"
            fontSize="5"
            fontFamily="JetBrains Mono, monospace"
            letterSpacing="0.8"
          >
            BB-QUAD v2.6
          </text>

          {/* FC Telemetry SMD LEDs */}
          <circle
            cx="143"
            cy="181"
            r="2.4"
            fill={powered ? "#22c55e" : "#334155"}
            filter={powered ? `url(#${uid}-glow)` : undefined}
          />
          <circle
            cx="154"
            cy="181"
            r="2.4"
            fill={rcLinked ? "#38bdf8" : "#334155"}
            filter={rcLinked ? `url(#${uid}-glow)` : undefined}
          />
          <circle
            cx="166"
            cy="181"
            r="2.4"
            fill={armed ? "#f59e0b" : "#334155"}
            filter={armed ? `url(#${uid}-glow)` : undefined}
          />
          <circle
            cx="177"
            cy="181"
            r="2.4"
            fill={lightOn ? "#fef08a" : "#334155"}
            filter={lightOn ? `url(#${uid}-glow)` : undefined}
          />
        </g>

        {/* Nose-Mounted Gimbal Searchlight Assembly */}
        <g>
          {/* Aluminum heatsink housing */}
          <rect
            x="141"
            y="58"
            width="38"
            height="24"
            rx="6"
            fill="#1e242d"
            stroke={lightOn ? "#e0f2fe" : "#475569"}
            strokeWidth="1.4"
          />
          {/* Cooling fins */}
          <line x1="146" y1="64" x2="174" y2="64" stroke="#334155" strokeWidth="1.2" />
          <line x1="146" y1="69" x2="174" y2="69" stroke="#334155" strokeWidth="1.2" />
          <line x1="146" y1="74" x2="174" y2="74" stroke="#334155" strokeWidth="1.2" />

          {/* Dual Optical LED Lens Bar */}
          <rect
            x="146"
            y="50"
            width="28"
            height="10"
            rx="4"
            fill={lightOn ? "#ffffff" : "#0f172a"}
            stroke="#64748b"
            strokeWidth="1.1"
          />
          <circle cx="153" cy="55" r="3" fill={lightOn ? "#ffffff" : "#334155"} />
          <circle cx="167" cy="55" r="3" fill={lightOn ? "#ffffff" : "#334155"} />

          {/* Lens Flare Glow when Light is ON */}
          {lightOn && (
            <motion.circle
              cx="160"
              cy="53"
              r="22"
              fill={`url(#${uid}-lensFlare)`}
              animate={{ opacity: [0.82, 1, 0.82], scale: [0.96, 1.05, 0.96] }}
              transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
              style={{ transformOrigin: "160px 53px" }}
            />
          )}
        </g>

        {/* 4 Brushless Motors, Nav LEDs & Carbon Propellers (centered cleanly at motor shaft) */}
        {ROTORS.map((r, idx) => {
          const idleAngle = powered ? (r.cw ? 22 : -22) : idx % 2 === 0 ? 18 : -18;
          return (
            <g key={r.id} transform={`translate(${r.cx} ${r.cy})`}>
              {/* Motor Mount Base */}
              <circle cx="0" cy="0" r="18" fill="#141820" stroke="#334155" strokeWidth="1.4" />
              {/* Exposed Copper Stator Ring */}
              <circle
                cx="0"
                cy="0"
                r="12"
                fill="none"
                stroke={`url(#${uid}-copper)`}
                strokeWidth="3"
                strokeDasharray="3 2"
              />
              {/* Arm-tip Navigation LED */}
              <circle
                cx={r.cx < 160 ? -12 : 12}
                cy={r.cy < 150 ? -12 : 12}
                r="2.8"
                fill={rcLinked ? r.navColor : "#334155"}
                filter={rcLinked ? `url(#${uid}-glow)` : undefined}
              />

              {/* Propeller Guard / Swept Ring */}
              <circle
                cx="0"
                cy="0"
                r="45"
                fill={armed ? `url(#${uid}-propBlur)` : "none"}
                stroke={armed ? "rgba(56, 189, 248, 0.35)" : "rgba(148, 163, 184, 0.14)"}
                strokeWidth={armed ? "1.2" : "1"}
                strokeDasharray={armed ? "10 6" : "3 5"}
              />

              {/* Spinning / Static 2-Blade Carbon Propeller anchored strictly at (0, 0) */}
              <g
                className={armed ? (r.cw ? "drone-rotor-cw" : "drone-rotor-ccw") : undefined}
                transform={armed ? undefined : `rotate(${idleAngle})`}
              >
                {/* Blade A (symmetrical around 0,0) */}
                <path
                  d="M -3 0 Q -22 -8 -41 -2 Q -22 6 -3 0 Z"
                  fill={armed ? "rgba(226, 232, 240, 0.45)" : "#1e293b"}
                  stroke={armed ? "rgba(56, 189, 248, 0.55)" : "#475569"}
                  strokeWidth="0.9"
                />
                {/* Blade B (symmetrical 180° opposite) */}
                <path
                  d="M 3 0 Q 22 8 41 2 Q 22 -6 3 0 Z"
                  fill={armed ? "rgba(226, 232, 240, 0.45)" : "#1e293b"}
                  stroke={armed ? "rgba(56, 189, 248, 0.55)" : "#475569"}
                  strokeWidth="0.9"
                />
              </g>

              {/* Center Prop Nut */}
              <circle cx="0" cy="0" r="5.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="2" fill={armed ? "#38bdf8" : "#64748b"} />
            </g>
          );
        })}
      </svg>
    </motion.div>
  );
}

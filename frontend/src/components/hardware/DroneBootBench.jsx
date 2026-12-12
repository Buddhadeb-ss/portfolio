import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BatteryCharging,
  Radio,
  Sun,
  Volume2,
  VolumeX,
  ArrowRight,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  ChevronsRight,
  ShieldCheck,
} from "lucide-react";
import DroneCraft from "./DroneCraft";
import StatusLed from "./StatusLed";
import { droneAudio } from "../../lib/droneAudio";

const CABLES = [
  {
    id: "vbat",
    label: "4S LiPo Harness",
    connector: "XT60_16.4V",
    clue: "High-current DC main power rail",
    portLabel: "J1: XT60_VBAT",
    portSub: "16.4V POWER BUS",
    color: "#f59e0b",
    glow: "rgba(245, 158, 11, 0.55)",
    icon: BatteryCharging,
  },
  {
    id: "rc",
    label: "2.4GHz ELRS Bus",
    connector: "UART_RX/TX",
    clue: "250Hz telemetry & radio link",
    portLabel: "J2: UART_ELRS",
    portSub: "2.4GHz RX/TX",
    color: "#38bdf8",
    glow: "rgba(56, 189, 248, 0.55)",
    icon: Radio,
  },
  {
    id: "light",
    label: "Gimbal Floodlight",
    connector: "PWM_AUX1",
    clue: "High-CRI LED spotlight driver",
    portLabel: "J3: PWM_LIGHT",
    portSub: "NOSE OPTICS",
    color: "#e2e8f0",
    glow: "rgba(226, 232, 240, 0.65)",
    icon: Sun,
  },
];

// Physical socket order on the drone rig (intentionally distinct from cable order so user matches real ports)
const RIG_PORTS = ["light", "rc", "vbat"];

function makeCablePath(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const sag = Math.min(72, Math.max(22, Math.hypot(dx, dy) * 0.22));
  const cx1 = x1 + dx * 0.35;
  const cy1 = y1 + sag;
  const cx2 = x2 - dx * 0.35;
  const cy2 = y2 + sag * 0.5;
  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

export default function DroneBootBench({
  open,
  muted,
  onToggleMute,
  onComplete,
  onSkip,
}) {
  const [connected, setConnected] = useState({ vbat: false, rc: false, light: false });
  const [phase, setPhase] = useState("wiring"); // "wiring" | "readyToArm" | "arming" | "illuminating"
  const [draggingId, setDraggingId] = useState(null);
  const [selectedCable, setSelectedCable] = useState(null);
  const [pointerPos, setPointerPos] = useState({ x: 0, y: 0 });
  const [hoveredPort, setHoveredPort] = useState(null);
  const [wireCoords, setWireCoords] = useState({});
  const [sparkEvent, setSparkEvent] = useState(null); // { id, x, y, type: 'ok' | 'err', key }
  const [statusMsg, setStatusMsg] = useState({
    type: "info",
    text: "Drag each harness plug onto its matching socket on the quadcopter.",
  });
  const [throttle, setThrottle] = useState(0);
  const [shakeRig, setShakeRig] = useState(false);

  const stageRef = useRef(null);
  const sourceRefs = useRef({});
  const targetRefs = useRef({});
  const lastTickStepRef = useRef(0);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const allConnected = connected.vbat && connected.rc && connected.light;
  const armed = phase === "arming" || phase === "illuminating" || throttle >= 52;

  // Reset state whenever bench opens
  useEffect(() => {
    if (open) {
      setConnected({ vbat: false, rc: false, light: false });
      setPhase("wiring");
      setDraggingId(null);
      setSelectedCable(null);
      setHoveredPort(null);
      setSparkEvent(null);
      setThrottle(0);
      lastTickStepRef.current = 0;
      setStatusMsg({
        type: "info",
        text: "Drag each harness plug onto its matching socket on the quadcopter.",
      });
    }
  }, [open]);

  const measureCoords = useCallback(() => {
    if (!stageRef.current) return;
    const stageRect = stageRef.current.getBoundingClientRect();
    const next = {};

    CABLES.forEach((cable) => {
      const srcEl = sourceRefs.current[cable.id];
      const tgtEl = targetRefs.current[cable.id];
      if (srcEl && tgtEl) {
        const s = srcEl.getBoundingClientRect();
        const t = tgtEl.getBoundingClientRect();
        next[cable.id] = {
          sx: s.left + s.width / 2 - stageRect.left,
          sy: s.top + s.height / 2 - stageRect.top,
          tx: t.left + t.width / 2 - stageRect.left,
          ty: t.top + t.height / 2 - stageRect.top,
        };
      }
    });

    setWireCoords(next);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    measureCoords();
    const t = setTimeout(measureCoords, 200);
    window.addEventListener("resize", measureCoords);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measureCoords);
    };
  }, [open, measureCoords, phase]);

  const triggerSparkAtPort = useCallback((portId, type) => {
    const coord = wireCoords[portId];
    if (!coord) return;
    setSparkEvent({
      id: portId,
      x: coord.tx,
      y: coord.ty,
      type,
      key: Date.now() + Math.random(),
    });
    setTimeout(() => {
      setSparkEvent((prev) => (prev?.id === portId ? null : prev));
    }, 650);
  }, [wireCoords]);

  const attemptPatch = useCallback(
    (cableId, portId) => {
      if (phase !== "wiring" || !cableId || !portId) return;
      if (connected[cableId]) return;

      if (cableId !== portId) {
        // Mismatch: reject with buzz, rig shake, and red spark!
        droneAudio.playPinMismatch();
        triggerSparkAtPort(portId, "err");
        setShakeRig(true);
        setTimeout(() => setShakeRig(false), 380);
        const cableObj = CABLES.find((c) => c.id === cableId);
        const portObj = CABLES.find((c) => c.id === portId);
        setStatusMsg({
          type: "error",
          text: `PIN MISMATCH: ${cableObj?.connector} cannot plug into ${portObj?.portLabel}!`,
        });
        return;
      }

      // Valid match!
      droneAudio.playWireSnap();
      triggerSparkAtPort(portId, "ok");
      if (cableId === "vbat") setTimeout(() => droneAudio.playBatteryConnect(), 40);
      if (cableId === "rc") setTimeout(() => droneAudio.playRcBind(), 40);
      if (cableId === "light") setTimeout(() => droneAudio.playLightSwitch(true), 40);

      setSelectedCable(null);
      setConnected((prev) => ({ ...prev, [cableId]: true }));

      const labels = {
        vbat: "16.4V rail online — BLHeli ESC boot tone verified.",
        rc: "ELRS 2.4GHz receiver bound — nav strobes active.",
        light: "Gimbal floodlight bus latched — ready to arm.",
      };
      setStatusMsg({ type: "ok", text: labels[cableId] });
    },
    [phase, connected, triggerSparkAtPort]
  );

  // Move to "readyToArm" stage once all 3 cables are patched
  useEffect(() => {
    if (!open || !allConnected || phase !== "wiring") return;
    const t = setTimeout(() => {
      setPhase("readyToArm");
      setStatusMsg({
        type: "ready",
        text: "All buses verified! Slide the Throttle Lever to 100% to arm & launch.",
      });
    }, 450);
    return () => clearTimeout(t);
  }, [open, allConnected, phase]);

  // Arming -> Illuminating -> Portfolio Launch
  useEffect(() => {
    if (!open || phase !== "arming") return;
    droneAudio.playArmAndTakeoff();
    const t = setTimeout(() => {
      setPhase("illuminating");
    }, 900);
    return () => clearTimeout(t);
  }, [open, phase]);

  useEffect(() => {
    if (!open || phase !== "illuminating") return;
    const t = setTimeout(() => {
      onCompleteRef.current?.({ startTour: true });
    }, 620);
    return () => clearTimeout(t);
  }, [open, phase]);

  // Escape key to skip
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onSkip?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onSkip]);

  // Pointer drag tracking across all 3 ports (detects BOTH matching and wrong ports!)
  useEffect(() => {
    if (!draggingId) return;

    const findNearestPort = (x, y) => {
      let bestId = null;
      let bestDist = 66;
      RIG_PORTS.forEach((pid) => {
        const coord = wireCoords[pid];
        if (!coord) return;
        const d = Math.hypot(x - coord.tx, y - coord.ty);
        if (d < bestDist) {
          bestDist = d;
          bestId = pid;
        }
      });
      return bestId;
    };

    const handleMove = (e) => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setPointerPos({ x, y });
      setHoveredPort(findNearestPort(x, y));
    };

    const handleUp = (e) => {
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const dropPort = findNearestPort(x, y);
        if (dropPort) {
          attemptPatch(draggingId, dropPort);
        }
      }
      setDraggingId(null);
      setHoveredPort(null);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [draggingId, wireCoords, attemptPatch]);

  const handleStartDrag = (e, cableId) => {
    if (connected[cableId] || phase !== "wiring") return;
    if (!stageRef.current) return;
    measureCoords();
    const rect = stageRef.current.getBoundingClientRect();
    setPointerPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setDraggingId(cableId);
    setSelectedCable(cableId);
  };

  const handleThrottleChange = (val) => {
    if (phase !== "readyToArm") return;
    const clamped = Math.max(0, Math.min(100, Number(val)));
    setThrottle(clamped);

    const step = Math.floor(clamped / 16);
    if (step > lastTickStepRef.current) {
      lastTickStepRef.current = step;
      droneAudio.playThrottleStep(clamped / 100);
    }

    if (clamped >= 96) {
      setThrottle(100);
      setPhase("arming");
      setStatusMsg({
        type: "ok",
        text: "THROTTLE 100% — ROTORS ARMED & IGNITING PORTFOLIO!",
      });
    }
  };

  const handleThrottleRelease = () => {
    if (phase === "readyToArm" && throttle < 96) {
      setThrottle(0);
      lastTickStepRef.current = 0;
    }
  };

  const resetBench = () => {
    setConnected({ vbat: false, rc: false, light: false });
    setPhase("wiring");
    setSelectedCable(null);
    setDraggingId(null);
    setThrottle(0);
    lastTickStepRef.current = 0;
    setStatusMsg({
      type: "info",
      text: "Drag each harness plug onto its matching socket on the quadcopter.",
    });
  };

  const connectedCount = Object.values(connected).filter(Boolean).length;
  const activeCableId = draggingId || selectedCable;
  const rpmReadout =
    phase === "arming" || phase === "illuminating"
      ? "18,400 RPM"
      : `${Math.round((throttle / 100) * 16800).toLocaleString()} RPM`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="drone-boot-bench"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#05080d] text-slate-100"
          data-testid="drone-boot-bench"
        >
          {/* Animated ESD Bench Grid + Subtle Radar Scanline */}
          <div
            className="pointer-events-none fixed inset-0 opacity-35"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(56,189,248,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.07) 1px, transparent 1px)",
              backgroundSize: "34px 34px",
            }}
          />
          <motion.div
            aria-hidden="true"
            animate={{ y: ["-10%", "110%"] }}
            transition={{ repeat: Infinity, duration: 7, ease: "linear" }}
            className="pointer-events-none fixed inset-x-0 h-32 opacity-20"
            style={{
              background:
                "linear-gradient(to bottom, transparent, rgba(56,189,248,0.16), transparent)",
            }}
          />

          {/* Ambient Spotlight Bloom controlled by Light Connection + Throttle */}
          <motion.div
            aria-hidden="true"
            animate={{
              opacity:
                phase === "illuminating"
                  ? 1
                  : connected.light
                  ? 0.25 + (throttle / 100) * 0.55
                  : 0,
              scale: phase === "illuminating" ? 2.4 : 1 + (throttle / 100) * 0.35,
            }}
            transition={{ duration: phase === "illuminating" ? 0.6 : 0.25, ease: "easeOut" }}
            className="pointer-events-none fixed inset-0"
            style={{
              background:
                phase === "illuminating"
                  ? "radial-gradient(circle at 60% 40%, rgba(248,250,252,0.5) 0%, rgba(186,230,253,0.22) 38%, rgba(2,4,8,0.92) 82%)"
                  : "radial-gradient(circle at 62% 34%, rgba(248,250,252,0.22) 0%, rgba(56,189,248,0.1) 40%, transparent 72%)",
            }}
          />

          {/* Top Workbench Telemetry Header */}
          <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-4 pb-2 md:px-10">
            <div className="flex items-center gap-3 font-mono text-[11px] tracking-widest text-slate-400">
              <StatusLed
                color={allConnected ? "green" : connected.vbat ? "blue" : "amber"}
                label=""
                state={allConnected ? "on" : "blink"}
                size="xs"
              />
              <span className="uppercase text-slate-200">BB-QUAD // FLIGHT BENCH</span>
              <span className="hidden sm:inline text-slate-700">|</span>
              <span className="hidden sm:inline text-sky-400/90">
                STAGE {phase === "wiring" ? `1/2 · PATCH (${connectedCount}/3)` : "2/2 · ARM & FLY"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {connectedCount > 0 && (phase === "wiring" || phase === "readyToArm") && (
                <button
                  type="button"
                  onClick={resetBench}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/75 px-3 py-1.5 font-mono text-[11px] text-slate-300 transition hover:border-slate-500 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? "Unmute drone audio" : "Mute drone audio"}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/75 text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => onSkip?.()}
                data-testid="skip-boot-bench"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/85 px-3.5 py-1.5 font-mono text-[11px] tracking-wide text-slate-300 transition hover:border-slate-400 hover:text-white"
              >
                Skip Bench
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </header>

          {/* Main Interactive Bench Stage */}
          <div
            ref={stageRef}
            className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-3 md:px-10"
          >
            {/* Dynamic SVG Wires + Spark Burst Layer */}
            <svg
              className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              {CABLES.map((cable) => {
                const c = wireCoords[cable.id];
                if (!c) return null;

                if (connected[cable.id]) {
                  const d = makeCablePath(c.sx, c.sy, c.tx, c.ty);
                  return (
                    <g key={cable.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={cable.glow}
                        strokeWidth="8"
                        strokeLinecap="round"
                        opacity="0.28"
                      />
                      <motion.path
                        d={d}
                        fill="none"
                        stroke={cable.color}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        initial={{ pathLength: 0.15 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.28 }}
                      />
                      <motion.path
                        d={d}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray="6 26"
                        animate={{ strokeDashoffset: [0, -64] }}
                        transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                        opacity="0.85"
                      />
                    </g>
                  );
                }

                if (draggingId === cable.id) {
                  const snapCoord = hoveredPort ? wireCoords[hoveredPort] : null;
                  const snapX = snapCoord ? snapCoord.tx : pointerPos.x;
                  const snapY = snapCoord ? snapCoord.ty : pointerPos.y;
                  const d = makeCablePath(c.sx, c.sy, snapX, snapY);
                  const isMismatch = hoveredPort && hoveredPort !== cable.id;
                  const activeStroke = isMismatch ? "#f43f5e" : cable.color;

                  return (
                    <g key={cable.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={activeStroke}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeDasharray={isMismatch ? "4 4" : "8 4"}
                      />
                      <circle cx={snapX} cy={snapY} r="7" fill={activeStroke} />
                    </g>
                  );
                }

                return null;
              })}

              {/* Connection Spark Burst / Error Short Arc */}
              {sparkEvent && (
                <g key={sparkEvent.key} transform={`translate(${sparkEvent.x} ${sparkEvent.y})`}>
                  <motion.circle
                    r="8"
                    fill="none"
                    stroke={sparkEvent.type === "err" ? "#f43f5e" : "#38bdf8"}
                    strokeWidth="2.5"
                    initial={{ r: 6, opacity: 1 }}
                    animate={{ r: 38, opacity: 0 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                  />
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    return (
                      <motion.line
                        key={deg}
                        x1="0"
                        y1="0"
                        x2={Math.cos(rad) * 28}
                        y2={Math.sin(rad) * 28}
                        stroke={sparkEvent.type === "err" ? "#fb7185" : "#fef08a"}
                        strokeWidth="2"
                        strokeLinecap="round"
                        initial={{ pathLength: 0.4, opacity: 1 }}
                        animate={{ pathLength: 1, opacity: 0 }}
                        transition={{ duration: 0.45, ease: "easeOut" }}
                      />
                    );
                  })}
                </g>
              )}
            </svg>

            <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-10">
              {/* Left Column: Welcome Brief + Cable Harness Rack */}
              <div className="order-2 lg:order-1 lg:col-span-5 space-y-4">
                <div>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-sky-300"
                  >
                    <Sparkles className="h-3 w-3" />
                    Welcome to Buddhadeb&apos;s Hardware Lab
                  </motion.div>
                  <h1 className="mt-3 font-display text-2xl font-light tracking-tight text-white sm:text-3xl md:text-4xl">
                    Wire the quadcopter &amp; spool the spotlight.
                  </h1>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-400">
                    Drag each cable plug onto its matching socket on the drone (wrong pins trigger a short-guard warning), then slide the arming throttle to launch into the portfolio.
                  </p>
                </div>

                {/* Tactile Harness Plugs */}
                <div className="space-y-2.5">
                  {CABLES.map((cable) => {
                    const Icon = cable.icon;
                    const isDone = connected[cable.id];
                    const isDragging = draggingId === cable.id;
                    const isSelected = selectedCable === cable.id;

                    return (
                      <motion.div
                        key={cable.id}
                        whileHover={!isDone ? { x: 4 } : undefined}
                        onPointerDown={(e) => handleStartDrag(e, cable.id)}
                        onClick={() => {
                          if (!isDone && phase === "wiring") {
                            setSelectedCable((prev) => (prev === cable.id ? null : cable.id));
                            setStatusMsg({
                              type: "info",
                              text: `Holding ${cable.connector} — drop or tap its matching socket on the drone.`,
                            });
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        data-testid={`cable-plug-${cable.id}`}
                        className={`group relative flex items-center justify-between rounded-xl border p-3.5 transition-all select-none ${
                          isDone
                            ? "border-emerald-500/40 bg-emerald-950/20 cursor-default"
                            : isDragging
                            ? "border-sky-400/80 bg-slate-800/90 scale-[1.02] cursor-grabbing touch-none shadow-lg"
                            : isSelected
                            ? "border-sky-400/70 bg-slate-900 cursor-grab touch-none ring-1 ring-sky-400/40"
                            : "border-slate-800 bg-slate-900/75 hover:border-slate-600 hover:bg-slate-900 cursor-grab active:cursor-grabbing touch-none"
                        }`}
                      >
                        <div className="flex items-center gap-3 pr-3">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-transform group-hover:scale-105"
                            style={{
                              borderColor: isDone ? "#34d399" : `${cable.color}66`,
                              backgroundColor: isDone ? "rgba(16,185,129,0.14)" : `${cable.color}16`,
                              color: isDone ? "#34d399" : cable.color,
                            }}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-medium text-slate-100">
                                {cable.label}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {cable.clue}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className="font-mono text-[10px] uppercase tracking-wider"
                            style={{ color: isDone ? "#34d399" : cable.color }}
                          >
                            {isDone ? "PATCHED" : isSelected ? "READY" : cable.connector}
                          </span>
                          <div
                            ref={(el) => {
                              sourceRefs.current[cable.id] = el;
                            }}
                            className="flex h-5 w-5 items-center justify-center rounded-full border-2 bg-slate-950 transition-transform group-hover:scale-110"
                            style={{
                              borderColor: isDone ? "#34d399" : cable.color,
                              boxShadow: isDone || isSelected ? `0 0 12px ${cable.glow}` : "none",
                            }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: isDone ? "#34d399" : cable.color }}
                            />
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Live 3-Channel Bench Logic Analyzer / Oscilloscope */}
                <div className="rounded-xl border border-slate-800/90 bg-[#070b12]/90 p-3 font-mono text-[10px]">
                  <div className="flex items-center justify-between text-slate-500 mb-2">
                    <span>SCOPE // 3-CH BUS MONITOR</span>
                    <span className="text-slate-400">{rpmReadout}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "vbat", label: "CH1 VBAT", active: connected.vbat, color: "#f59e0b" },
                      { id: "rc", label: "CH2 ELRS", active: connected.rc, color: "#38bdf8" },
                      { id: "light", label: "CH3 PWM", active: connected.light, color: "#e2e8f0" },
                    ].map((ch) => (
                      <div key={ch.id} className="rounded border border-slate-800/80 bg-slate-950/70 p-1.5">
                        <div className="flex items-center justify-between text-[9px] text-slate-400 mb-1">
                          <span>{ch.label}</span>
                          <span style={{ color: ch.active ? ch.color : "#475569" }}>
                            {ch.active ? "HI" : "0V"}
                          </span>
                        </div>
                        <svg viewBox="0 0 80 18" className="h-4 w-full overflow-hidden">
                          {!ch.active ? (
                            <line x1="0" y1="14" x2="80" y2="14" stroke="#334155" strokeWidth="1.2" />
                          ) : ch.id === "vbat" ? (
                            <motion.line
                              x1="0"
                              y1="4"
                              x2="80"
                              y2="4"
                              stroke={ch.color}
                              strokeWidth="1.6"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                            />
                          ) : ch.id === "rc" ? (
                            <motion.path
                              d="M0 14 L8 14 L10 4 L14 4 L16 14 L26 14 L28 4 L32 4 L34 14 L48 14 L50 4 L54 4 L56 14 L68 14 L70 4 L74 4 L76 14 L80 14"
                              fill="none"
                              stroke={ch.color}
                              strokeWidth="1.4"
                              animate={{ x: [0, -18] }}
                              transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }}
                            />
                          ) : (
                            <motion.path
                              d="M0 14 L0 4 L12 4 L12 14 L20 14 L20 4 L32 4 L32 14 L40 14 L40 4 L52 4 L52 14 L60 14 L60 4 L72 4 L72 14 L80 14"
                              fill="none"
                              stroke={ch.color}
                              strokeWidth="1.4"
                              animate={{ x: [0, -20] }}
                              transition={{ repeat: Infinity, duration: 0.55, ease: "linear" }}
                            />
                          )}
                        </svg>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Drone Test Rig, Direct Sockets & Slide-to-Arm Throttle */}
              <div className="order-1 lg:order-2 lg:col-span-7 flex flex-col items-center">
                <motion.div
                  animate={shakeRig ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: 0.32 }}
                  className="relative flex w-full max-w-[490px] flex-col items-center rounded-2xl border border-slate-800/90 bg-[#090e17]/95 p-5 sm:p-6 shadow-2xl"
                >
                  {/* Rig Header Bar */}
                  <div className="mb-2 flex w-full items-center justify-between border-b border-slate-800/80 pb-2.5 font-mono text-[10px] text-slate-400">
                    <span>STM32F405 // {connected.vbat ? "16.4V" : "0.0V"}</span>
                    <span>ELRS: {connected.rc ? "-46 dBm" : "NO LINK"}</span>
                    <span className={connected.light ? "text-sky-300" : "text-slate-500"}>
                      OPTICS: {connected.light ? `${Math.max(20, throttle || 25)}%` : "OFF"}
                    </span>
                  </div>

                  {/* Drone Airframe + Animated Concentric Test Pad */}
                  <div className="relative my-2 flex h-[240px] w-full items-center justify-center">
                    <motion.div
                      aria-hidden="true"
                      animate={{
                        scale: armed ? [1, 1.08, 1] : [1, 1.02, 1],
                        opacity: connected.vbat ? 0.45 : 0.15,
                      }}
                      transition={{ repeat: Infinity, duration: armed ? 1.2 : 3.4, ease: "easeInOut" }}
                      className="pointer-events-none absolute h-52 w-52 rounded-full border border-dashed border-sky-400/40"
                    />
                    <motion.div
                      animate={
                        phase === "illuminating"
                          ? { y: -95, scale: 0.72, opacity: 0 }
                          : armed
                          ? { y: -8 - (throttle / 100) * 8, scale: 1.03 }
                          : { y: 0, scale: 1 }
                      }
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      className="relative h-[225px] w-[250px] sm:h-[250px] sm:w-[280px]"
                    >
                      <DroneCraft
                        powered={connected.vbat}
                        rcLinked={connected.rc}
                        lightOn={connected.light}
                        armed={armed}
                        tiltX={draggingId ? 3 : 0}
                        tiltY={connected.light ? -3 - (throttle / 100) * 5 : 0}
                        className="h-full w-full"
                      />
                    </motion.div>
                  </div>

                  {/* Physical Bus Sockets on the Rig (shuffled order — drag or click while holding cable) */}
                  <div className="mt-1 grid w-full grid-cols-3 gap-2.5 pt-3 border-t border-slate-800/80">
                    {RIG_PORTS.map((portId) => {
                      const cable = CABLES.find((c) => c.id === portId);
                      const isDone = connected[portId];
                      const isHovered = hoveredPort === portId;
                      const isMismatchHover = isHovered && activeCableId && activeCableId !== portId;
                      const isMatchHover = isHovered && activeCableId === portId;

                      return (
                        <button
                          key={portId}
                          type="button"
                          onClick={() => {
                            if (selectedCable && phase === "wiring") {
                              attemptPatch(selectedCable, portId);
                            } else if (!isDone && phase === "wiring") {
                              setStatusMsg({
                                type: "info",
                                text: `Drag or select a cable from the left rack to patch ${cable.portLabel}.`,
                              });
                            }
                          }}
                          data-testid={`port-socket-${portId}`}
                          className={`flex flex-col items-center rounded-xl border px-2 py-2.5 font-mono transition-all ${
                            isDone
                              ? "border-emerald-500/45 bg-emerald-950/25"
                              : isMismatchHover
                              ? "border-rose-500 bg-rose-950/40 scale-105"
                              : isMatchHover
                              ? "border-sky-300 bg-slate-800 scale-105"
                              : "border-slate-800 bg-slate-950/75 hover:border-slate-600"
                          }`}
                        >
                          <div
                            ref={(el) => {
                              targetRefs.current[portId] = el;
                            }}
                            className={`mb-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all ${
                              !isDone && activeCableId ? "animate-pulse" : ""
                            }`}
                            style={{
                              borderColor: isDone
                                ? "#34d399"
                                : isMismatchHover
                                ? "#f43f5e"
                                : cable.color,
                              backgroundColor: isDone ? `${cable.color}33` : "#020617",
                              boxShadow:
                                isDone || isMatchHover
                                  ? `0 0 14px ${cable.glow}`
                                  : isMismatchHover
                                  ? "0 0 14px rgba(244,63,94,0.65)"
                                  : "none",
                            }}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: isDone
                                  ? cable.color
                                  : isMismatchHover
                                  ? "#f43f5e"
                                  : "rgba(148,163,184,0.35)",
                              }}
                            />
                          </div>
                          <span className="text-[10px] font-semibold text-slate-200">
                            {cable.portLabel}
                          </span>
                          <span className="text-[9px] text-slate-500">
                            {isDone ? "LOCKED" : cable.portSub}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Stage 2: Interactive Slide-to-Arm Throttle Lever */}
                  <div className="mt-4 w-full">
                    <div
                      className={`relative rounded-xl border p-3 transition-all ${
                        phase === "readyToArm"
                          ? "border-sky-400/60 bg-sky-950/20 shadow-[0_0_24px_rgba(56,189,248,0.16)]"
                          : phase === "arming" || phase === "illuminating"
                          ? "border-emerald-400/60 bg-emerald-950/25"
                          : "border-slate-800/80 bg-slate-950/60 opacity-60"
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between font-mono text-[10px]">
                        <span className="flex items-center gap-1.5 text-slate-300">
                          <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                          {phase === "wiring"
                            ? "ARMING INTERLOCK (PATCH ALL 3 BUSES FIRST)"
                            : phase === "readyToArm"
                            ? "SLIDE THROTTLE TO 100% TO ARM & LAUNCH"
                            : "ARMED // LAUNCHING INTO PORTFOLIO"}
                        </span>
                        <span className="font-semibold text-sky-300">{throttle}%</span>
                      </div>

                      <div className="relative flex h-9 items-center rounded-lg border border-slate-800 bg-[#05080f] px-2">
                        {/* Fill track */}
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 rounded-lg transition-all duration-75"
                          style={{
                            width: `${throttle}%`,
                            background:
                              throttle >= 96
                                ? "linear-gradient(90deg, rgba(16,185,129,0.25), rgba(52,211,153,0.45))"
                                : "linear-gradient(90deg, rgba(56,189,248,0.18), rgba(248,250,252,0.32))",
                          }}
                        />

                        {phase === "readyToArm" && throttle < 15 && (
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1 font-mono text-[10px] tracking-widest text-slate-400 animate-pulse">
                            DRAG TO ARM <ChevronsRight className="h-3.5 w-3.5" />
                          </span>
                        )}

                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={throttle}
                          disabled={phase !== "readyToArm"}
                          onChange={(e) => handleThrottleChange(e.target.value)}
                          onMouseUp={handleThrottleRelease}
                          onTouchEnd={handleThrottleRelease}
                          data-testid="bench-arm-slider"
                          aria-label="Slide throttle to arm drone"
                          className="relative z-10 h-full w-full cursor-pointer accent-sky-400 disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Diagnostic Status Line */}
                  <div className="mt-3 flex min-h-[24px] w-full items-center justify-center gap-1.5 font-mono text-[11px] text-center">
                    {statusMsg.type === "error" && (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    )}
                    <span
                      className={
                        statusMsg.type === "error"
                          ? "text-rose-400"
                          : statusMsg.type === "ok"
                          ? "text-emerald-300"
                          : statusMsg.type === "ready"
                          ? "text-sky-300"
                          : "text-slate-400"
                      }
                    >
                      {statusMsg.text}
                    </span>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>

          {/* Bottom Silkscreen Footer */}
          <footer className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pb-4 pt-2 font-mono text-[10px] text-slate-500 md:px-10">
            <span>BUDDHADEB BANIK // SILICON, SOLDER &amp; GLASS</span>
            <span className="hidden sm:inline">DRAG CABLES TO PORTS · SLIDE THROTTLE TO ARM · [ESC] SKIP</span>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

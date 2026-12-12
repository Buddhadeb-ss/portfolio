import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  Flashlight,
  FlashlightOff,
  Wrench,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
} from "lucide-react";
import DroneCraft from "./DroneCraft";
import StatusLed from "./StatusLed";
import { droneAudio } from "../../lib/droneAudio";

const HOME_WAYPOINTS = [
  {
    id: "hero",
    code: "WP_01",
    label: "Hero Headline",
    note: "Embedded Systems & Silicon",
    selector: '[data-testid="home-hero"]',
    t: 0.0,
    x: 28,
    y: 34,
  },
  {
    id: "telemetry",
    code: "WP_02",
    label: "Portrait & OLED",
    note: "Live SSD1306 I2C Telemetry",
    selector: '[data-testid="home-hero"]',
    t: 0.22,
    x: 74,
    y: 42,
  },
  {
    id: "disciplines",
    code: "WP_03",
    label: "Two Disciplines",
    note: "Hardware Engineering × Photography",
    selector: '[data-testid="home-split-section"]',
    t: 0.48,
    x: 52,
    y: 44,
  },
  {
    id: "work",
    code: "WP_04",
    label: "Silicon Projects",
    note: "TinyCV · Anti-Drone · KiCad PCB",
    selector: '[data-testid="home-featured-work"]',
    t: 0.74,
    x: 48,
    y: 46,
  },
  {
    id: "photo",
    code: "WP_05",
    label: "Light Studies",
    note: "Street & landscape frames",
    selector: '[data-testid="home-photo-strip"]',
    t: 1.0,
    x: 36,
    y: 46,
  },
];

function smoothStep(t) {
  return t * t * (3 - 2 * t);
}

function assignTimings(stops) {
  if (stops.length <= 1) {
    return stops.map((s) => ({ ...s, t: 0 }));
  }
  return stops.map((s, idx) => ({
    ...s,
    t: idx / (stops.length - 1),
  }));
}

function buildRouteStops(pathname) {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);

  if (pathname === "/") {
    return HOME_WAYPOINTS.map((wp) => {
      const el = document.querySelector(wp.selector);
      const yScroll = el
        ? Math.max(0, Math.min(maxScroll, el.getBoundingClientRect().top + window.scrollY - 56))
        : 0;
      return { ...wp, yScroll };
    });
  }

  if (pathname === "/work") {
    const cards = Array.from(document.querySelectorAll('[data-testid^="work-project-card-"]'));
    const stops = [
      {
        id: "work-top",
        code: "ENG_01",
        label: "Engineering Lab",
        note: "Silicon, firmware & KiCad builds",
        x: 32,
        y: 28,
        yScroll: 0,
      },
    ];

    cards.forEach((card, i) => {
      const rect = card.getBoundingClientRect();
      const docTop = rect.top + window.scrollY;
      const centerX = ((rect.left + rect.width / 2) / vw) * 100;
      const clampedX = Math.max(22, Math.min(78, centerX || (i % 2 === 0 ? 30 : 70)));
      const title = card.querySelector("h3")?.textContent?.trim() || `Project ${i + 1}`;
      stops.push({
        id: `work-${i}`,
        code: `ENG_${String(i + 2).padStart(2, "0")}`,
        label: title,
        note: "Hover & click card to inspect specs",
        x: clampedX,
        y: 42,
        yScroll: Math.max(0, Math.min(maxScroll, docTop - vh * 0.28)),
      });
    });

    return assignTimings(stops);
  }

  if (pathname === "/photography") {
    const photoButtons = Array.from(document.querySelectorAll('[data-testid^="photography-photo-"]'));
    const measured = photoButtons
      .map((btn) => {
        const rect = btn.getBoundingClientRect();
        const docTop = rect.top + window.scrollY;
        const centerX = ((rect.left + rect.width / 2) / vw) * 100;
        const idx = btn.getAttribute("data-testid")?.replace("photography-photo-", "") || "";
        const captionEl = document.querySelector(`[data-testid="photography-caption-${idx}"] span`);
        const title = captionEl?.textContent?.trim() || `Frame #${idx}`;
        const captionDesc =
          document.querySelector(`[data-testid="photography-caption-${idx}"] span:nth-child(2)`)?.textContent?.trim() ||
          `Frame #${String(idx).padStart(2, "0")} — Click to open lightbox`;
        return { btn, docTop, centerX, idx, title, captionDesc };
      })
      .sort((a, b) => {
        const bandA = Math.round(a.docTop / 220);
        const bandB = Math.round(b.docTop / 220);
        if (bandA !== bandB) return bandA - bandB;
        return a.centerX - b.centerX;
      });

    const stops = [
      {
        id: "photo-top",
        code: "CAM_01",
        label: "Photography",
        note: `${measured.length} frames — full gallery walkthrough`,
        x: 32,
        y: 28,
        yScroll: 0,
      },
      ...measured.map((item, i) => ({
        id: `photo-${item.idx || i}`,
        code: `CAM_${String(i + 2).padStart(2, "0")}`,
        label: item.title,
        note: `Frame #${String(item.idx).padStart(2, "0")} — ${item.captionDesc}`,
        x: Math.max(18, Math.min(82, item.centerX || 50)),
        y: 44,
        yScroll: Math.max(0, Math.min(maxScroll, item.docTop - vh * 0.32)),
      })),
    ];

    return assignTimings(stops);
  }

  if (pathname === "/about") {
    const bioEl = document.querySelector('[data-testid="about-page"] h1');
    const capEl = document.querySelector('[data-testid="about-capabilities-engineering"]');
    const linksEl = document.querySelector('[data-testid="about-link-github"]');
    const yOf = (el, fallbackRatio) =>
      el
        ? Math.max(0, Math.min(maxScroll, el.getBoundingClientRect().top + window.scrollY - vh * 0.3))
        : maxScroll * fallbackRatio;

    return assignTimings([
      {
        id: "about-portrait",
        code: "BIO_01",
        label: "Station & Portrait",
        note: "Buddhadeb Banik — Bengaluru",
        x: 28,
        y: 38,
        yScroll: 0,
      },
      {
        id: "about-bio",
        code: "BIO_02",
        label: "Dossier & Bio",
        note: "Silicon in the day, light after dark",
        x: 66,
        y: 36,
        yScroll: yOf(bioEl, 0.2),
      },
      {
        id: "about-cap",
        code: "BIO_03",
        label: "Lab Capabilities",
        note: "Firmware, KiCad, HIL & POSIX C",
        x: 62,
        y: 44,
        yScroll: yOf(capEl, 0.55),
      },
      {
        id: "about-links",
        code: "BIO_04",
        label: "Links & Resume",
        note: "GitHub, LinkedIn, YouTube & CV",
        x: 58,
        y: 48,
        yScroll: yOf(linksEl, 0.85),
      },
    ]);
  }

  // Fallback for project detail routes (/work/:slug)
  const slugTitle =
    document.querySelector("main h1")?.textContent?.trim() || "Project Overview";
  return assignTimings([
    {
      id: "detail-top",
      code: "NODE_01",
      label: slugTitle,
      note: "Architecture & specifications",
      x: 36,
      y: 32,
      yScroll: 0,
    },
    {
      id: "detail-mid",
      code: "NODE_02",
      label: slugTitle,
      note: "Implementation & benchmarks",
      x: 64,
      y: 44,
      yScroll: maxScroll * 0.48,
    },
    {
      id: "detail-end",
      code: "NODE_03",
      label: slugTitle,
      note: "Source & documentation",
      x: 44,
      y: 46,
      yScroll: maxScroll * 0.9,
    },
  ]);
}

function sampleStops(stops, u) {
  if (!stops || stops.length === 0) {
    return { x: 32, y: 34, yScroll: window.scrollY, wpIdx: 0 };
  }
  if (stops.length === 1) {
    return { x: stops[0].x, y: stops[0].y, yScroll: stops[0].yScroll, wpIdx: 0 };
  }
  const clamped = Math.max(0, Math.min(1, u));
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const local = (clamped - a.t) / Math.max(0.0001, b.t - a.t);
      const s = smoothStep(local);
      return {
        x: a.x + (b.x - a.x) * s,
        y: a.y + (b.y - a.y) * s,
        yScroll: a.yScroll + (b.yScroll - a.yScroll) * s,
        wpIdx: local < 0.5 ? i : i + 1,
      };
    }
  }
  const last = stops[stops.length - 1];
  return { x: last.x, y: last.y, yScroll: last.yScroll, wpIdx: stops.length - 1 };
}

export default function DroneFlightDeck({
  active,
  tourAutoStart,
  onTourAutoStarted,
  justIlluminated,
  lightOn = true,
  onToggleLight,
  muted,
  onToggleMute,
  onOpenBench,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [expanded, setExpanded] = useState(false);
  const [droneVisible, setDroneVisible] = useState(true);
  const [tourRunning, setTourRunning] = useState(false);
  const [stops, setStops] = useState(() => HOME_WAYPOINTS);
  const [waypointIdx, setWaypointIdx] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  // High-frequency animation refs (60/120fps with zero React re-renders per frame)
  const droneWrapRef = useRef(null);
  const droneBankRef = useRef(null);
  const darknessRef = useRef(null);
  const rimHaloRef = useRef(null);

  const currentPosRef = useRef({ x: 28, y: 34 });
  const targetPosRef = useRef({ x: 28, y: 34 });
  const stopsRef = useRef(HOME_WAYPOINTS);
  const tourProgressRef = useRef(0);
  const lastPingWpRef = useRef(-1);
  const tourStartedAtRef = useRef(0);
  const prevPathnameRef = useRef(pathname);
  const onTourAutoStartedRef = useRef(onTourAutoStarted);

  useEffect(() => {
    onTourAutoStartedRef.current = onTourAutoStarted;
  }, [onTourAutoStarted]);

  const refreshRouteStops = useCallback(() => {
    const nextStops = buildRouteStops(pathname);
    stopsRef.current = nextStops;
    setStops(nextStops);
    return nextStops;
  }, [pathname]);

  const jumpToWaypoint = useCallback((idx) => {
    const list = stopsRef.current;
    const wp = list[idx];
    if (!wp) return;

    droneAudio.playWaypointPing();
    targetPosRef.current = { x: wp.x, y: wp.y };
    tourProgressRef.current = wp.t ?? 0;
    setWaypointIdx(idx);

    if (window.__lenis) {
      window.__lenis.scrollTo(wp.yScroll ?? 0, { duration: 1.05 });
    } else {
      window.scrollTo({ top: wp.yScroll ?? 0, behavior: "smooth" });
    }
  }, []);

  // Auto-start walkthrough on initial bench launch / session load
  useEffect(() => {
    if (!active || !tourAutoStart) return;

    setDroneVisible(true);
    const startDelay = setTimeout(() => {
      refreshRouteStops();
      tourStartedAtRef.current = Date.now();
      tourProgressRef.current = 0;
      lastPingWpRef.current = 0;
      setWaypointIdx(0);
      setTourRunning(true);
      droneAudio.playWaypointPing();
      onTourAutoStartedRef.current?.();
    }, 400);

    return () => clearTimeout(startDelay);
  }, [active, tourAutoStart, refreshRouteStops]);

  // Auto-start smooth walkthrough when user switches between Home / Work / Photography / About tabs
  useEffect(() => {
    if (!active) {
      prevPathnameRef.current = pathname;
      return;
    }

    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    setTourRunning(false);

    const shouldAutoWalk =
      pathname === "/" ||
      pathname === "/work" ||
      pathname === "/photography" ||
      pathname === "/about";

    const settleTimer = setTimeout(() => {
      const built = refreshRouteStops();
      setWaypointIdx(0);
      if (built[0]) {
        targetPosRef.current = { x: built[0].x, y: built[0].y };
      }

      if (shouldAutoWalk && droneVisible && lightOn) {
        tourStartedAtRef.current = Date.now();
        tourProgressRef.current = 0;
        lastPingWpRef.current = 0;
        setTourRunning(true);
        droneAudio.playWaypointPing();
      }
    }, 480);

    return () => clearTimeout(settleTimer);
  }, [active, pathname, droneVisible, lightOn, refreshRouteStops]);

  // Keep stops refreshed on resize and as lazy masonry images finish loading
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(refreshRouteStops, 300);
    let mediaThrottle = null;
    const handleMediaLoad = (e) => {
      if (e?.target?.tagName !== "IMG") return;
      if (mediaThrottle) return;
      mediaThrottle = setTimeout(() => {
        mediaThrottle = null;
        refreshRouteStops();
      }, 300);
    };
    window.addEventListener("resize", refreshRouteStops);
    window.addEventListener("load", handleMediaLoad, true);
    return () => {
      clearTimeout(t);
      if (mediaThrottle) clearTimeout(mediaThrottle);
      window.removeEventListener("resize", refreshRouteStops);
      window.removeEventListener("load", handleMediaLoad, true);
    };
  }, [active, pathname, refreshRouteStops]);

  // Fast 60fps mouse tracking when NOT in Auto Tour
  useEffect(() => {
    if (!active || !droneVisible || tourRunning) return;

    const handlePointerMove = (e) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      targetPosRef.current = {
        x: Math.max(5, Math.min(95, (e.clientX / vw) * 100)),
        y: Math.max(8, Math.min(88, (e.clientY / vh) * 100)),
      };
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, [active, droneVisible, tourRunning]);

  // 60/120fps Flight + Spotlight Rendering Loop
  useEffect(() => {
    if (!active) return;

    let rafId;
    let lastTime = performance.now();

    if (tourRunning) {
      refreshRouteStops();
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = currentPosRef.current;
      const list = stopsRef.current;

      if (tourRunning && list.length > 0) {
        const perStopMs = pathname === "/photography" ? 2100 : 3000;
        const durationMs = Math.max(12000, list.length * perStopMs);
        const nextU = Math.min(1, tourProgressRef.current + (dt * 1000) / durationMs);
        tourProgressRef.current = nextU;

        const pt = sampleStops(list, nextU);
        targetPosRef.current = { x: pt.x, y: pt.y };

        if (window.__lenis) {
          window.__lenis.scrollTo(pt.yScroll, { immediate: true });
        } else {
          window.scrollTo(0, pt.yScroll);
        }

        if (pt.wpIdx !== lastPingWpRef.current) {
          lastPingWpRef.current = pt.wpIdx;
          setWaypointIdx(pt.wpIdx);
          if (pt.wpIdx > 0) droneAudio.playWaypointPing();
        }

        if (nextU >= 1) {
          setTourRunning(false);
        }
      }

      const followRate = tourRunning ? 1 - Math.exp(-10 * dt) : 1 - Math.exp(-24 * dt);
      const nextX = cur.x + (targetPosRef.current.x - cur.x) * followRate;
      const nextY = cur.y + (targetPosRef.current.y - cur.y) * followRate;

      const vx = (nextX - cur.x) / Math.max(0.008, dt);
      const vy = (nextY - cur.y) / Math.max(0.008, dt);

      cur.x = nextX;
      cur.y = nextY;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pxX = (nextX / 100) * vw;
      const pxY = (nextY / 100) * vh;

      if (droneWrapRef.current) {
        droneWrapRef.current.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      if (droneBankRef.current) {
        const bankX = Math.max(-18, Math.min(18, vx * 0.16));
        const bankY = Math.max(-14, Math.min(14, -vy * 0.14));
        droneBankRef.current.style.transform = `perspective(500px) rotateY(${bankX.toFixed(1)}deg) rotateX(${bankY.toFixed(1)}deg)`;
      }

      const spotX = nextX.toFixed(2);
      const spotY = Math.min(90, nextY + 5).toFixed(2);
      const illuminated = droneVisible && lightOn;

      if (darknessRef.current) {
        darknessRef.current.style.background = illuminated
          ? `radial-gradient(circle 780px at ${spotX}% ${spotY}%, rgba(2, 3, 5, 0) 0%, rgba(2, 3, 5, 0) 52%, rgba(2, 3, 5, 0.48) 78%, rgba(2, 3, 5, 0.94) 100%)`
          : "rgba(2, 3, 5, 0.985)";
      }

      if (rimHaloRef.current && illuminated) {
        rimHaloRef.current.style.background = `radial-gradient(circle 740px at ${spotX}% ${spotY}%, rgba(255, 255, 255, 0.04) 0%, rgba(186, 230, 253, 0.05) 48%, rgba(56, 189, 248, 0.025) 66%, transparent 80%)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, droneVisible, lightOn, tourRunning, refreshRouteStops]);

  // Track scroll progress and yield Auto Tour if user manually scrolls or clicks a modal/card
  useEffect(() => {
    if (!active) return;

    const handleScroll = () => {
      const y = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.min(1, Math.max(0, y / maxScroll));
      setScrollProgress(progress);

      if (!tourRunning && stopsRef.current.length > 0) {
        let closest = 0;
        let minDist = Infinity;
        stopsRef.current.forEach((wp, idx) => {
          const dist = Math.abs((wp.yScroll ?? 0) - y);
          if (dist < minDist) {
            minDist = dist;
            closest = idx;
          }
        });
        setWaypointIdx(closest);
      }
    };

    const handleManualInterrupt = (e) => {
      if (Date.now() - tourStartedAtRef.current < 850) return;
      // Ignore clicks inside the HUD or top navigation bar
      if (
        e?.target?.closest?.('[data-testid="drone-flight-hud"]') ||
        e?.target?.closest?.('[data-testid="site-navigation"]')
      ) {
        return;
      }
      if (tourRunning) {
        setTourRunning(false);
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleManualInterrupt, { passive: true });
    window.addEventListener("touchstart", handleManualInterrupt, { passive: true });
    window.addEventListener("pointerdown", handleManualInterrupt, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleManualInterrupt);
      window.removeEventListener("touchstart", handleManualInterrupt);
      window.removeEventListener("pointerdown", handleManualInterrupt);
    };
  }, [active, tourRunning]);

  const handleToggleLight = () => {
    onToggleLight?.();
  };

  const handleToggleTour = () => {
    setDroneVisible(true);
    if (!lightOn) onToggleLight?.();
    if (tourRunning) {
      setTourRunning(false);
      return;
    }

    tourStartedAtRef.current = Date.now();
    refreshRouteStops();
    if (tourProgressRef.current >= 0.96) {
      tourProgressRef.current = 0;
      lastPingWpRef.current = 0;
      setWaypointIdx(0);
    }
    setTourRunning(true);
  };

  const handleSelectWaypoint = (idx) => {
    setDroneVisible(true);
    if (!lightOn) onToggleLight?.();
    setTourRunning(false);
    refreshRouteStops();
    jumpToWaypoint(idx);
  };

  if (!active) return null;

  const activeWp = stops[waypointIdx] || stops[0] || HOME_WAYPOINTS[0];
  const illuminated = droneVisible && lightOn;
  const routeBadge =
    pathname === "/"
      ? "HOME"
      : pathname === "/work"
      ? "ENGINEERING"
      : pathname === "/photography"
      ? "PHOTOGRAPHY"
      : pathname === "/about"
      ? "ABOUT"
      : "DETAIL";

  return (
    <>
      {/* Clean Studio-White Illumination Sweep right after bench takeoff */}
      <AnimatePresence>
        {justIlluminated && (
          <motion.div
            key="drone-light-wash"
            initial={{ opacity: 0.75 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-50"
            style={{
              background:
                "radial-gradient(circle at 30% 34%, rgba(248,250,252,0.35) 0%, rgba(186,230,253,0.14) 35%, rgba(2,3,5,0.85) 85%)",
            }}
          />
        )}
      </AnimatePresence>

      {/* Pitch-Black Darkness Veil with Crystal-Clear 100%-Transparent Spotlight Cutout */}
      <div
        ref={darknessRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30"
        style={{
          background: illuminated
            ? "radial-gradient(circle 780px at 28% 39%, rgba(2, 3, 5, 0) 0%, rgba(2, 3, 5, 0) 52%, rgba(2, 3, 5, 0.48) 78%, rgba(2, 3, 5, 0.94) 100%)"
            : "rgba(2, 3, 5, 0.985)",
        }}
      />

      {/* Crisp Studio-White Outer Rim Halo */}
      {illuminated && (
        <div
          ref={rimHaloRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30"
        />
      )}

      {/* 60fps Flying Drone + Dynamic Callout Tag */}
      {droneVisible && (
        <div
          ref={droneWrapRef}
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 will-change-transform"
          style={{
            zIndex: 35,
            transform: "translate3d(28vw, 34vh, 0) translate(-50%, -50%)",
          }}
        >
          <div className="relative flex flex-col items-center">
            <div ref={droneBankRef} className="h-16 w-16 sm:h-20 sm:w-20 will-change-transform">
              <DroneCraft
                powered={true}
                rcLinked={true}
                lightOn={lightOn}
                armed={true}
                tiltX={0}
                tiltY={0}
                beamAngle={180}
                showBeam={lightOn}
                className="h-full w-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.65)]"
              />
            </div>

            {lightOn && (
              <div className="mt-1.5 whitespace-nowrap rounded-full border border-sky-200/30 bg-[#070a10]/90 backdrop-blur-md px-3 py-1 shadow-lg font-mono text-[11px] text-slate-100">
                <span className="text-sky-300 mr-1.5">●</span>
                <span className="text-sky-200/80 mr-1.5">
                  {waypointIdx + 1}/{stops.length}
                </span>
                <span className="font-semibold">{activeWp.label}</span>
                {activeWp.note && (
                  <span className="hidden sm:inline text-slate-300"> — {activeWp.note}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Ground Control Micro-HUD (Bottom-Left) */}
      <motion.aside
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        data-testid="drone-flight-hud"
        className="fixed bottom-4 left-4 z-40 max-w-[calc(100vw-2rem)] rounded-xl border border-border/80 bg-card/95 backdrop-blur-xl shadow-2xl font-mono"
      >
        {expanded && (
          <div className="border-b border-border/50 p-2.5 space-y-2 w-[280px]">
            <div className="flex items-center justify-between text-[9px] text-muted-foreground uppercase tracking-wider">
              <span className="truncate pr-2">
                {routeBadge} · {activeWp.label}
              </span>
              <span>{Math.round(scrollProgress * 100)}%</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {stops.map((wp, idx) => {
                const isActive = idx === waypointIdx;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => handleSelectWaypoint(idx)}
                    title={wp.label}
                    className={`flex-1 min-w-[32px] rounded border py-1 text-[9px] tracking-wider transition ${
                      isActive
                        ? "border-sky-400/70 bg-sky-500/15 text-foreground font-semibold"
                        : "border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-1 pt-0.5 border-t border-border/40 text-[9px]">
              {[
                { to: "/", name: "Home" },
                { to: "/work", name: "Engineering" },
                { to: "/photography", name: "Photos" },
                { to: "/about", name: "About" },
              ].map((tab) => (
                <button
                  key={tab.to}
                  type="button"
                  onClick={() => navigate(tab.to)}
                  className={`flex-1 rounded py-1 transition ${
                    pathname === tab.to
                      ? "bg-foreground/15 text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 pr-1">
            <StatusLed
              color={tourRunning ? "blue" : illuminated ? "green" : "red"}
              label=""
              state={tourRunning ? "blink" : "on"}
              size="xs"
            />
            <span className="text-[10px] font-semibold tracking-wider text-foreground">
              {activeWp.code}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleTour}
            data-testid="drone-tour-toggle"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition ${
              tourRunning
                ? "bg-sky-500 text-slate-950 hover:bg-sky-400"
                : "bg-foreground text-background hover:opacity-90"
            }`}
          >
            {tourRunning ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
            <span>{tourRunning ? "Pause" : "Tour"}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleLight}
            data-testid="drone-light-toggle"
            title={lightOn ? "Turn off drone spotlight (blackout)" : "Turn on drone spotlight to see site"}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] transition ${
              lightOn
                ? "border-sky-300/60 bg-sky-400/15 text-sky-200"
                : "border-rose-500/60 bg-rose-500/15 text-rose-300 animate-pulse"
            }`}
          >
            {lightOn ? <Flashlight className="h-2.5 w-2.5" /> : <FlashlightOff className="h-2.5 w-2.5" />}
            <span>{lightOn ? "Light ON" : "Light OFF"}</span>
          </button>

          <button
            type="button"
            onClick={() => setDroneVisible((v) => !v)}
            title={droneVisible ? "Hide drone (blackout)" : "Show flying drone"}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition"
          >
            {droneVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={onOpenBench}
            data-testid="drone-open-bench"
            title="Re-open Pre-Flight Wiring Bench"
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition"
          >
            <Wrench className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute drone audio" : "Mute drone audio"}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition"
          >
            {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? "Collapse waypoints" : "Expand waypoints"}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition"
          >
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
        </div>
      </motion.aside>
    </>
  );
}

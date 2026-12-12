import { Component, useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import Nav from "./components/Nav";
import SmoothScroll, { scrollToTop } from "./components/SmoothScroll";
import DroneBootBench from "./components/hardware/DroneBootBench";
import DroneFlightDeck from "./components/hardware/DroneFlightDeck";
import { droneAudio } from "./lib/droneAudio";
import Home from "./pages/Home";
import Work from "./pages/Work";
import ProjectDetail from "./pages/ProjectDetail";
import Photography from "./pages/Photography";
import About from "./pages/About";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center px-6">
          <p className="max-w-md text-center text-sm text-muted-foreground">
            Something went wrong.{" "}
            <button className="underline" onClick={() => this.setState({ error: null })}>
              Try again
            </button>
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function ScrollManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    scrollToTop();
  }, [pathname]);
  return null;
}

const BENCH_SESSION_KEY = "bb_drone_bench_done";

function PortfolioShell() {
  const [benchOpen, setBenchOpen] = useState(() => {
    try {
      return sessionStorage.getItem(BENCH_SESSION_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [droneActive, setDroneActive] = useState(() => {
    try {
      return sessionStorage.getItem(BENCH_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  // Auto-start the guided tour both on bench completion AND when returning in the same session
  const [tourAutoStart, setTourAutoStart] = useState(() => {
    try {
      return sessionStorage.getItem(BENCH_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [justIlluminated, setJustIlluminated] = useState(false);
  const [muted, setMuted] = useState(false);
  const [lightOn, setLightOn] = useState(true);

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      droneAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleLight = useCallback(() => {
    setLightOn((prev) => {
      const next = !prev;
      droneAudio.playLightSwitch(next);
      return next;
    });
  }, []);

  const handleToggleDrone = useCallback(() => {
    setDroneActive((prev) => {
      const next = !prev;
      if (next) {
        setLightOn(true);
      }
      return next;
    });
  }, []);

  const handleBenchComplete = useCallback(({ startTour = true } = {}) => {
    try {
      sessionStorage.setItem(BENCH_SESSION_KEY, "1");
    } catch {}
    setBenchOpen(false);
    setDroneActive(true);
    setLightOn(true);
    setTourAutoStart(Boolean(startTour));
    setJustIlluminated(true);
    setTimeout(() => setJustIlluminated(false), 950);
  }, []);

  const handleBenchSkip = useCallback(() => {
    try {
      sessionStorage.setItem(BENCH_SESSION_KEY, "1");
    } catch {}
    setBenchOpen(false);
    setDroneActive(true);
    setLightOn(true);
    setTourAutoStart(true);
  }, []);

  const handleOpenBench = useCallback(() => {
    setTourAutoStart(false);
    setBenchOpen(true);
  }, []);

  const handleTourAutoStarted = useCallback(() => {
    setTourAutoStart(false);
  }, []);

  return (
    <>
      <SmoothScroll />
      <ScrollManager />
      <div className="grain" aria-hidden="true" />
      <Nav
        onOpenBench={handleOpenBench}
        droneActive={droneActive}
        onToggleDrone={handleToggleDrone}
        lightOn={lightOn}
        onToggleLight={handleToggleLight}
      />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/work" element={<Work />} />
        <Route path="/work/:slug" element={<ProjectDetail />} />
        <Route path="/photography" element={<Photography />} />
        <Route path="/about" element={<About />} />
      </Routes>

      <DroneBootBench
        open={benchOpen}
        muted={muted}
        onToggleMute={handleToggleMute}
        onComplete={handleBenchComplete}
        onSkip={handleBenchSkip}
      />

      <DroneFlightDeck
        active={droneActive && !benchOpen}
        tourAutoStart={tourAutoStart}
        onTourAutoStarted={handleTourAutoStarted}
        justIlluminated={justIlluminated}
        lightOn={lightOn}
        onToggleLight={handleToggleLight}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenBench={handleOpenBench}
      />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
      <BrowserRouter>
        <ErrorBoundary>
          <PortfolioShell />
        </ErrorBoundary>
      </BrowserRouter>
    </ThemeProvider>
  );
}

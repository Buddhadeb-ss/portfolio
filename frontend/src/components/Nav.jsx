import { useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Cpu, Flashlight, FlashlightOff, Power } from "lucide-react";
import Logo from "./Logo";
import StatusLed from "./hardware/StatusLed";

const links = [
  { to: "/work", label: "Work" },
  { to: "/photography", label: "Photography" },
  { to: "/about", label: "About" },
];

export default function Nav({
  onOpenBench,
  droneActive,
  onToggleDrone,
  lightOn,
  onToggleLight,
}) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);
  return (
    <motion.header
      initial={{ y: -32, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-40 border-b border-border/40 bg-background/80 backdrop-blur-xl"
      data-testid="site-navigation"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 md:px-10">
        <Link
          to="/"
          data-testid="nav-logo-link"
          className="group flex items-center gap-3 text-foreground"
          onClick={(e) => {
            if (pathname === "/") {
              e.preventDefault();
              window.__lenis?.scrollTo(0) ?? window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
        >
          <Logo className="h-[22px] w-[22px] transition-transform duration-500 group-hover:rotate-[8deg]" />
          <div className="flex items-center gap-2">
            <span className="font-display text-[15px] font-medium tracking-tight">Buddhadeb Banik</span>
            <div className="hidden items-center gap-1.5 md:flex pl-1">
              <span className="h-1 w-1 rounded-full bg-border" />
              <StatusLed color="green" label="ONLINE" size="xs" />
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-5 md:gap-8">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              data-testid={`nav-link-${l.label.toLowerCase()}`}
              className={({ isActive }) =>
                `relative text-[13px] md:text-sm tracking-wide transition-colors duration-300 hover:text-foreground ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {l.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute -bottom-1.5 left-0 right-0 h-px bg-foreground"
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
          <div className="flex items-center gap-1.5">
            {droneActive && onToggleLight && (
              <button
                type="button"
                onClick={onToggleLight}
                data-testid="nav-drone-light-toggle"
                title={lightOn ? "Turn off drone spotlight" : "Turn on drone spotlight"}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[11px] transition-colors duration-300 ${
                  lightOn
                    ? "border-sky-300/60 bg-sky-400/15 text-sky-200 hover:bg-sky-400/25"
                    : "border-rose-500/60 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                }`}
              >
                {lightOn ? <Flashlight className="h-3.5 w-3.5" /> : <FlashlightOff className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{lightOn ? "Light ON" : "Light OFF"}</span>
              </button>
            )}

            {onToggleDrone && (
              <button
                type="button"
                onClick={onToggleDrone}
                data-testid="nav-drone-power-toggle"
                title={droneActive ? "Turn off drone & spotlight mode" : "Turn on drone & spotlight mode"}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[11px] transition-colors duration-300 ${
                  droneActive
                    ? "border-sky-400/50 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25"
                    : "border-border/70 text-muted-foreground hover:text-foreground hover:border-foreground/40"
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{droneActive ? "Drone OFF" : "Drone ON"}</span>
              </button>
            )}

            {onOpenBench && (
              <button
                type="button"
                onClick={onOpenBench}
                data-testid="nav-drone-bench-button"
                title="Open Drone Pre-Flight Wiring Bench"
                className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-border/70 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors duration-300"
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>Bench</span>
              </button>
            )}
          </div>
        </nav>
      </div>
    </motion.header>
  );
}

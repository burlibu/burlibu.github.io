import React, { Suspense, lazy, useEffect, useState } from "react";
// HashRouter: GitHub Pages has no SPA fallback, so BrowserRouter deep links break
import { HashRouter as Router, Routes, Route, Link } from "react-router-dom";
import Resources from "./Resources";
import { ResourcesFace, GraphFace, ContactFace, GithubFace, QuantumFace } from "./TileFaces";
// three.js is ~1 MB: load it only when /graph3d is opened
const Graph3D = lazy(() => import("./Graph3D"));
const NotePage = lazy(() => import("./NotePage"));
const Fcq = lazy(() => import("./Fcq"));

const design = (name) => `${process.env.PUBLIC_URL}/designs/${name}/index.html`;

// Still of a tile, written by scripts/covers.js
function Cover({ name }) {
  return <img className="bento-cover" src={`${process.env.PUBLIC_URL}/tiles/${name}.webp`} alt="" loading="lazy" />;
}

// A standalone design in its tile: the still, and over it the real page while the tile is live.
// Every live page shares this one's main thread, so only the tile in use gets one.
function Preview({ name, live }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!live) return;
    // wait for the tile's grow to end; this also skips tiles the pointer only crosses
    const timer = setTimeout(() => setOpen(true), 450);
    return () => {
      clearTimeout(timer);
      setOpen(false);
    };
  }, [live]);
  return (
    <>
      <Cover name={name} />
      {open && (
        <iframe
          className="bento-preview"
          src={`${design(name)}?preview&tema=chiaro`}
          title={name}
          scrolling="no"
          tabIndex={-1}
          aria-hidden="true"
          onLoad={(e) => e.currentTarget.classList.add("is-ready")}
        />
      )}
    </>
  );
}

const RogueLikeFace = () => <Cover name="roguelike" />;

// [route, label, face, columns]: without a face the tile previews the design named like the route,
// and an http route is a plain link. `columns` lists the bento columns the tile covers.
const games = [
  ["https://burlibu.github.io/RogueLike/", "RogueLike", RogueLikeFace, "0 1"],
  ["/dash", "Prisma Dash", null, "2"],
  ["/blasone", "Blasone", null, "0"],
  ["/stelle", "Stelle Erranti", null, "1"],
  ["/vault", "Vault", null, "2"],
  ["/ardesia", "Ardesia", null, "0"],
  ["/dispatch", "Fire Dispatch HQ", null, "1 2"],
];

const designs = [
  ["/wind", "Mediterranean Drift"],
  ["/contact", "Contatti", ContactFace],
  ["/sphere", "Sphere Marquee"],
  ["/resources", "Resources", ResourcesFace],
  ["/graph3d", "3D Graph", GraphFace],
  ["/baroque", "Barocco"],
  ["https://github.com/burlibu/burlibu.github.io", "GitHub", GithubFace],
  ["/valhalla", "Valhalla"],
  ["/futuro", "Futuro"],
  ["/stagger", "Stagger"],
  ["/osservatorio", "Osservatorio"],
  ["/caramelle", "Caramelle"],
  ["/deco", "Art Deco"],
  ["/kinetic", "Kinetic"],
  ["/buconero", "Orizzonte degli eventi"],
  ["/manga", "Manga"],
  ["/circuito", "Circuito"],
  ["/acquerello", "Acquerello"],
  ["/fcq", "Quantistica", QuantumFace],
  ["/biplano", "Biplano"],
  ["/fourier", "Fourier"],
  ["/castagne", "Castagne Bacci"],
  ["/benchmark", "Benchmark AI"],
  ["/africa", "Africa"],
  ["/orbit", "Orbit"],
  ["/halden", "Halden Stories"],
  ["/bb84", "BB84"],
  ["/peculiar", "Peculiar Atelier"],
  ["/vetrata", "Vetrata"],
  ["/protocol-lab", "Protocol Lab"],
  ["/bottoni", "Universo dei bottoni"],
  ["/fesi", "FESI Lab"],
  ["/capolinea", "Capolinea"],
];

function Tile({ to, label, Face, motion, ...props }) {
  const [active, setActive] = useState(false);
  const live = motion && active;
  const shared = {
    ...props,
    className: live ? "bento-item is-live" : "bento-item",
    // a finger has no hover: a tap opens the tile
    onPointerEnter: (e) => setActive(e.pointerType !== "touch"),
    onPointerLeave: () => setActive(false),
    onFocus: (e) => setActive(e.currentTarget.matches(":focus-visible")),
    onBlur: () => setActive(false),
  };
  const inner = (
    <>
      {Face ? <Face live={live} /> : <Preview name={to.slice(1)} live={live} />}
      <span className="bento-label">{label}</span>
    </>
  );
  if (to.startsWith("http"))
    return (
      <a {...shared} href={to} target="_blank" rel="noopener noreferrer">
        {inner}
      </a>
    );
  return (
    <Link {...shared} to={to}>
      {inner}
    </Link>
  );
}

// The "Animazioni" switch of the home: the saved choice, or the system's reduced-motion setting
const MOTION_KEY = "burlibu.animazioni";
function useMotion() {
  const [motion, setMotion] = useState(() => {
    try {
      const saved = localStorage.getItem(MOTION_KEY);
      if (saved === "si" || saved === "no") return saved === "si";
    } catch {} // storage blocked
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const toggle = () => {
    setMotion(!motion);
    try {
      localStorage.setItem(MOTION_KEY, motion ? "no" : "si");
    } catch {} // storage blocked: the choice lasts until reload
  };
  return [motion, toggle];
}

function Home() {
  const [motion, toggleMotion] = useMotion();
  return (
    <main className="bento-page">
      <header className="bento-head">
        <h1>Burlibu</h1>
        <p>Una collezione di esperimenti di design. Scegli una tessera.</p>
        <button type="button" role="switch" aria-checked={motion} className="motion-switch" onClick={toggleMotion}>
          Animazioni
          <i aria-hidden="true" />
        </button>
      </header>
      <h2 className="bento-title">Games</h2>
      <div className="bento">
        {games.map(([to, label, Face, columns], i) => (
          <Tile key={to} data-col={columns} data-row={Math.floor((i + 1) / 3)} to={to} label={label} Face={Face} motion={motion} />
        ))}
      </div>
      <h2 className="bento-title">Design</h2>
      <div className="bento-more">
        {designs.map(([to, label, Face]) => (
          <Tile key={to} to={to} label={label} Face={Face} motion={motion} />
        ))}
      </div>
    </main>
  );
}

function Back() {
  return (
    <Link to="/" className="back-link">
      ← Bento
    </Link>
  );
}

// Full-screen standalone design from public/designs
function DesignFrame({ name, title }) {
  return (
    <>
      <Back />
      <iframe className="design-frame" src={design(name)} title={title} allow="fullscreen" />
    </>
  );
}

function Panel({ title, children }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-8">
      <Back />
      <div className="max-w-2xl mx-auto mt-16 bg-neutral-900 border border-neutral-800 p-8 rounded-xl">
        <h1 className="text-3xl font-bold mb-4">{title}</h1>
        {children}
      </div>
    </main>
  );
}

function Contact() {
  return (
    <Panel title="Contatti">
      <p>
        Puoi contattarmi via email:{" "}
        <a className="text-sky-400 underline" href="mailto:burlibu@email.com">
          burlibu@email.com
        </a>
      </p>
    </Panel>
  );
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/wind" element={<DesignFrame name="wind" title="Mediterranean Drift" />} />
        <Route path="/sphere" element={<DesignFrame name="sphere" title="Sphere Marquee" />} />
        <Route path="/baroque" element={<DesignFrame name="baroque" title="Barocco" />} />
        <Route path="/valhalla" element={<DesignFrame name="valhalla" title="Valhalla" />} />
        <Route path="/futuro" element={<DesignFrame name="futuro" title="Futuro" />} />
        <Route path="/stagger" element={<DesignFrame name="stagger" title="Stagger" />} />
        <Route path="/osservatorio" element={<DesignFrame name="osservatorio" title="Osservatorio" />} />
        <Route path="/caramelle" element={<DesignFrame name="caramelle" title="Caramelle" />} />
        <Route path="/deco" element={<DesignFrame name="deco" title="Art Deco" />} />
        <Route path="/kinetic" element={<DesignFrame name="kinetic" title="Kinetic Interface" />} />
        <Route path="/buconero" element={<DesignFrame name="buconero" title="Orizzonte degli eventi" />} />
        <Route path="/manga" element={<DesignFrame name="manga" title="Manga" />} />
        <Route path="/circuito" element={<DesignFrame name="circuito" title="Circuito" />} />
        <Route path="/dash" element={<DesignFrame name="dash" title="Prisma Dash" />} />
        <Route path="/acquerello" element={<DesignFrame name="acquerello" title="Acquerello" />} />
        <Route path="/vault" element={<DesignFrame name="vault" title="Vault" />} />
        <Route path="/stelle" element={<DesignFrame name="stelle" title="Stelle Erranti" />} />
        <Route path="/blasone" element={<DesignFrame name="blasone" title="Blasone" />} />
        <Route path="/ardesia" element={<DesignFrame name="ardesia" title="Ardesia" />} />
        <Route path="/dispatch" element={<DesignFrame name="dispatch" title="Fire Dispatch HQ" />} />
        <Route path="/biplano" element={<DesignFrame name="biplano" title="Biplano" />} />
        <Route path="/fourier" element={<DesignFrame name="fourier" title="La trasformata di Fourier" />} />
        <Route path="/castagne" element={<DesignFrame name="castagne" title="Castagne Bacci" />} />
        <Route path="/benchmark" element={<DesignFrame name="benchmark" title="Benchmark dei modelli AI" />} />
        <Route path="/africa" element={<DesignFrame name="africa" title="Africa" />} />
        <Route path="/orbit" element={<DesignFrame name="orbit" title="Orbit" />} />
        <Route path="/halden" element={<DesignFrame name="halden" title="Halden Stories" />} />
        <Route path="/bb84" element={<DesignFrame name="bb84" title="BB84" />} />
        <Route path="/peculiar" element={<DesignFrame name="peculiar" title="Peculiar Atelier" />} />
        <Route path="/vetrata" element={<DesignFrame name="vetrata" title="Vetrata" />} />
        <Route path="/protocol-lab" element={<DesignFrame name="protocol-lab" title="Protocol Lab" />} />
        <Route path="/bottoni" element={<DesignFrame name="bottoni" title="Universo dei bottoni" />} />
        <Route path="/fesi" element={<DesignFrame name="fesi" title="FESI Lab" />} />
        <Route path="/capolinea" element={<DesignFrame name="capolinea" title="Capolinea" />} />
        <Route path="/contact"element={<Contact />} />
        <Route path="/resources" element={<Resources />} />
        <Route
          path="/fcq"
          element={
            <>
              <Suspense fallback={<div className="qc-desk" />}>
                <Fcq />
              </Suspense>
              <Back />
            </>
          }
        />
        <Route
          path="/graph3d"
          element={
            <>
              <Suspense fallback={<div className="kb" />}>
                <Graph3D />
              </Suspense>
              <Back />
            </>
          }
        />
        <Route
          path="/graph3d/nodo/:slug"
          element={
            <>
              <Suspense fallback={<div className="kb-page" />}>
                <NotePage />
              </Suspense>
              <Back />
            </>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;

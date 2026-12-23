"use client";
import { useState, useEffect } from "react";
import { motion, MotionConfig } from "motion/react";
import data from "../content/portfolio.json";
import s from "./page.module.css";

const { labels: l, portrait: p } = data;
const media = (path: string) =>
  (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/media/" + path;
const icons = {
  home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  about: "M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M4 21a8 7 0 0 1 16 0",
  journey:
    "M5 8a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5M5 8v2q0 2 2 2h10q2 0 2 2v2M19 16a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5",
  contact: "M2 5H22V19H2ZM2 5L12 13L22 5",
  theme: "M20 15A9 9 0 0 1 9 4A9 9 0 1 0 20 15Z",
  sun: "M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2",
};
const sections = (["home", "about", "journey", "contact"] as const).filter(
  (k) => k === "home" || (k === "contact" ? data.email : data[k].length),
);
function Icon({ id }: { id: keyof typeof icons }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <path d={icons[id]} />
    </svg>
  );
}
function Rail() {
  const [active, setActive] = useState("home");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const sync = () =>
      setDark(
        (document.documentElement.dataset.theme ??
          (system.matches ? "dark" : "light")) === "dark",
      );
    const track = () =>
      setActive(
        sections
          .filter(
            (id) =>
              document.getElementById(id)!.getBoundingClientRect().top <=
              innerHeight * 0.45,
          )
          .pop() || "home",
      );
    sync();
    track();
    system.addEventListener("change", sync);
    window.addEventListener("scroll", track);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("scroll", track);
    };
  }, []);
  function toggle() {
    const mode = dark ? "light" : "dark";
    document.documentElement.dataset.theme = mode;
    setDark(!dark);
    try {
      localStorage.setItem("hp-theme", mode);
    } catch {}
  }
  return (
    <nav className={s.rail}>
      {sections.map((k) => (
        <a
          key={k}
          href={"#" + k}
          aria-label={l[k]}
          title={l[k]}
          aria-current={active === k ? "location" : undefined}
        >
          <Icon id={k} />
          <span>{l[k]}</span>
        </a>
      ))}
      <button
        aria-pressed={dark}
        aria-label={l.theme}
        title={l.theme}
        onClick={toggle}
      >
        <Icon id={dark ? "sun" : "theme"} />
      </button>
    </nav>
  );
}
function Reveal() {
  const [split, setSplit] = useState(50);
  const pair = p.photo && p.sketch;
  return (
    <div className={s.reveal}>
      <div className={s.disc}>
        {pair ? <img src={media(p.photo)} alt={p.alt} /> : data.initials}
      </div>
      <div
        aria-hidden
        className={s.sketch}
        style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
      >
        {pair ? (
          <>
            <img src={media(p.sketch)} alt="" />
            {p.darkSketch && (
              <img className={s.night} src={media(p.darkSketch)} alt="" />
            )}
          </>
        ) : (
          data.initials
        )}
      </div>
      <div className={s.line} style={{ left: split + "%" }}>
        <span>↔</span>
      </div>
      <input
        aria-label={l.slider}
        type="range"
        min="0"
        max="100"
        value={split}
        onChange={(e) => setSplit(+e.target.value)}
      />
      <small>{l.hint}</small>
    </div>
  );
}
export default function Page() {
  return (
    <MotionConfig reducedMotion="user">
      <Rail />
      <main>
        <section id="home" className={s.hero}>
          <header>
            <strong>{data.name}</strong>
            <span>{data.status}</span>
          </header>
          <motion.div className={s.stage} initial={{ y: 8 }} animate={{ y: 0 }}>
            <h1>
              {data.headline[0]} <b>×</b> <i>{data.headline[1]}</i>
            </h1>
            <Reveal />
            <div className={s.roles}>
              {data.roles.join("  ·  ")}
              {data.cv && <a href={media(data.cv)}>{l.cv} ↓</a>}
            </div>
          </motion.div>
          {data.about && (
            <a className={s.down} href="#about">
              {l.about}　↓
            </a>
          )}
        </section>
        {data.about && (
          <section id="about" className={s.story}>
            <h2>{l.about}</h2>
            <p>{data.about}</p>
            <em>{data.interests.join("   /   ")}</em>
          </section>
        )}
        {!!data.journey.length && (
          <section id="journey" className={s.story}>
            <h2>{l.journey}</h2>
            {data.journey.map((entry, i) => (
              <article key={i}>
                <em>
                  {entry.type} {entry.dates}
                </em>
                <h3>{entry.title}</h3>
                {entry.place}
                <p>{entry.description}</p>
              </article>
            ))}
          </section>
        )}
        {data.email && (
          <section id="contact" className={s.story}>
            <h2>{l.contact}</h2>
            <a href={"mailto:" + data.email}>{data.email}</a>
          </section>
        )}
      </main>
    </MotionConfig>
  );
}

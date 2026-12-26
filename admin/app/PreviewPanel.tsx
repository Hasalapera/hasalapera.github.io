import { useEffect, useRef, useState } from "react";
import type { PortfolioContent } from "../../lib/content/types";
import s from "./editor.module.css";

export function PreviewPanel({ content, dark, target, invalid }: {
  content: PortfolioContent; dark: boolean; target: string; invalid: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, resize] = useState(0);
  const [mobile, phone] = useState(false);
  const [expanded, expand] = useState(false);
  const [night, switchTheme] = useState(dark);
  useEffect(() => switchTheme(dark), [dark]);
  useEffect(() => {
    const observer = new ResizeObserver(entries => resize(entries[0].contentRect.width));
    observer.observe(box.current!);
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") expand(false); };
    window.addEventListener("keydown", close);
    return () => { observer.disconnect(); window.removeEventListener("keydown", close); };
  }, []);
  useEffect(() => {
    const send = () => frame.current?.contentWindow?.postMessage({
      type: "draft", content, dark: night, target,
    }, location.origin);
    function ready(e: MessageEvent) {
      if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data === "preview-ready") send();
    }
    window.addEventListener("message", ready);
    send();
    return () => window.removeEventListener("message", ready);
  }, [content, night, target]);
  const w = mobile ? 390 : 1280;
  const h = mobile ? 844 : 800;
  const scale = Math.min(1, width / w, expanded ? (window.innerHeight - 140) / h : mobile ? .65 : 1);
  return <section className={s.preview} data-expanded={expanded}>
    <header><h2>Site preview</h2>
      <button aria-pressed={!mobile} onClick={() => phone(false)}>Desktop</button>
      <button aria-pressed={mobile} onClick={() => phone(true)}>Mobile</button>
      <button aria-label="Toggle preview theme" onClick={() => switchTheme(!night)}>{night ? "☀" : "☾"}</button>
      <button onClick={() => expand(!expanded)}>{expanded ? "Close" : "Expand"}</button>
    </header>
    {invalid && <p>Showing the last valid draft.</p>}
    <div ref={box} style={{ height: h * scale }}>
      <iframe title="Draft preview" src="/preview/" ref={frame} width={w} height={h}
        style={{ transform: "scale(" + scale + ")", marginLeft: (width - w * scale) / 2 }} />
    </div>
  </section>;
}

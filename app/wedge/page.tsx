"use client";

import { useEffect, useRef, useState } from "react";
import Results, { StepCards } from "@/components/Results";
import { ClaudeMark, GlasserMark, RunwareMark } from "@/components/Marks";
import { loadRuns, saveRun } from "@/lib/archive";
import type { Kit, StreamEvent } from "@/lib/types";

type Steps = Record<string, { status: string; detail?: string }>;
const DONE: Steps = Object.fromEntries(["signals", "icp", "buyers", "emails", "ads"].map((s) => [s, { status: "done" }]));

function summarize(kit: Kit): Steps {
  return {
    signals: { status: "done", detail: `${kit.posts} posts via Glasser` },
    icp: { status: "done", detail: `${kit.themes.length} pain themes` },
    buyers: { status: "done", detail: `${kit.people.length} buyers, ${kit.people.filter((p) => p.email).length} emails` },
    emails: { status: "done", detail: `${kit.memes.length} meme emails` },
    ads: { status: "done", detail: `${kit.creatives.length} ads` },
  };
}

export default function WedgePage() {
  const [domain, setDomain] = useState("");
  const [product, setProduct] = useState("");
  const [productNotes, setProductNotes] = useState("");
  const [customers, setCustomers] = useState("");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<Steps | null>(null);
  const [kit, setKit] = useState<Kit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Remember the product you sell between visits.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("wedge-product") ?? "{}");
      setProduct(saved.product ?? "");
      setProductNotes(saved.productNotes ?? "");
      setCustomers(saved.customers ?? "");
    } catch {}
  }, []);

  // Open an archived run: /wedge?run=<index>
  useEffect(() => {
    const idx = new URLSearchParams(window.location.search).get("run");
    if (idx === null) return;
    const run = loadRuns()[Number(idx)];
    if (run) {
      setKit(run.kit);
      setDomain(run.kit.competitor);
      setSteps(summarize(run.kit) ?? DONE);
    }
  }, []);

  async function run(target = domain, resume?: Kit) {
    const competitor = target.trim();
    if (!competitor || running) return;
    setDomain(competitor);
    if (!resume) localStorage.setItem("wedge-product", JSON.stringify({ product, productNotes, customers }));
    setRunning(true);
    setError(null);
    setKit(resume ? { ...resume, people: [], companies: [], memes: [], buyerLog: [] } : null);
    setSteps({});
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);

    let last: Kit | null = null;
    try {
      const res = await fetch("/api/wedge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competitor, resume, product, productNotes, customers }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? `HTTP ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as StreamEvent;
          if (ev.type === "step") setSteps((s) => ({ ...s, [ev.step]: { status: ev.status, detail: ev.detail } }));
          else if (ev.type === "kit") { last = ev.kit; setKit(ev.kit); }
          else if (ev.type === "error") setError(ev.message);
        }
      }
      if (last && last.themes.length) saveRun(last);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  return (
    <main>
      <section className="hero">
        <h1>
          Their users&apos; pain.
          <br />
          <span className="accent">Your campaign</span>.
        </h1>
        <p className="sub">Enter a competitor. Get scored pains, buyers, ads and meme emails.</p>
        <form
          className="runbox"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <label htmlFor="domain">Competitor domain</label>
          <div className="inputrow">
            <input
              id="domain"
              placeholder="fal.ai"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <button className="runbtn" disabled={running || !domain.trim()}>
              {running ? "Running…" : "Run →"}
            </button>
          </div>
          <div className="sellrow">
            <div>
              <label htmlFor="product">Your product <small>(the one you&apos;re selling)</small></label>
              <input id="product" placeholder="runware.ai (default)" value={product} onChange={(e) => setProduct(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
            <div>
              <label htmlFor="customers">Known customers <small>(optional, domains)</small></label>
              <input id="customers" placeholder="e.g. acme.com, globex.io" value={customers} onChange={(e) => setCustomers(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
            <div className="wide">
              <label htmlFor="notes">What it does <small>(optional, helps Claude)</small></label>
              <input id="notes" placeholder="One line: what you sell and who buys it" value={productNotes} onChange={(e) => setProductNotes(e.target.value)} />
            </div>
          </div>
          <div className="tries">
            Try
            {["fal.ai", "replicate.com"].map((d) => (
              <button type="button" key={d} className="chip" onClick={() => setDomain(d)}>
                {d}
              </button>
            ))}
          </div>
        </form>
        <div className="flow">
          <span className="pill"><small>IN</small> Competitor domain</span>
          <span className="arrow">→</span>
          <span className="pill"><small>SIGNALS</small> <GlasserMark /> Glasser</span>
          <span className="pill"><small>ICP</small> <ClaudeMark /> Claude</span>
          <span className="pill"><small>BUYERS</small> <GlasserMark /> Glasser</span>
          <span className="pill"><small>EMAILS + ADS</small> <RunwareMark /> Runware</span>
          <span className="arrow">→</span>
        </div>
        <div className="flow-out">
          <span className="pill out" style={{ display: "inline-flex", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 15 }}>
            <small style={{ fontSize: 10, letterSpacing: "0.14em", color: "#9a948f" }}>OUT</small> Pains, buyers, meme emails, ads
          </span>
        </div>
      </section>

      <div className="wrap" ref={resultsRef} style={{ scrollMarginTop: 80 }}>
        {steps && <StepCards steps={steps} />}
        {error && <div className="error-box">{error}</div>}
        {kit && (
          <Results
            kit={kit}
            running={running}
            onRerun={running ? undefined : () => run(kit.competitor)}
            onRerunBuyers={running || kit.demo || !kit.icp ? undefined : () => run(kit.competitor, kit)}
          />
        )}
        <footer className="fine-print">Reddit authors are never identified. Ads never name the competitor. Quotes link to their source.</footer>
      </div>
    </main>
  );
}

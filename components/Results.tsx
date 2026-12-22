"use client";

import { useState } from "react";
import type { Kit, Meme } from "@/lib/types";
import { ClaudeMark, GlasserMark, RunwareMark } from "./Marks";

const Ext = () => <span className="ext">↗</span>;

export default function Results({
  kit,
  onRerun,
  onRerunBuyers,
  running,
}: {
  kit: Kit;
  onRerun?: () => void;
  onRerunBuyers?: () => void;
  running?: boolean;
}) {
  const [open, setOpen] = useState<Meme | null>(null);
  const byMentions = [...kit.themes].sort((a, b) => b.mentions - a.mentions);
  const maxMentions = Math.max(1, ...kit.themes.map((t) => t.mentions));
  const brand = kit.competitor;

  return (
    <>
      {onRerunBuyers && (
        <button className="btn rerun" onClick={onRerunBuyers}>
          ↻ Re-run buyers + memes only <span>keeps these Reddit posts, pains, ICP and ads · only the email step uses Claude</span>
        </button>
      )}
      {kit.demo && (
        <div className="demo-note">You’re viewing a saved run on real fal.ai data, replayed step by step.</div>
      )}
      {kit.feed.length > 0 && (
        <div className="panel">
          <div className="panel-h">
            <b>Sources · {kit.posts} Reddit posts</b>
            <small>Step 1 · raw input</small>
          </div>
          <div className="feed">
            {kit.feed.map((f) => (
              <a key={f.url} href={f.url} target="_blank" rel="noreferrer">
                <span className="date">{f.date}</span>
                <span className="sub">r/{f.subreddit}</span>
                <span>{f.title}</span>
                <Ext />
              </a>
            ))}
          </div>
        </div>
      )}

      {kit.themes.length > 0 && (
        <section>
          <h2 className="section-title">
            Where {brand} <span className="accent">hurts</span>.
          </h2>
          <p className="section-sub">
            {kit.posts} Reddit posts · via Glasser{" "}
            {onRerun && (
              <>
                <br />
                <br />
                <a href="#" onClick={(e) => { e.preventDefault(); onRerun(); }}>{kit.demo ? "replay" : "re-run everything (new Reddit search + ICP, uses more Claude)"}</a>
              </>
            )}
          </p>
          <p className="formula">Score = 50% volume + 30% negativity + 20% recency ⓘ</p>
          <div className="researched">
            Researched for <RunwareMark small /> <b>{kit.forProduct}</b> · source: Reddit via <GlasserMark small /> <b>Glasser</b>
          </div>

          <div className="panel bars">
            <div className="panel-h">
              <small>Most common pains · posts mentioning</small>
            </div>
            {byMentions.map((t) => (
              <div className="row" key={t.name}>
                <span>{t.name}</span>
                <div className="track">
                  <div className="fill" style={{ width: `${(t.mentions / maxMentions) * 100}%` }}>{t.mentions}</div>
                </div>
                <span className="score">score {t.score}</span>
              </div>
            ))}
          </div>

          <div className="grid2">
            {kit.themes.map((t) => (
              <div className="pain" key={t.name}>
                <div className="top">
                  <div>
                    <span className="eyebrow">Pain</span>
                    <h3>{t.name}</h3>
                  </div>
                  <span className="num">{t.score}</span>
                </div>
                <p>{t.description}</p>
                {t.quotes.map((q, i) => (
                  <a key={i} className="quote" href={q.url} target="_blank" rel="noreferrer">
                    “{q.text}” <Ext />
                  </a>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {kit.icp && (
        <section>
          <h2 className="section-title">
            Who <span className="accent">buys</span>.
          </h2>
          <p className="section-sub">ICP · defined by Claude from the signals</p>
          <div className="grid3">
            <div className="icpcard">
              <span className="eyebrow">Verticals</span>
              <div className="tags">{kit.icp.verticals.map((v) => <span className="tag" key={v}>{v}</span>)}</div>
            </div>
            <div className="icpcard">
              <span className="eyebrow">Buying committee titles</span>
              <div className="tags">{kit.icp.jobTitles.map((v) => <span className="tag" key={v}>{v}</span>)}</div>
            </div>
            <div className="icpcard">
              <span className="eyebrow">Company size</span>
              <div className="tags">{kit.icp.headcounts.map((v) => <span className="tag" key={v}>{v} employees</span>)}</div>
            </div>
          </div>
          <p className="note">
            <b>Why this ICP.</b> {kit.icp.why}
          </p>
        </section>
      )}

      {(kit.people.length > 0 || (kit.buyerLog?.length ?? 0) > 0 || (kit.icp && onRerunBuyers)) && (
        <section>
          <h2 className="section-title">
            The buying <span className="accent">committee</span>.
          </h2>
          <p className="section-sub">Real people at ICP accounts · via Glasser</p>
          {onRerunBuyers && (
            <button className="btn rerun" onClick={onRerunBuyers}>
              ↻ Re-run buyers + memes <span>reuses these pains, ICP and ads · only the email step uses Claude</span>
            </button>
          )}
          {running && kit.people.length === 0 && <p className="fine">Finding buyers…</p>}
          {kit.people.length > 0 && (
          <table className="people">
            <thead>
              <tr><th>NAME</th><th>TITLE</th><th>COMPANY</th><th>EMAIL</th><th>LINKEDIN</th></tr>
            </thead>
            <tbody>
              {kit.people.map((p) => (
                <tr key={p.name + p.company}>
                  <td className="n">{p.name}</td>
                  <td className="m">{p.title}</td>
                  <td>{p.company}</td>
                  <td>
                    {p.email ?? "—"}
                    {p.email && <span className={`badge ${p.emailVerified ? "v" : "l"}`}>{p.emailVerified ? "verified" : "likely"}</span>}
                  </td>
                  <td>{p.linkedin ? <a className="link" href={p.linkedin} target="_blank" rel="noreferrer">profile ↗</a> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
          {kit.icp && (
            <div className="callout">
              <b>How these were picked.</b> {kit.icp.basis}
            </div>
          )}
          {kit.people.some((p) => p.email?.includes("***")) && <p className="fine">Emails masked on this public page.</p>}
          {(kit.buyerLog?.length ?? 0) > 0 && (
            <details className="buyerlog" open={kit.people.length === 0}>
              <summary>Buyer search log</summary>
              <ul>{kit.buyerLog!.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </details>
          )}
        </section>
      )}

      {kit.memes.length > 0 && (
        <section>
          <h2 className="section-title">
            Cold email, <span className="accent">memeified</span>.
          </h2>
          <p className="section-sub">One per buyer · drafts, not sent</p>
          <div className="grid3">
            {kit.memes.map((m) => (
              <div className="mememail" key={m.person}>
                <img src={m.imageUrl} alt={`${m.format}: ${m.lines.join(" / ")}`} loading="lazy" />
                <div className="body">
                  <span className="eyebrow">{m.pain}</span>
                  <div className="who">{m.person} · {m.company}</div>
                  <div className="draft">
                    <b>{m.subject}</b>
                    <span>{m.body}</span>
                  </div>
                  <button className="openlink" onClick={() => setOpen(m)}>Open email ↗</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {kit.creatives.length > 0 && (
        <section>
          <h2 className="section-title">
            Ads, <span className="accent">ready</span>.
          </h2>
          <p className="section-sub">One per top pain · images by Runware</p>
          <div className="grid3">
            {kit.creatives.map((c) => (
              <div className="ad" key={c.angle}>
                <div className="head">
                  <RunwareMark />
                  <div><b>{kit.forProduct}</b><small>Promoted</small></div>
                </div>
                <div className="copy">{c.line}</div>
                <div className="creative">
                  <div className="panel-l">
                    <small>{c.angle}</small>
                    <h4>{c.headline}</h4>
                    <span>{kit.productDomain}</span>
                  </div>
                  {c.imageUrl ? <img src={c.imageUrl} alt="" loading="lazy" /> : <div className="ph" />}
                </div>
                <div className="foot">
                  <span>{kit.productDomain}</span>
                  <a href={`https://${kit.productDomain}`} target="_blank" rel="noreferrer">{c.cta}</a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {open && <EmailModal meme={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function EmailModal({ meme, onClose }: { meme: Meme; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const masked = !meme.email || meme.email.includes("***");
  const copy = async () => {
    await navigator.clipboard.writeText(`Subject: ${meme.subject}\n\n${meme.body}\n\n${absoluteUrl(meme.imageUrl)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="mh">
          <div><span>To</span>{meme.person}, {meme.title} · {meme.company} {meme.email && `<${meme.email}>`}</div>
          <div><span>Subject</span><b>{meme.subject}</b></div>
        </div>
        <div className="mb">
          <img src={meme.imageUrl} alt={meme.format} />
          {meme.body}
        </div>
        <div className="mf">
          <button className="btn" onClick={onClose}>Close</button>
          <button className="btn" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
          {!masked && (
            <a
              className="btn primary"
              href={`mailto:${meme.email}?subject=${encodeURIComponent(meme.subject)}&body=${encodeURIComponent(`${meme.body}\n\n${absoluteUrl(meme.imageUrl)}`)}`}
            >
              Open in mail app
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export function StepCards({ steps }: { steps: Record<string, { status: string; detail?: string }> }) {
  const defs = [
    { id: "signals", n: "01", who: "GLASSER", label: "Signals", mark: <GlasserMark small /> },
    { id: "icp", n: "02", who: "CLAUDE", label: "ICP", mark: <ClaudeMark small /> },
    { id: "buyers", n: "03", who: "GLASSER", label: "Buyers", mark: <GlasserMark small /> },
    { id: "emails", n: "04", who: "RUNWARE", label: "Emails", mark: <RunwareMark small /> },
    { id: "ads", n: "05", who: "RUNWARE", label: "Ads", mark: <RunwareMark small /> },
  ];
  return (
    <div className="steps">
      {defs.map((d) => {
        const s = steps[d.id] ?? { status: "idle" };
        return (
          <div key={d.id} className={`step ${s.status}`}>
            <div className="k">{d.n} · {d.mark} {d.who}</div>
            <div className="t">
              {d.label}
              {s.status === "done" && <span className="ok">✓</span>}
              {s.status === "error" && <span className="err">✕</span>}
            </div>
            <div className="bar"><span style={{ width: s.status === "done" || s.status === "error" ? "100%" : s.status === "running" ? undefined : "0%" }} /></div>
            <div className="d">{s.status === "running" ? "working…" : s.detail ?? ""}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Saved-run images are served from this site; emails need the full address. */
function absoluteUrl(url: string) {
  return typeof window === "undefined" ? url : new URL(url, window.location.origin).href;
}

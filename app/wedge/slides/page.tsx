"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./slides.module.css";

const Slide1 = () => (
  <div className={styles.split}>
    <div>
      <div className={styles.kicker}><span className={styles.sq} /> MemeMail</div>
      <h1 className={styles.big}>Cold emails get deleted. Memes get forwarded.</h1>
      <p className={styles.lead}>An outbound agent that finds what people hate about your competitor, then pitches them with a meme about it.</p>
    </div>
    <div className={styles.inbox}>
      <div className={styles.mail}>Quick question about your Q1 goals</div>
      <div className={styles.mail}>Following up on my last email</div>
      <div className={styles.mail}>Unlock 10x pipeline with AI</div>
      <div className={`${styles.mail} ${styles.hot}`}>
        <b>“Your setup took 6 weeks. Ours takes an afternoon.” 😅</b>
        <small>← the one they open</small>
      </div>
    </div>
  </div>
);

const Slide2 = () => (
  <div>
    <div className={styles.eyebrow}>HOW THE AGENT WORKS</div>
    <h2 className={styles.h2}>From bad review to meme in their inbox.</h2>
    <div className={styles.four}>
      {[
        ["01", "Listen", "Scans reviews and Reddit for complaints about your competitor.", "Glasser data"],
        ["02", "Find", "Matches each complaint to a company and the right person.", "Glasser enrichment"],
        ["03", "Meme it", "Makes a meme about that exact pain, plus a 3-line email.", "Runware + Claude"],
        ["04", "You approve", "Drafts land in an outbox. You send, edit or skip.", "Human in the loop"],
      ].map(([n, t, d, s]) => (
        <div className={styles.card} key={n}>
          <span className={styles.n}>{n}</span>
          <h3>{t}</h3>
          <p>{d}</p>
          <small>{s}</small>
        </div>
      ))}
    </div>
    <p className={styles.rule}><b>One rule:</b> every email cites a real complaint the agent found. No real complaint, no email.</p>
  </div>
);

const Slide3 = () => (
  <div>
    <div className={styles.eyebrow}>WHAT LANDS IN THE INBOX</div>
    <h2 className={styles.h2}>Specific enough to be relevant. Funny enough to be opened.</h2>
    <div className={styles.split}>
      <div className={styles.email}>
        <div className={styles.emailHead}>
          <div><span>To:</span> Head of Ops, [Company]</div>
          <div><span>Subject:</span> saw your review 👀</div>
        </div>
        <div className={styles.vs}>
          <div><small>THEIR TOOL</small><b>6-week onboarding</b></div>
          <div className={styles.us}><small>US</small><b>Live by lunch</b></div>
        </div>
        <p>You mentioned setup dragged on for weeks. We fixed exactly that. Worth a 15-minute look?</p>
      </div>
      <div className={styles.points}>
        <div><h3>Real pain, not guesses</h3><p>Each email starts from a complaint the prospect actually made.</p></div>
        <div><h3>Built to be remembered</h3><p>A meme stands out in an inbox full of look-alike AI emails.</p></div>
        <p className={styles.rule}><b>Who pays:</b> SDR teams and founders doing competitive outbound. [$__] per campaign.</p>
      </div>
    </div>
  </div>
);

const Slide4 = () => (
  <div>
    <div className={styles.eyebrow}>UNDER THE HOOD</div>
    <h2 className={styles.h2}>How each sponsor powers the agent.</h2>
    <div className={styles.three}>
      <div className={styles.card}>
        <h3>Glasser</h3>
        <ul>
          <li>Reddit search: 2 queries per competitor, about $0.002 each.</li>
          <li>Role finder: the CTO or Head of Engineering at each account domain. Charged only when found.</li>
          <li>Email finder: verified work emails. Charged only when found.</li>
        </ul>
      </div>
      <div className={styles.card}>
        <h3>✳ Claude</h3>
        <ul>
          <li>Filters noise and groups complaints into scored pains (volume, severity, recency).</li>
          <li>Defines the ICP, then writes a 3-line email per buyer.</li>
          <li>Every quote is checked word for word against its source post.</li>
        </ul>
      </div>
      <div className={styles.card}>
        <h3>Runware</h3>
        <ul>
          <li>Image inference (runware:100@1): ads at 1280×640.</li>
          <li>A handful of images per campaign cost cents.</li>
          <li>One API call per batch, results matched back by task ID.</li>
        </ul>
      </div>
    </div>
    <p className={styles.rule}><b>Live demo:</b> enter a competitor domain, watch the 5 steps run, open a meme email.</p>
  </div>
);

const SLIDES = [Slide1, Slide2, Slide3, Slide4];

export default function Slides() {
  const [i, setI] = useState(0);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(SLIDES.length - 1, x + d))), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " "].includes(e.key)) go(1);
      if (["ArrowLeft", "PageUp"].includes(e.key)) go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const Current = SLIDES[i];
  return (
    <div className={styles.deck} onClick={(e) => (e.clientX > window.innerWidth / 2 ? go(1) : go(-1))}>
      <div className={styles.slide}><Current /></div>
      <div className={styles.controls} onClick={(e) => e.stopPropagation()}>
        <span>{i + 1} / {SLIDES.length}</span>
        <button onClick={() => document.documentElement.requestFullscreen?.()}>Full screen</button>
        <Link href="/wedge">Exit</Link>
      </div>
    </div>
  );
}

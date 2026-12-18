"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadRuns } from "@/lib/archive";
import type { ArchivedRun } from "@/lib/types";

export default function Archives() {
  const [runs, setRuns] = useState<ArchivedRun[] | null>(null);
  useEffect(() => setRuns(loadRuns()), []);

  return (
    <main className="wrap archives">
      <h1>
        Archives<span className="dot">.</span>
      </h1>
      <p>Every campaign the agent has built.</p>
      {runs && runs.length === 0 && (
        <div className="empty">
          No runs yet. Run <Link href="/wedge">fal.ai →</Link>
        </div>
      )}
      <div className="runs">
        {runs?.map((r, i) => (
          <Link className="runcard" key={r.at} href={`/wedge?run=${i}`}>
            <b>{r.kit.competitor}</b> <span style={{ color: "var(--faint)" }}>→ for {r.kit.forProduct}</span>
            <small>{new Date(r.at).toLocaleString()}</small>
            <div>
              {r.kit.posts} posts · {r.kit.themes.length} pains · {r.kit.people.length} buyers · {r.kit.memes.length} memes · {r.kit.creatives.length} ads
            </div>
            <div className="thumbs">
              {[...r.kit.memes.map((m) => m.imageUrl), ...r.kit.creatives.map((c) => c.imageUrl)]
                .filter(Boolean)
                .slice(0, 4)
                .map((u) => <img key={u!} src={u!} alt="" loading="lazy" />)}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}

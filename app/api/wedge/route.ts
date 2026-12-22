import golden from "@/lib/golden-falai.json";
import { normalizeDomain, runWedge } from "@/lib/pipeline";
import type { Kit, StepId, StreamEvent } from "@/lib/types";

const REQUIRED_KEYS = ["ANTHROPIC_API_KEY", "GLASSER_API_KEY", "RUNWARE_API_KEY"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Live runs (Glasser, Claude, Runware) are opt-in. Otherwise only the saved fal.ai run is served, at no API cost. */
function liveMode() {
  return process.env.NEXT_PUBLIC_LIVE_MODE === "true" && REQUIRED_KEYS.every((k) => process.env[k]);
}

async function replayGolden(send: (e: StreamEvent) => void) {
  const kit = { ...(golden as unknown as Kit), demo: true };
  const empty: Kit = { ...kit, feed: [], themes: [], icp: null, people: [], companies: [], memes: [], creatives: [] };
  const stages: [StepId, string, Partial<Kit>][] = [
    ["signals", `${kit.posts} posts via Glasser`, { feed: kit.feed }],
    ["icp", `${kit.themes.length} pain themes`, { themes: kit.themes, icp: kit.icp, angles: kit.angles }],
    ["buyers", `${kit.people.length} buyers, ${kit.people.length} emails`, { people: kit.people, companies: kit.companies }],
    ["emails", `${kit.memes.length} meme emails`, { memes: kit.memes }],
    ["ads", `${kit.creatives.length} ads`, { creatives: kit.creatives }],
  ];
  let acc = empty;
  for (const [step, detail, part] of stages) {
    send({ type: "step", step, status: "running" });
    await sleep(900);
    acc = { ...acc, ...part };
    send({ type: "step", step, status: "done", detail });
    send({ type: "kit", kit: acc });
  }
}

export const runtime = "nodejs";
export const maxDuration = 300; // seconds; the full run takes ~1-3 minutes
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { competitor, resume } = (await req.json().catch(() => ({}))) as { competitor?: string; resume?: Kit };
  if (!competitor) return Response.json({ error: "competitor is required" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: StreamEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      let current: StepId | null = null;
      try {
        // fal.ai is the golden case: always the same saved run (unless a live buyers-only re-run is asked for).
        const isGolden = ["fal.ai", "fal"].includes(normalizeDomain(competitor));
        if (isGolden && !(liveMode() && resume && !resume.demo)) {
          await replayGolden(send);
          return;
        }
        if (!liveMode()) throw new Error("This demo is set up for fal.ai. Enter fal.ai to see how Wedge works.");
        const kit = await runWedge(competitor, (e) => {
          if ("kit" in e) send({ type: "kit", kit: e.kit });
          else {
            if (e.status === "running") current = e.step;
            send({ type: "step", ...e });
          }
        }, resume?.demo ? undefined : resume);
        send({ type: "kit", kit });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error("[wedge]", err);
        if (current) send({ type: "step", step: current, status: "error", detail: message });
        send({ type: "error", message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

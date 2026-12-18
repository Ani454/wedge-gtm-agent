import golden from "@/lib/golden-falai.json";
import { normalizeDomain, runWedge } from "@/lib/pipeline";
import type { Kit, StepId, StreamEvent } from "@/lib/types";

const REQUIRED_KEYS = ["ANTHROPIC_API_KEY", "GLASSER_API_KEY", "RUNWARE_API_KEY"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Demo mode: when keys are missing (or DEMO_MODE=true), replay a saved fal.ai run step by step. */
function demoMode() {
  return process.env.DEMO_MODE === "true" || REQUIRED_KEYS.some((k) => !process.env[k]);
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
  const { competitor, resume, product, productNotes, customers } = (await req.json().catch(() => ({}))) as {
    competitor?: string;
    resume?: Kit;
    product?: string;
    productNotes?: string;
    customers?: string;
  };
  const productInput = {
    domain: product,
    notes: productNotes,
    customers: (customers ?? "").split(/[\s,]+/).filter(Boolean),
  };
  if (!competitor) return Response.json({ error: "competitor is required" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: StreamEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      let current: StepId | null = null;
      try {
        if (demoMode()) {
          if (normalizeDomain(competitor) !== "fal.ai" || (product && normalizeDomain(product) !== "runware.ai")) {
            throw new Error("Demo mode: only fal.ai (selling Runware) works until ANTHROPIC_API_KEY, GLASSER_API_KEY and RUNWARE_API_KEY are set.");
          }
          await replayGolden(send);
          return;
        }
        const kit = await runWedge(competitor, (e) => {
          if ("kit" in e) send({ type: "kit", kit: e.kit });
          else {
            if (e.status === "running") current = e.step;
            send({ type: "step", ...e });
          }
        }, resume?.demo ? undefined : resume, productInput);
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

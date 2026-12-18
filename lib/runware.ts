import { randomUUID } from "node:crypto";

// Runware API: one POST with an array of tasks; results matched back by taskUUID.
const ENDPOINT = "https://api.runware.ai/v1";
export const RUNWARE_MODEL = "runware:100@1";

export interface ImageJob {
  prompt: string;
  width: number; // multiple of 64
  height: number; // multiple of 64
}

/** Generates all images in one API call. Returns image URLs in the same order as jobs (null on failure). */
export async function generateImages(jobs: ImageJob[]): Promise<(string | null)[]> {
  if (!jobs.length) return [];
  const key = process.env.RUNWARE_API_KEY;
  if (!key) throw new Error("RUNWARE_API_KEY is not set");

  const tasks = jobs.map((j) => ({
    taskType: "imageInference",
    taskUUID: randomUUID(),
    positivePrompt: j.prompt,
    model: RUNWARE_MODEL,
    width: j.width,
    height: j.height,
    numberResults: 1,
    outputType: "URL",
    outputFormat: "WEBP",
  }));

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(tasks),
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: { taskUUID: string; imageURL?: string }[];
    errors?: { message?: string; taskUUID?: string }[];
  };
  if (!res.ok && !json.data?.length) {
    throw new Error(`Runware: ${json.errors?.[0]?.message ?? `HTTP ${res.status}`}`);
  }
  const byId = new Map((json.data ?? []).map((d) => [d.taskUUID, d.imageURL ?? null]));
  return tasks.map((t) => byId.get(t.taskUUID) ?? null);
}

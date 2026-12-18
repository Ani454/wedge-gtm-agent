import { randomUUID } from "node:crypto";

// Glasser REST API: https://glasser.ai/docs
const BASE = "https://api.glasser.ai";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = Record<string, any>;

export interface GlasserRun {
  status: string;
  result_status?: "success" | "no_result" | "error" | "pending";
  result_url?: string;
  output?: Json | null;
  charge_usd?: string;
  failure?: unknown;
}

function key(): string {
  const k = process.env.GLASSER_API_KEY;
  if (!k) throw new Error("GLASSER_API_KEY is not set");
  return k;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** POST a Solutions call and wait for a terminal result (HTTP 200), polling result_url on 202. */
export async function solution(path: string, body: Json, timeoutMs = 60_000): Promise<GlasserRun> {
  const res = await fetch(`${BASE}/v1/solutions/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
      "idempotency-key": randomUUID(),
    },
    body: JSON.stringify(body),
  });
  let data: any = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 202) {
    const msg = data?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(`Glasser ${path}: ${msg}`);
  }

  const started = Date.now();
  let status = res.status;
  while (status === 202 && data?.result_url && Date.now() - started < timeoutMs) {
    await sleep(1500);
    const url = data.result_url.startsWith("http") ? data.result_url : `${BASE}${data.result_url}`;
    const poll = await fetch(url, { headers: { Authorization: `Bearer ${key()}` } });
    status = poll.status;
    const next = await poll.json().catch(() => null);
    if (next) data = { ...data, ...next };
    if (!poll.ok && poll.status !== 202) {
      throw new Error(`Glasser ${path} poll: ${next?.error?.message ?? `HTTP ${poll.status}`}`);
    }
  }
  if (status === 202) throw new Error(`Glasser ${path}: timed out waiting for result`);
  return data as GlasserRun;
}

/** Some providers are page-sized and reject `limit`; retry once without it. */
async function solutionNoLimitFallback(path: string, body: Json): Promise<GlasserRun> {
  try {
    return await solution(path, body);
  } catch (err) {
    if ("limit" in body && /'limit' is not supported/i.test(String((err as Error)?.message))) {
      const { limit: _drop, ...rest } = body;
      return solution(path, rest);
    }
    throw err;
  }
}

export interface RedditPost {
  id: string;
  url: string;
  title: string;
  text: string;
  published_at: string | null;
  likes: number | null;
  comments: number | null;
}

/**
 * Reddit post search. Glasser routes Reddit search to a page-sized provider (scrapecreators),
 * which rejects `limit`: each call returns one page (~20-25 posts). Follow next_cursor for more.
 */
export async function searchReddit(query: string, opts: { minPosts?: number; maxPages?: number } = {}): Promise<RedditPost[]> {
  const minPosts = opts.minPosts ?? 15;
  const maxPages = opts.maxPages ?? 2;
  const posts: RedditPost[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const body: Json = { platform: "reddit", mode: "search", query, provider: "auto" };
    if (cursor) body.cursor = cursor;
    const run = await solution("gtm/social_research", body);
    posts.push(...((run.output?.items ?? []) as RedditPost[]));
    const next = run.output?.pagination;
    if (!next?.has_more || !next?.next_cursor || posts.length >= minPosts) break;
    cursor = next.next_cursor;
  }
  return posts;
}

export interface GlasserPerson {
  name: string | null;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  linkedin_url: string | null;
  email: string | null;
  email_status: string | null;
  email_catch_all: boolean | null;
  company_name: string | null;
  company_domain: string | null;
}

export async function findPeople(opts: {
  companyDomain: string;
  jobTitles?: string[];
  seniorities?: string[];
  limit?: number;
  provider?: "auto" | "apollo" | "pdl" | "hunter" | "leadmagic" | "prospeo" | "zoominfo";
}): Promise<GlasserPerson[]> {
  const body: Json = {
    action: "search",
    company_domain: opts.companyDomain,
    limit: opts.limit ?? 5,
    provider: opts.provider ?? "auto",
  };
  if (opts.jobTitles?.length) body.job_titles = opts.jobTitles.slice(0, 20);
  if (opts.seniorities?.length) body.seniorities = opts.seniorities;
  const run = await solutionNoLimitFallback("gtm/people_search", body);
  return (run.output?.items ?? []) as GlasserPerson[];
}

/** find_email: by LinkedIn URL (Apollo, works with masked last names) or by full name + domain. */
export async function findEmail(opts: {
  fullName?: string | null;
  companyDomain: string;
  linkedinUrl?: string | null;
}): Promise<GlasserPerson | null> {
  const attempts: Json[] = [];
  if (opts.linkedinUrl) attempts.push({ action: "find_email", linkedin_url: opts.linkedinUrl, provider: "apollo" });
  if (opts.fullName && opts.fullName.includes(" ")) {
    attempts.push({ action: "find_email", full_name: opts.fullName, company_domain: opts.companyDomain, provider: "auto" });
  }
  for (const body of attempts) {
    const run = await solution("gtm/people_search", body).catch(() => null);
    if (run?.result_status === "success" && run.output?.email) return run.output as GlasserPerson;
  }
  return null;
}

/** enrich: full profile (LinkedIn URL, title, sometimes email) for a named person at a company. */
export async function enrichPerson(opts: {
  fullName?: string | null;
  companyDomain: string;
  email?: string | null;
}): Promise<GlasserPerson | null> {
  const attempts: Json[] = [];
  if (opts.email) attempts.push({ action: "enrich", email: opts.email, provider: "auto" });
  if (opts.fullName && opts.fullName.includes(" ")) {
    attempts.push({ action: "enrich", full_name: opts.fullName, company_domain: opts.companyDomain, provider: "auto" });
  }
  for (const body of attempts) {
    const run = await solution("gtm/people_search", body).catch(() => null);
    const out = run?.output?.items?.[0] ?? run?.output;
    if (run?.result_status === "success" && out?.linkedin_url) return out as GlasserPerson;
  }
  return null;
}

/** list_employees (LeadMagic): up to 100 employee profiles with their actual titles at one company. */
export async function listEmployees(companyDomain: string): Promise<GlasserPerson[]> {
  const run = await solution("gtm/people_search", { action: "list_employees", company_domain: companyDomain, provider: "auto" });
  return (run.output?.items ?? []) as GlasserPerson[];
}

export interface LookalikeCompany {
  domain: string;
  name: string | null;
}

export async function lookalikes(domain: string): Promise<LookalikeCompany[]> {
  const run = await solution("gtm/company_intelligence", { action: "competitors", domain, provider: "auto" });
  return ((run.output?.items ?? []) as LookalikeCompany[]).filter((c) => c?.domain);
}

export async function searchCompanies(opts: {
  query: string;
  headcounts?: string[];
  limit?: number;
}): Promise<LookalikeCompany[]> {
  const body: Json = { action: "search", query: opts.query.slice(0, 200), limit: opts.limit ?? 10, provider: "auto" };
  if (opts.headcounts?.length) body.headcounts = opts.headcounts;
  const run = await solutionNoLimitFallback("gtm/company_intelligence", body);
  return ((run.output?.items ?? []) as LookalikeCompany[]).filter((c) => c?.domain);
}

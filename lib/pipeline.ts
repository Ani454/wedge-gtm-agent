import { analyze, writeEmails } from "./claude";
import { enrichPerson, findEmail, findPeople, listEmployees, lookalikes, searchCompanies, searchReddit, type GlasserPerson, type RedditPost } from "./glasser";
import { allTemplates, memeUrl } from "./memes";
import { PRODUCT } from "./product";
import { generateImages } from "./runware";
import type { Company, Creative, FeedItem, Kit, Meme, Person, StepId, StepStatus, Theme } from "./types";

type Emit = (e: { step: StepId; status: StepStatus; detail?: string } | { kit: Kit }) => void;

const MAX_BUYERS = 4;
const MAX_ACCOUNTS_TRIED = 10;
// PDL matches titles exactly, so list the common spellings of the buying committee.
const PDL_TITLES = [
  "cto", "chief technology officer", "co-founder & cto", "cofounder & cto", "co-founder and cto",
  "founder & cto", "co-founder, cto", "head of engineering", "vp of engineering", "vp engineering",
  "vice president of engineering", "head of ai", "co-founder", "cofounder", "founder",
  "co-founder & ceo", "founder & ceo", "ceo", "chief executive officer", "technical founder",
];

export function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0];
}

const brandOf = (domain: string) => domain.split(".")[0];

const day = (iso: string | null | undefined) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

function subredditOf(url: string): string {
  return url.match(/\/r\/([^/]+)/)?.[1] ?? "reddit";
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function maskEmail(email: string | null): string | null {
  if (!email) return null;
  if (process.env.MASK_EMAILS === "false") return email;
  const [user, domain] = email.split("@");
  return `${user[0]}***@${domain}`;
}

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

/** resume: a saved kit; reuses its signals, pains, ICP and ads, and re-runs only buyers + meme emails. */
export async function runWedge(rawCompetitor: string, emit: Emit, resume?: Kit): Promise<Kit> {
  const competitor = normalizeDomain(rawCompetitor);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(competitor)) throw new Error("Enter a domain like fal.ai");

  const kit: Kit = {
    competitor,
    product: PRODUCT.oneLiner,
    forProduct: PRODUCT.name,
    productDomain: PRODUCT.domain,
    posts: 0,
    feed: [],
    themes: [],
    angles: [],
    icp: null,
    companies: [],
    people: [],
    memes: [],
    creatives: [],
    sources: { signals: "skipped", icp: "skipped", buyers: "skipped", emails: "skipped", ads: "skipped" },
  };
  const push = () => emit({ kit: structuredClone(kit) });

  let themes: Theme[];
  const reuse = !!(resume?.themes?.length && resume.icp);
  if (reuse && resume) {
    kit.posts = resume.posts;
    kit.feed = resume.feed;
    kit.themes = themes = resume.themes;
    kit.icp = resume.icp;
    kit.angles = resume.angles ?? [];
    kit.creatives = resume.creatives ?? [];
    kit.sources.signals = "live";
    kit.sources.icp = "live";
    emit({ step: "signals", status: "done", detail: `${kit.posts} posts (reused)` });
    emit({ step: "icp", status: "done", detail: `${themes.length} pain themes (reused)` });
    push();
  } else {
    /* 01 · Signals (Glasser Reddit search, 2 queries) */
    emit({ step: "signals", status: "running" });
    const queries = [competitor, `${brandOf(competitor)} alternative`];
    const searches = await Promise.allSettled(queries.map((q) => searchReddit(q)));
    const failed = searches.filter((s): s is PromiseRejectedResult => s.status === "rejected");
    if (failed.length === searches.length) throw failed[0].reason;
    const results = searches.map((s) => (s.status === "fulfilled" ? s.value : ([] as RedditPost[])));
    const seen = new Set<string>();
    const posts = results
      .flat()
      .filter((p) => p?.url && !seen.has(p.url) && seen.add(p.url))
      .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
    if (!posts.length) throw new Error(`No Reddit posts found for ${competitor}`);
    kit.posts = posts.length;
    kit.feed = posts.map<FeedItem>((p) => ({ title: p.title, url: p.url, date: day(p.published_at), subreddit: subredditOf(p.url) }));
    kit.sources.signals = "live";
    emit({ step: "signals", status: "done", detail: `${posts.length} posts via Glasser` });
    push();

    /* 02 · ICP + scored pains (Claude) */
    emit({ step: "icp", status: "running" });
    const analysis = await analyze(
      competitor,
      posts.map((p) => ({ title: p.title, text: p.text ?? "", subreddit: subredditOf(p.url), date: day(p.published_at) })),
    );
    const now = Date.now();
    themes = analysis.themes
      .map((t) => {
        // Check every quote word for word against its source post.
        const quotes = t.quotes.flatMap((q) => {
          const post = posts[q.postIndex];
          if (!post) return [];
          const haystack = norm(`${post.title} ${post.text ?? ""}`);
          const needle = norm(q.text.replace(/^["“]|["”]$/g, ""));
          return needle.length > 8 && haystack.includes(needle) ? [{ text: q.text, url: post.url, date: day(post.published_at) }] : [];
        });
        const idx = new Set([...t.postIndexes, ...t.quotes.map((q) => q.postIndex)].filter((i) => posts[i]));
        const mentions = idx.size;
        const newest = Math.max(...[...idx].map((i) => new Date(posts[i].published_at ?? 0).getTime()));
        const ageDays = (now - newest) / 86_400_000;
        const recency = Math.max(0, Math.min(1, 1 - (ageDays - 30) / 335));
        const volume = Math.min(1, mentions / 12);
        const severity = Math.max(0, Math.min(1, t.severity));
        const score = Math.round(100 * (0.5 * volume + 0.3 * severity + 0.2 * recency));
        return { name: t.name, mentions, description: t.description, severity, volume, recency, score, quotes };
      })
      .filter((t) => t.quotes.length > 0)
      .sort((a, b) => b.score - a.score);
    if (!themes.length) throw new Error("No verifiable complaints found. Every email must cite a real complaint.");
    kit.themes = themes;
    kit.icp = analysis.icp;
    const names = new Set(themes.map((t) => t.name));
    kit.angles = analysis.angles.filter((a) => names.has(a.theme)).slice(0, 3);
    kit.sources.icp = "live";
    emit({ step: "icp", status: "done", detail: `${themes.length} pain themes` });
    push();
  }
  const themeNames = new Set(themes.map((t) => t.name));

  /* 03 · Buyers (Glasser: accounts → role finder → email finder) */
  emit({ step: "buyers", status: "running" });
  const errors: string[] = [];
  const trace: string[] = [];
  const note = (where: string) => (e: unknown) => {
    const msg = `${where}: ${e instanceof Error ? e.message : String(e)}`;
    console.error("[wedge buyers]", msg);
    errors.push(msg);
    return [] as never[];
  };

  const exclude = new Set([competitor, PRODUCT.domain, ...PRODUCT.customers]);
  const counts = new Map<string, { domain: string; name: string | null; n: number }>();
  const add = (domain: string, name: string | null, weight: number) => {
    const d = normalizeDomain(domain);
    if (!d || !d.includes(".") || exclude.has(d)) return;
    const prev = counts.get(d);
    counts.set(d, { domain: d, name: prev?.name ?? name, n: (prev?.n ?? 0) + weight });
  };
  // Lookalikes of the published customers, plus companies Claude named as ICP fits.
  const lookalikeLists = await Promise.all(PRODUCT.customers.map((d) => lookalikes(d).catch(note(`lookalikes ${d}`))));
  for (const c of lookalikeLists.flat()) add(c.domain, c.name, 1);
  for (const d of kit.icp?.exampleAccounts ?? []) add(d, null, 0.5);
  if (counts.size < MAX_ACCOUNTS_TRIED && kit.icp) {
    const more = await searchCompanies({ query: kit.icp.query, headcounts: kit.icp.headcounts }).catch(note("company search"));
    for (const c of more) add(c.domain, c.name, 0.25);
  }
  if (counts.size < MAX_ACCOUNTS_TRIED) for (const d of PRODUCT.seedAccounts) add(d, null, 0.1);
  const accounts = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, MAX_ACCOUNTS_TRIED);
  trace.push(`Accounts (${accounts.length}): ${accounts.map((a) => a.domain).join(", ") || "none found"}`);

  const titles = kit.icp?.jobTitles.length ? kit.icp.jobTitles : ["CTO", "Head of Engineering", "VP of Engineering"];
  // Rank people by how well their real title fits the buying committee.
  const titleScore = (t: string | null) => {
    const x = (t ?? "").toLowerCase();
    // Assistants and staff "to the CEO" are not buyers.
    if (/assistant|\bea\b|chief of staff|\bto (the )?(ceo|cto|founder)/.test(x)) return 0;
    if (/\bcto\b|chief technology/.test(x)) return 5;
    if (/head of (engineering|ai|ml|platform|infrastructure)|vp,? (of )?engineering|vice president.*engineering/.test(x)) return 4;
    if (/founder|\bceo\b/.test(x)) return 3;
    if (/director.*(engineering|ai|ml)|engineering manager|head of/.test(x)) return 2;
    return titles.some((tt) => x.includes(tt.toLowerCase())) ? 1 : 0;
  };
  const displayName = (p: GlasserPerson) =>
    p.name ?? ([p.first_name, p.last_name].filter(Boolean).join(" ") || null);

  const people: Person[] = [];
  const companies: Company[] = [];
  await pool(accounts, 3, async (acct) => {
    if (people.length >= MAX_BUYERS) return;
    // Role finder: title search at the domain; fall back to the employee list with actual titles.
    let found = await findPeople({ companyDomain: acct.domain, jobTitles: titles }).catch(note(`people ${acct.domain}`));
    if (!found.some((p) => titleScore(p.job_title) > 0)) {
      const staff = await listEmployees(acct.domain).catch(note(`employees ${acct.domain}`));
      found = [...found, ...staff];
    }
    const best = found
      .filter((p) => displayName(p) && titleScore(p.job_title) > 0)
      .sort((a, b) => titleScore(b.job_title) - titleScore(a.job_title))[0];
    const seenTitles = found.slice(0, 4).map((p) => `${displayName(p) ?? "?"} (${p.job_title ?? "no title"})`).join("; ");
    if (!best) {
      trace.push(`${acct.domain}: ${found.length} people, no buyer-title match${seenTitles ? ` · saw ${seenTitles}` : ""}`);
      return;
    }
    if (people.length >= MAX_BUYERS) return;

    // Complete the person. Apollo search masks the last name and has no email or LinkedIn,
    // so fill in from sources that return full records, matched by first name.
    let name = displayName(best)!;
    let email = best.email;
    let status = best.email_status;
    let catchAll = best.email_catch_all;
    let linkedin = best.linkedin_url;
    const via: string[] = ["search"];
    const first = name.split(/\s+/)[0].toLowerCase();
    const isFull = () => name.trim().includes(" ");
    const take = (p: GlasserPerson, src: string) => {
      const n = displayName(p);
      if (n && n.includes(" ")) name = n;
      linkedin = linkedin ?? p.linkedin_url;
      if (!email && p.email) {
        email = p.email;
        status = p.email_status;
        catchAll = p.email_catch_all;
      }
      via.push(src);
    };
    const sameFirst = (p: GlasserPerson) => (displayName(p) ?? p.first_name ?? "").split(/\s+/)[0].toLowerCase() === first;
    const sources: [string, () => Promise<GlasserPerson[]>][] = [
      ["pdl", () => findPeople({ companyDomain: acct.domain, jobTitles: PDL_TITLES, provider: "pdl", limit: 10 })],
      ["hunter", () => findPeople({ companyDomain: acct.domain, provider: "hunter", limit: 20 })],
      ["employees", () => listEmployees(acct.domain)],
    ];
    for (const [src, fetchRows] of sources) {
      if (isFull() && email && linkedin) break;
      if (isFull() && email) break;
      const rows = await fetchRows().catch(note(`${src} ${acct.domain}`));
      // Same first name AND a buyer-type title, so we don't attach someone else's name to this role.
      const match = rows.find((r) => sameFirst(r) && (src === "pdl" || titleScore(r.job_title) > 0));
      if (match) take(match, src);
    }

    // Email finder: by LinkedIn (Apollo) or full name + domain.
    if (!email && (linkedin || isFull())) {
      const hit = await findEmail({ fullName: isFull() ? name : null, companyDomain: acct.domain, linkedinUrl: linkedin }).catch(
        (e) => (note(`email ${acct.domain}`)(e), null),
      );
      if (hit) take(hit, "find_email");
    }
    // LinkedIn finder: enrich by email or full name when no source gave a profile URL.
    if (!linkedin && (email || isFull())) {
      const hit = await enrichPerson({ fullName: isFull() ? name : null, companyDomain: acct.domain, email }).catch(
        (e) => (note(`linkedin ${acct.domain}`)(e), null),
      );
      if (hit) take(hit, "enrich");
    }
    const missing = [!isFull() && "last name", !email && "email", !linkedin && "LinkedIn"].filter(Boolean);
    trace.push(
      `${acct.domain}: ${name}, ${best.job_title ?? "?"} · via ${via.join(" → ")} · ${
        missing.length ? `skipped, no ${missing.join(" / ")}` : `added (email ${status ?? "unverified"})`
      }`,
    );
    // Like the original: only complete contacts (full name, email, LinkedIn) make the committee.
    if (missing.length || people.length >= MAX_BUYERS) return;
    const company = best.company_name ?? acct.name ?? acct.domain;
    people.push({
      name: name.replace(/\b\w/g, (c) => c.toUpperCase()), // PDL names are lower case
      title: best.job_title ?? titles[0],
      company,
      domain: acct.domain,
      linkedin,
      email: email!,
      emailVerified: !!email && /valid|verified/i.test(status ?? "") && !catchAll,
    });
    companies.push({ name: company, domain: acct.domain });
  });
  kit.people = people.map((p) => ({ ...p, email: maskEmail(p.email) }));
  kit.companies = companies;
  kit.buyerLog = [...trace, ...errors.map((e) => `Error · ${e}`)];
  kit.sources.buyers = people.length ? "live" : "error";
  const buyersDetail = people.length
    ? `${people.length} buyers, all with email + LinkedIn`
    : `0 buyers (${accounts.length} accounts tried)${errors[0] ? ` · ${errors[0]}` : ""}`;
  emit({ step: "buyers", status: people.length ? "done" : "error", detail: buyersDetail });
  push();

  /* 04 · Meme emails (Claude copy + memegen templates) and 05 · Ads (Runware) run in parallel */
  emit({ step: "emails", status: "running" });
  emit({ step: "ads", status: "running" });

  const emailsTask = (async () => {
    if (!people.length) {
      emit({ step: "emails", status: "done", detail: "no buyers found" });
      return;
    }
    const templates = allTemplates();
    const out = await writeEmails(
      people.map((p) => ({ name: p.name, title: p.title, company: p.company })),
      themes.map((t) => ({ name: t.name, description: t.description, quotes: t.quotes.map((q) => q.text) })),
      templates,
    );
    const memes: Meme[] = out.emails.flatMap((e) => {
      const p = people[e.personIndex];
      if (!p || !themeNames.has(e.pain)) return []; // no real complaint, no email
      const tpl = templates.find((t) => t.id === e.template) ?? templates[0];
      return [
        {
          person: p.name,
          title: p.title,
          company: p.company,
          email: maskEmail(p.email),
          pain: e.pain,
          format: e.format,
          template: tpl.id,
          lines: e.lines,
          imageUrl: memeUrl(tpl.id, e.lines),
          subject: e.subject,
          body: e.body,
        },
      ];
    });
    kit.memes = memes;
    kit.sources.emails = "live";
    emit({ step: "emails", status: "done", detail: `${memes.length} meme emails` });
    push();
  })();

  const adsTask = (async () => {
    if (reuse && kit.creatives.length) {
      emit({ step: "ads", status: "done", detail: `${kit.creatives.length} ads (reused)` });
      return;
    }
    const urls = await generateImages(
      kit.angles.map((a) => ({
        prompt: `${a.imagePrompt}. Cinematic product photography, dramatic lighting, dark background, no text, no logos.`,
        width: 1280,
        height: 640,
      })),
    );
    kit.creatives = kit.angles.map<Creative>((a, i) => ({
      angle: a.theme,
      headline: a.headline,
      line: a.line,
      cta: a.cta,
      imageUrl: urls[i] ?? null,
    }));
    kit.sources.ads = "live";
    emit({ step: "ads", status: "done", detail: `${kit.creatives.length} ads` });
    push();
  })();

  const settled = await Promise.allSettled([emailsTask, adsTask]);
  settled.forEach((s, i) => {
    if (s.status === "rejected") {
      const step: StepId = i === 0 ? "emails" : "ads";
      kit.sources[step] = "error";
      emit({ step, status: "error", detail: String((s.reason as Error)?.message ?? s.reason) });
    }
  });
  return kit;
}

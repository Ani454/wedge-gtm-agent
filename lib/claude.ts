import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { MemeTemplate } from "./memes";
import type { ProductProfile } from "./types";

const client = new Anthropic();
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORT = (process.env.CLAUDE_EFFORT as Effort) || "low";

async function ask<T extends z.ZodType>(schema: T, system: string, user: string): Promise<z.infer<T>> {
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default", // if the model declines, the API re-runs the request on a fallback model
    output_config: { effort: EFFORT, format: betaZodOutputFormat(schema) },
    system,
    messages: [{ role: "user", content: user }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("Claude declined this request");
  if (msg.stop_reason === "max_tokens") throw new Error("Claude ran out of output tokens");
  const parsed = (msg as unknown as { parsed_output?: z.infer<T> | null }).parsed_output;
  if (parsed) return parsed;
  // Fallback: parse the text block ourselves.
  const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return schema.parse(JSON.parse(text));
}

/* ---------- Step 2: pains + ICP + ad angles ---------- */

const AnalysisSchema = z.object({
  productOneLiner: z.string().describe("One line, max 12 words: what the product being sold does, from its description"),
  themes: z.array(
    z.object({
      name: z.string().describe("Short pain name, 2-5 words, sentence case, e.g. 'Premium pricing'"),
      description: z.string().describe("One plain sentence describing the pain"),
      severity: z.number().describe("Negativity 0..1: how angry/costly the complaint is"),
      postIndexes: z.array(z.number().int()).describe("Indexes of every post that mentions this pain"),
      quotes: z.array(
        z.object({
          text: z.string().describe("Exact substring copied word for word from the post"),
          postIndex: z.number().int(),
        }),
      ),
    }),
  ),
  icp: z.object({
    verticals: z.array(z.string()),
    jobTitles: z.array(z.string()).describe("Buying committee titles, e.g. CTO, Head of Engineering"),
    seniorities: z.array(z.enum(["owner", "founder", "c_suite", "partner", "vp", "head", "director", "manager", "senior"])),
    headcounts: z.array(z.enum(["1-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001-10000", "10001+"])),
    query: z.string().describe("One-line company discovery query for a company search engine, max 200 chars"),
    exampleAccounts: z
      .array(z.string())
      .describe("8-12 website domains (e.g. krea.ai) of real companies that fit this ICP. Exclude the competitor and the published customers."),
    why: z.string().describe("1-2 sentences: why this ICP"),
    basis: z.string().describe("1-2 sentences: how accounts and titles were picked"),
  }),
  angles: z.array(
    z.object({
      theme: z.string().describe("Must equal one of the theme names"),
      headline: z.string().describe("Ad headline, max 6 words"),
      line: z.string().describe("Ad body line, one sentence"),
      cta: z.string().describe("Button text, 2-3 words"),
      imagePrompt: z.string().describe("Photographic, text-free image prompt that visualizes the fix metaphorically"),
    }),
  ),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

export async function analyze(
  product: ProductProfile,
  competitor: string,
  posts: { title: string; text: string; subreddit: string; date: string }[],
): Promise<Analysis> {
  const customers = product.customerNames.length ? product.customerNames : product.customers;
  const system = `You are a competitive-intelligence analyst and B2B copywriter for ${product.name} (${product.domain}).
${product.description}
${customers.length ? `Known customers: ${customers.join(", ")}.` : "No customer list is known: infer the ideal customers from what the product does and from who complains about the competitor."}

Rules:
- Ignore noise: job posts, launch announcements, unrelated threads that only mention the competitor in passing, and posts about other products with similar names.
- Group real complaints about the competitor into 3-6 pain themes. Only pains ${product.name} can credibly answer.
- Every quote must be copied character for character from the post title or text (a short exact substring, max ~25 words). Never paraphrase quotes. 1-3 quotes per theme.
- Never identify Reddit authors.
- ICP: companies most likely to buy ${product.name}${customers.length ? " (similar to its known customers)" : ""}, and the buyers who own the pain.
- Write exactly 3 ad angles, one per top pain. Ads must never name the competitor.`;

  const list = posts
    .map((p, i) => `[${i}] r/${p.subreddit} · ${p.date}\nTITLE: ${p.title}\nTEXT: ${p.text || "(no body)"}`)
    .join("\n\n---\n\n");

  return ask(AnalysisSchema, system, `Competitor: ${competitor}\n\n${posts.length} Reddit posts:\n\n${list}`);
}

/* ---------- Step 4: memeified cold emails ---------- */

const EmailsSchema = z.object({
  emails: z.array(
    z.object({
      personIndex: z.number().int(),
      pain: z.string().describe("Must equal one of the pain theme names"),
      template: z.string().describe("Meme template id from the list"),
      format: z.string().describe("Human name of the meme format"),
      lines: z.array(z.string()).describe("Meme text lines, one per template line, short and punchy"),
      subject: z.string().describe("Email subject: '<First name>, ...', max 8 words, plays on the meme"),
      body: z.string().describe("3 sentences max. Starts '<First name>, made you this because ...'. Ends with a soft ask and the sign-off line given in the instructions"),
    }),
  ),
});
export type Emails = z.infer<typeof EmailsSchema>;

export async function writeEmails(
  product: ProductProfile,
  people: { name: string; title: string; company: string }[],
  themes: { name: string; description: string; quotes: string[] }[],
  templates: MemeTemplate[],
): Promise<Emails> {
  const system = `You write short, funny, meme-based cold emails for ${product.name} (${product.domain}).
${product.description}
Sign every email off with: "– ${product.signature}".

Rules:
- One email per person. Spread different pains and different meme templates across people.
- Each email is grounded in a real complaint from the pain list; refer to it as something "builders/teams keep telling us", never quote a named person.
- Never name the competitor. No fake stats. Plain words, no hype.
- Meme text must fit its template (see hints) and stay under ~8 words per line.`;

  const user = `People:
${people.map((p, i) => `[${i}] ${p.name}, ${p.title} at ${p.company}`).join("\n")}

Pains (with real quotes):
${themes.map((t) => `- ${t.name}: ${t.description}\n  quotes: ${t.quotes.map((q) => `"${q}"`).join(" | ")}`).join("\n")}

Meme templates:
${templates.map((t) => `- id "${t.id}" · ${t.name} · ${t.lines} lines · ${t.hint}`).join("\n")}`;

  return ask(EmailsSchema, system, user);
}

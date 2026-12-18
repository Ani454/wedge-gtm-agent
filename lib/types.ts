export type StepId = "signals" | "icp" | "buyers" | "emails" | "ads";
export type StepStatus = "idle" | "running" | "done" | "error";

export interface FeedItem {
  title: string;
  url: string;
  date: string; // YYYY-MM-DD
  subreddit: string;
}

export interface Quote {
  text: string;
  url: string;
  date: string;
}

export interface Theme {
  name: string;
  mentions: number;
  description: string;
  severity: number; // 0..1 negativity
  volume: number; // 0..1
  recency: number; // 0..1
  score: number; // 0..100
  quotes: Quote[];
}

export interface Icp {
  verticals: string[];
  jobTitles: string[];
  seniorities: string[];
  headcounts: string[];
  query: string;
  exampleAccounts?: string[];
  why: string;
  basis: string;
}

export interface Angle {
  theme: string;
  headline: string;
  line: string;
  cta: string;
  imagePrompt: string;
}

export interface Company {
  name: string;
  domain: string;
  industry?: string;
  employees?: string;
  country?: string;
}

export interface Person {
  name: string;
  title: string;
  company: string;
  domain: string;
  linkedin: string | null;
  email: string | null;
  emailVerified: boolean;
}

export interface Meme {
  person: string;
  title: string;
  company: string;
  email: string | null;
  pain: string;
  format: string;
  template: string;
  lines: string[];
  imageUrl: string;
  subject: string;
  body: string;
}

export interface Creative {
  angle: string;
  headline: string;
  line: string;
  cta: string;
  imageUrl: string | null;
}

export interface ProductProfile {
  name: string;
  domain: string;
  oneLiner: string;
  description: string;
  customers: string[]; // known customer domains (lookalike seeds); may be empty
  customerNames: string[];
  seedAccounts: string[]; // last-resort buyer accounts; may be empty
  signature: string;
}

export interface Kit {
  competitor: string;
  product: string;
  forProduct: string;
  productDomain: string;
  posts: number;
  feed: FeedItem[];
  themes: Theme[];
  angles: Angle[];
  icp: Icp | null;
  companies: Company[];
  people: Person[];
  memes: Meme[];
  creatives: Creative[];
  sources: Record<StepId, "live" | "skipped" | "error">;
  demo?: boolean;
  buyerLog?: string[];
  productInfo?: ProductProfile;
}

export type StreamEvent =
  | { type: "step"; step: StepId; status: StepStatus; detail?: string }
  | { type: "kit"; kit: Kit }
  | { type: "error"; message: string };

export interface ArchivedRun {
  at: string;
  kit: Kit;
}

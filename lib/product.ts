import { enrichCompany } from "./glasser";
import type { ProductProfile } from "./types";

// Default product: Runware (what the original app sold). Used when no product domain is given.
export const RUNWARE: ProductProfile = {
  name: "Runware",
  domain: "runware.ai",
  oneLiner: "Runware: one fast, low-cost API for image and video models",
  description:
    "Runware is an inference platform for generative media. One API and one request shape across hundreds of image and video models (Flux, SDXL, Seedance, Kling, Wan and more), fast inference on its own hardware, and some of the lowest per-generation prices on the market. Sold to developers: CTOs, heads of engineering and technical founders at AI image and video apps, where inference cost is the margin.",
  customers: ["higgsfield.ai", "heygen.com", "openart.ai", "nim.video", "nightcafe.studio"],
  customerNames: ["Higgsfield", "HeyGen", "OpenArt", "Nim", "NightCafe"],
  seedAccounts: ["krea.ai", "pika.art", "ideogram.ai", "hedra.com", "leonardo.ai", "playground.com", "lumalabs.ai", "civitai.com", "captions.ai", "synthesia.io"],
  signature: "the Runware team",
};

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Builds the profile of the product being sold from its domain:
 * Glasser company enrichment for name/description, plus the user's own notes and customer list.
 */
export async function resolveProduct(input: {
  domain?: string;
  notes?: string;
  customers?: string[];
}): Promise<ProductProfile> {
  const domain = (input.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  const notes = (input.notes ?? "").trim();
  const customers = (input.customers ?? []).map((c) => c.trim().toLowerCase()).filter((c) => c.includes("."));
  if (!domain || domain === RUNWARE.domain) {
    return {
      ...RUNWARE,
      description: notes ? `${RUNWARE.description}\n${notes}` : RUNWARE.description,
      customers: customers.length ? customers : RUNWARE.customers,
    };
  }
  const info = await enrichCompany(domain).catch(() => null);
  const name = info?.name?.trim() || titleCase(domain.split(".")[0]);
  const description = [
    notes,
    info?.description,
    info?.industry ? `Industry: ${info.industry}.` : "",
    info?.employees ? `About ${info.employees} employees.` : "",
  ]
    .filter(Boolean)
    .join("\n") || `${name} (${domain}). Infer what it sells from its name and domain if you know it.`;
  const firstSentence = (notes || info?.description || "").split(/(?<=[.!?])\s/)[0];
  return {
    name,
    domain,
    oneLiner: firstSentence ? `${name}: ${firstSentence.replace(/[.!?]$/, "")}` : name,
    description,
    customers,
    customerNames: [],
    seedAccounts: [],
    signature: `the ${name} team`,
  };
}

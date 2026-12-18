// The product every campaign sells. Hardcoded to Runware, like the original app.
export const PRODUCT = {
  name: "Runware",
  domain: "runware.ai",
  oneLiner: "Runware: one fast, low-cost API for image and video models",
  description:
    "Runware is an inference platform for generative media. One API and one request shape across hundreds of image and video models (Flux, SDXL, Seedance, Kling, Wan and more), fast inference on its own hardware, and some of the lowest per-generation prices on the market. Sold to developers: CTOs, heads of engineering and technical founders at AI image and video apps, where inference cost is the margin.",
  // Published customers. Buyer accounts are lookalikes of these (the customers themselves are excluded).
  customers: ["higgsfield.ai", "heygen.com", "openart.ai", "nim.video", "nightcafe.studio"],
  customerNames: ["Higgsfield", "HeyGen", "OpenArt", "Nim", "NightCafe"],
  // Last-resort accounts if lookalike/company searches return nothing (AI image & video apps).
  seedAccounts: ["krea.ai", "pika.art", "ideogram.ai", "hedra.com", "leonardo.ai", "playground.com", "lumalabs.ai", "civitai.com", "captions.ai", "synthesia.io"],
  signature: "the Runware team",
};

// Sponsor marks. Drop official logo files at public/logos/glasser.png and public/logos/runware.png
// and set USE_LOGO_FILES to true to use them instead of these simple badges.
const USE_LOGO_FILES = false;

export function GlasserMark({ small }: { small?: boolean }) {
  return (
    <span className={`mark glasser${small ? " sm" : ""}`} aria-hidden>
      {USE_LOGO_FILES ? <img src="/logos/glasser.png" alt="" /> : "◒"}
    </span>
  );
}

export function RunwareMark({ small }: { small?: boolean }) {
  return (
    <span className={`mark runware${small ? " sm" : ""}`} aria-hidden>
      {USE_LOGO_FILES ? <img src="/logos/runware.png" alt="" /> : "R"}
    </span>
  );
}

export function ClaudeMark({ small }: { small?: boolean }) {
  return (
    <span className={`mark claude${small ? " sm" : ""}`} aria-hidden>
      ✳
    </span>
  );
}

/** Mark for the product being sold: Runware's badge, or the product's initial. */
export function ProductMark({ domain, name, small, large }: { domain: string; name: string; small?: boolean; large?: boolean }) {
  if (domain === "runware.ai") return <RunwareMark small={small} />;
  return (
    <span className={`mark product${small ? " sm" : ""}`} style={large ? { width: 36, height: 36, fontSize: 18, borderRadius: 8 } : undefined} aria-hidden>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

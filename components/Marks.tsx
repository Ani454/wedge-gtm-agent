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

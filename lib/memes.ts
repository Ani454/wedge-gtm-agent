// Meme rendering via memegen.link (https://github.com/jacebrowning/memegen).
// Built-in templates are referenced by id; custom ones render text on your own image URL.

export interface MemeTemplate {
  id: string;
  name: string;
  lines: number;
  hint: string; // tells Claude what each line means
  background?: string; // custom templates only
}

export const BUILTIN_TEMPLATES: MemeTemplate[] = [
  { id: "drake", name: "Drakeposting", lines: 2, hint: "line 1: the thing Drake rejects (competitor pain), line 2: the thing he approves (our fix)" },
  { id: "same", name: "They're the same picture (The Office, Pam)", lines: 3, hint: "line 1: left picture label, line 2: right picture label, line 3: who is looking, max 3 words (the image already says \"They're the same picture\")" },
  { id: "michael-scott", name: "Michael Scott: No, God, no (The Office)", lines: 2, hint: "line 1: the painful situation, line 2: \"No, God, no\" style reaction" },
  { id: "dwight", name: "Dwight Schrute: False. (The Office)", lines: 2, hint: "line 1: a wrong belief, line 2: \"False.\" plus the correction" },
  { id: "jim", name: "Jim Halpert pointing to whiteboard (The Office)", lines: 2, hint: "line 1 and 2: a two-part 'lesson' Jim writes on the whiteboard" },
  { id: "officespace", name: "That would be great (Office Space)", lines: 2, hint: "line 1: a passive-aggressive request, line 2: \"that would be great\"" },
  { id: "dbg", name: "Expectation vs. Reality", lines: 2, hint: "line 1: expectation, line 2: reality" },
  { id: "fine", name: "This is fine", lines: 2, hint: "line 1: the fire (the pain), line 2: \"this is fine\"" },
  { id: "happening", name: "It's happening", lines: 2, hint: "line 1: setup, line 2: \"it's happening\"" },
  { id: "panik-kalm-panik", name: "Panik / Kalm / Panik", lines: 3, hint: "line 1: panic, line 2: relief, line 3: worse panic" },
];

export function customTemplates(): MemeTemplate[] {
  const raw = process.env.MEME_CUSTOM_TEMPLATES;
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as { id: string; name: string; url: string; lines?: number; hint?: string }[];
    return arr
      .filter((t) => t.id && t.url)
      .map((t) => ({
        id: t.id,
        name: t.name ?? t.id,
        lines: t.lines ?? 2,
        hint: t.hint ?? "line 1: top text, line 2: bottom text",
        background: t.url,
      }));
  } catch {
    return [];
  }
}

export function allTemplates(): MemeTemplate[] {
  return [...BUILTIN_TEMPLATES, ...customTemplates()];
}

// memegen.link special-character escaping: https://memegen.link/#special-characters
function encodeLine(text: string): string {
  if (!text.trim()) return "_";
  const escaped = text
    .replace(/_/g, "__")
    .replace(/-/g, "--")
    .replace(/ /g, "_")
    .replace(/\n/g, "~n")
    .replace(/\?/g, "~q")
    .replace(/&/g, "~a")
    .replace(/%/g, "~p")
    .replace(/#/g, "~h")
    .replace(/\//g, "~s")
    .replace(/\\/g, "~b")
    .replace(/</g, "~l")
    .replace(/>/g, "~g")
    .replace(/"/g, "''");
  return encodeURIComponent(escaped).replace(/%7E/gi, "~").replace(/'/g, "%27");
}

export function memeUrl(templateId: string, lines: string[]): string {
  const tpl = allTemplates().find((t) => t.id === templateId) ?? BUILTIN_TEMPLATES[0];
  const padded = Array.from({ length: tpl.lines }, (_, i) => lines[i] ?? "");
  const path = padded.map(encodeLine).join("/");
  if (tpl.background) {
    return `https://api.memegen.link/images/custom/${path}.png?background=${encodeURIComponent(tpl.background)}`;
  }
  return `https://api.memegen.link/images/${tpl.id}/${path}.png`;
}

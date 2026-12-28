export type Kind = "payment" | "rail" | "city" | "language";
export type Mode = "classic" | "studio" | "league";
export type Scene = "quiet" | "station" | "traffic" | "market";
export type Mix = { scene: Scene; level: number };
export const clean: Mix = { scene: "quiet", level: 0 };
export const languages = [
  ["hi", "Hindi", "हिन्दी", "अ"],
  ["ta", "Tamil", "தமிழ்", "அ"],
  ["bn", "Bengali", "বাংলা", "অ"],
  ["te", "Telugu", "తెలుగు", "అ"],
  ["kn", "Kannada", "ಕನ್ನಡ", "ಅ"],
  ["mr", "Marathi", "मराठी", "म"],
  ["gu", "Gujarati", "ગુજરાતી", "અ"],
  ["ml", "Malayalam", "മലയാളം", "അ"],
  ["pa", "Punjabi", "ਪੰਜਾਬੀ", "ਅ"],
  ["od", "Odia", "ଓଡ଼ିଆ", "ଅ"],
] as const;
export type Language = (typeof languages)[number][0];
export const langName = (code: string) =>
  languages.find((l) => l[0] === code)?.[1] ??
  (code === "en" ? "English" : code);
export type Difficulty = "easy" | "close" | "expert";
export type Setup = {
  mode: Mode;
  lang: Language;
  difficulty: Difficulty;
  first: number;
  adaptive: boolean;
  samples: boolean;
  seed: string;
};
export const deliveries = ["neutral", "happy", "whisper", "confused"] as const;
export type Delivery = (typeof deliveries)[number];
export type Clip = {
  warnings?: unknown[];
  proUnavailable?: boolean;
  id: string;
  model: string;
  speaker: string;
  ms: number | null;
  source: "sample" | "api";
  requestId?: string;
  settings?: Record<string, string | number | boolean>;
};
export type Round = {
  id: string;
  canSave: boolean;
  kind: Kind;
  title: string;
  language: string;
  question: string;
  localQuestion?: string;
  choices: string[];
  clip: Clip;
  mode: Mode;
  difficulty: Difficulty;
  generator: string;
  canAnalyzeLive: boolean;
};
export type Result = Mix & {
  chosen: number;
  answer: number;
  script: string;
  alternative: string;
  replays: number;
  elapsed?: number;
  code: string;
};
export type Analysis = {
  model: string;
  transcript: string;
  heard: string | null;
  reason: string;
  issue: string;
  confidence?: number;
  requestId?: string;
  classifier?: string;
  audioHash: string;
  language?: string;
};
export type Review = {
  round: Round;
  result: Result;
  comparison?: Clip;
  pro?: Partial<Record<Delivery, Clip>>;
  analysis?: Analysis;
};
export function soundUrl(clip: Clip, mix: Mix = clean) {
  return (
    "/api/clips/" + clip.id + "?scene=" + mix.scene + "&level=" + mix.level
  );
}

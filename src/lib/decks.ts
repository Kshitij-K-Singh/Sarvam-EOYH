import { createHash, randomInt } from "node:crypto";
import { langName, languages, type Language, type Difficulty } from "./types";
import { live, sample, type Scenario } from "./scenarios";
import { challenge, translate, AppError } from "./provider";

export function shuffle<T>(values: T[]) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export async function league(
  index: number,
  seed: string,
  online: boolean,
): Promise<Scenario> {
  const rank = (code: string) =>
    createHash("sha256")
      .update(seed + code)
      .digest("hex");
  const [code, name, native] = [...languages].sort((a, b) =>
    rank(a[0]).localeCompare(rank(b[0])),
  )[index];
  const choices = shuffle(languages.filter((x) => x[0] !== code))
    .slice(0, 3)
    .map((x) => x[1] as string);
  choices.push(name);
  return {
    code,
    kind: "language",
    title: "Language League",
    question: "Which language is this?",
    language: "Blind round",
    choices,
    answer: 3,
    speaker: "Ishita",
    script: online
      ? await translate(
          "Good morning. The train is about to leave. Please take your seat.",
          code,
        )
      : name + " · " + native + " · Sarvam’s multilingual voice sample",
    alternative: "",
  };
}
const bases = [12450, 27, 45];
const format = (x: number, i: number) =>
  [
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(x),
    "Seat " + x,
    x + " min",
  ][i];
export function practice(i: number, difficulty: Difficulty): Scenario {
  const item = sample[i];
  const n = bases[i];
  const differences =
    i === 0
      ? {
          easy: [-3000, 1700, -4400, 2800, 5100],
          close: [-200, -300, 100, 90, -50],
          expert: [5, -5, -10, 10, 50, 4],
        }
      : {
          easy: [-15, 17, 31, 40, 25],
          close: [3, -3, 4, 6, -5],
          expert: [-1, 1, -2, 2, -3],
        };
  return {
    ...item,
    choices: [
      n,
      ...shuffle(differences[difficulty])
        .slice(0, 3)
        .map((d) => d + n),
    ].map((x) => format(x, i)),
    answer: 0,
  };
}
export async function createChallenge(
  i: number,
  code: Language,
  difficulty: Difficulty,
): Promise<Scenario> {
  const theme = [
    "payment receipt",
    "assigned train seat",
    "cups of chai ordered",
  ][i];
  const question = [
    "How many rupees were received?",
    "Which seat number was assigned?",
    "How many cups of chai were ordered?",
  ][i];
  const number =
    i === 0 ? randomInt(1100, 9900) : randomInt(11, i === 1 ? 78 : 31);
  const { line, choices } = await challenge(
    theme,
    difficulty,
    number,
    langName(code),
  );
  const [script, localQuestion] = await Promise.all([
    translate(line, code),
    translate(question, code),
  ]);
  const digits = script.replace(/[ ,\u00a0]/g, "").match(/\d+/g);
  if (
    digits?.length !== 1 ||
    Number(digits[0]) !== number ||
    /\d/.test(localQuestion)
  )
    throw new AppError(
      "Translation changed the target. Generate another round.",
      502,
    );
  return {
    ...live[i],
    code,
    language: langName(code),
    localQuestion,
    script,
    alternative: "",
    answer: 0,
    choices: [number, ...choices].map((x) =>
      i === 0 ? format(x, 0) : String(x),
    ),
  };
}

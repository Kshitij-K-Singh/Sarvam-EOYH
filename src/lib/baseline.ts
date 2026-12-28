import table from "../../assets/transcripts.json";
import { fingerprint } from "./mix.mjs";
import { langName, type Analysis, type Round, type Result } from "./types";
import { AppError } from "./provider";
type SampleRead = { model: string; text: string; language: string };
function numberWords(source: string) {
  return source
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/(?<=\d)[, ](?=\d)/g, "")
    .replace(/बारह\s*ह[ज़ज]+ार\s*चार\s*सौ\s*पैं?तालीस/g, "12445")
    .replace(/बारह\s*ह[ज़ज]+ार\s*चार\s*सौ\s*पचास/g, "12450")
    .replace(/सत्ताईस|सताईस|twenty[- ]seven/gi, "27")
    .replace(/forty[- ]five/gi, "45");
}
export function offline(audio: Buffer, round: Round, result: Result): Analysis {
  const audioHash = fingerprint(audio);
  const found = (table as Record<string, SampleRead>)[audioHash];
  if (!found)
    throw new AppError(
      "No matching local transcript for this recording. Listen again or configure Saaras.",
    );
  const transcript = found.text;
  const text = numberWords(transcript);
  const hits = round.choices.filter((choice) => {
    const n = choice.replace(/\D/g, "");
    return n && new RegExp("(?:^|\\D)" + n + "(?:$|\\D)").test(text);
  });
  const language = round.kind === "language";
  const amounts = text.match(/(?<!\d)(?<!\d-)[1-9]\d{3,4}(?!\d|-\d)/g);
  const amount =
    round.kind === "payment" && amounts?.length === 1
      ? "₹" + Number(amounts[0]).toLocaleString("en-IN")
      : null;
  const heard = language
    ? langName(found.language)
    : (amount ?? (hits.length === 1 ? hits[0] : null));
  const match = round.choices[result.answer] === heard;
  const issue = !heard
    ? "No clear match"
    : match
      ? "Target recognized"
      : language
        ? "Language mismatch"
        : "Number mismatch";
  const reason = !heard
    ? "The transcript did not point to a single option. Check it against the recording."
    : match
      ? "The model and the answer key agree."
      : "The model and the key disagree. A listener should review the audio before attributing the miss to the voice.";
  return {
    audioHash,
    model: found.model,
    transcript,
    heard,
    issue,
    reason,
    language: found.language,
  };
}

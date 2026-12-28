import { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  Download,
  AudioLines,
  LoaderCircle,
  UserRound,
  ScanLine,
  AudioWaveform,
  RefreshCw,
} from "lucide-react";
import {
  clean,
  deliveries,
  type Delivery,
  soundUrl,
  type Mix,
  type Clip,
  type Review,
} from "@/lib/types";
import { labelMix, Heading } from "./Controls";
import Player from "./Player";
export type Entry = Review & {
  notes: string;
  pending?: boolean;
  error?: string;
  saved?: boolean;
};
type Update = (id: string, patch: Partial<Entry>) => void;
function saveFile(data: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
async function pack(r: Entry) {
  const { round, result, analysis, notes, comparison, pro } = r;
  const { zipSync, strToU8 } = await import("fflate");
  const files: Record<string, Uint8Array> = {};
  async function add(name: string, clip: Clip, mix: Mix = clean) {
    const response = await fetch(soundUrl(clip, mix));
    if (!response.ok)
      throw Error("The recording has expired. Use the JSON export.");
    files[name + ".wav"] = new Uint8Array(await response.arrayBuffer());
  }
  await add("original", round.clip);
  if (result.level) await add("listening-mix", round.clip, result);
  if (comparison) await add("words", comparison);
  for (const [tone, clip] of Object.entries(pro ?? {}))
    if (clip) await add("pro-" + tone, clip);
  files["report.json"] = strToU8(
    JSON.stringify(
      { round, result, analysis, notes, comparison, pro, verified: false },
      null,
      2,
    ),
  );
  const data = zipSync(files, { level: 1 });
  saveFile(
    new Blob([new Uint8Array(data)], { type: "application/zip" }),
    "kaansen-" + round.id.slice(0, 8) + ".zip",
  );
}
export function Match({ entry, retry }: { entry: Entry; retry: () => void }) {
  const { round, result, analysis: a, error, pending } = entry;
  const target = round.choices[result.answer];
  return (
    <div className="comparison">
      <div>
        <UserRound size={19} />
        <div>
          <small>You chose</small>
          <strong>{round.choices[result.chosen]}</strong>
        </div>
      </div>
      <div>
        <AudioWaveform size={20} />
        <div>
          <small>
            {a?.model ?? (round.canAnalyzeLive ? "Saaras v4" : "Offline AI")}
          </small>
          {pending ? (
            <strong className="checking">Listening…</strong>
          ) : error ? (
            <button className="retry" onClick={retry}>
              Retry <RefreshCw size={15} />
            </button>
          ) : (
            <strong>{a?.heard || "Unclear"}</strong>
          )}
        </div>
      </div>
      <div>
        <ScanLine size={19} />
        <div>
          <small>Answer key</small>
          <strong>{target}</strong>
        </div>
      </div>
    </div>
  );
}
function Recording({
  clip,
  script,
  label,
  mix = clean,
}: {
  clip: Clip;
  script: string;
  label: string;
  mix?: Mix;
}) {
  const [slow, setSlow] = useState(false);
  return (
    <section className="recording">
      <div className="flex items-center justify-between gap-2">
        <h3>{label}</h3>
        <div className="flex items-center gap-4">
          <button
            aria-label="Toggle slow playback"
            aria-pressed={slow}
            onClick={() => setSlow(!slow)}
          >
            {slow ? "0.75×" : "1×"}
          </button>
          <a
            className="flex items-center gap-2"
            download={"kaansen-" + clip.id + "-" + mix.scene + ".wav"}
            href={soundUrl(clip, mix)}
          >
            <Download size={16} /> WAV
          </a>
        </div>
      </div>
      <p>{script}</p>
      <Player
        key={soundUrl(clip, mix)}
        clip={clip}
        mix={mix}
        speed={slow ? 0.75 : 1}
      />
      <small>
        {clip.model} · {clip.speaker} ·{" "}
        {clip.source === "sample"
          ? "Published sample"
          : clip.ms + " ms generation"}
      </small>
      {clip.warnings?.map((warning, i) => (
        <small key={i}>
          Sarvam warning ·{" "}
          {typeof warning === "string" ? warning : JSON.stringify(warning)}
        </small>
      ))}
    </section>
  );
}
function ProComparison({
  entry,
  update,
  busy,
  setBusy,
}: {
  entry: Entry;
  update: Update;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const [tone, choose] = useState<Delivery>("happy");
  const [rendering, start] = useState(false);
  const [error, show] = useState("");
  const clip = entry.pro?.[tone];
  async function generate() {
    if (busy || clip) return;
    setBusy(true);
    start(true);
    show("");
    try {
      const res = await fetch("/api/rounds/" + entry.round.id + "/pro", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ delivery: tone }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Could not generate this take.");
      update(entry.round.id, { pro: { ...entry.pro, [tone]: data } });
    } catch (e) {
      show((e as Error).message);
    } finally {
      setBusy(false);
      start(false);
    }
  }
  return (
    <section className="proTake" aria-label="Bulbul v4 Pro comparison">
      <div className="tag">
        <AudioLines size={20} />
        Bulbul v4 Pro
      </div>
      <h3>Hear the same line a different way</h3>
      <p>
        Try a delivery on a Pro voice. Each new take uses Sarvam credits. Your
        score stays the same.
      </p>
      <div className="tones" role="group" aria-label="Delivery">
        {deliveries
          .filter(
            (d) =>
              d !== "neutral" || entry.round.clip.model !== "bulbul:v4-pro",
          )
          .map((d) => (
            <button
              key={d}
              aria-pressed={tone === d}
              disabled={busy}
              onClick={() => {
                choose(d);
                show("");
              }}
            >
              {d}
              {entry.pro?.[d] && <AudioLines size={15} />}
            </button>
          ))}
      </div>
      {clip ? (
        <Recording
          key={clip.id}
          label={"Pro · " + tone}
          script={entry.result.script}
          clip={clip}
        />
      ) : (
        <button className="primary" disabled={busy} onClick={generate}>
          {rendering ? (
            <>
              <LoaderCircle className="spin" size={17} />
              Generating… up to 90s
            </>
          ) : (
            <>
              Generate Pro take <AudioLines size={17} />
            </>
          )}
        </button>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
    </section>
  );
}
export function Inspector({
  entries,
  selected,
  select,
  back,
  update,
  analyze,
}: {
  entries: Entry[];
  selected: number;
  select: (i: number) => void;
  back: () => void;
  update: Update;
  analyze: (entry: Entry) => void;
}) {
  const [packing, setPacking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const entry = entries[selected];
  const title = (
    <>
      <button className="back" onClick={back}>
        <ChevronLeft size={18} />
        Back to game
      </button>
      <Heading title="Voice DNA" />
    </>
  );
  if (!entry)
    return (
      <section className="inspect">
        {title}
        <div className="empty">
          <AudioLines size={50} />
          <h2>Play a round to unlock its recording</h2>
          <p>
            Check the script, compare your answer with AI and export a listening
            report.
          </p>
          <button onClick={back} className="primary">
            Go to Play <ArrowRight />
          </button>
        </div>
      </section>
    );
  const { round, result, analysis, comparison, notes } = entry;
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function compare() {
    const res = await fetch("/api/rounds/" + round.id + "/compare", {
      method: "POST",
    });
    const body = await res.json();
    if (!res.ok) throw Error(body.error);
    update(round.id, { comparison: body.comparison, result: body.result });
  }
  async function share() {
    const res = await fetch("/api/reports/" + round.id, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ consent: true, notes }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw Error(
        body?.error || "Sharing failed. You can still download the report.",
      );
    }
    update(round.id, { saved: true });
  }
  const replay = result.replays + " replay" + (result.replays === 1 ? "" : "s");
  return (
    <section className="inspect">
      {title}
      <div className="review-select">
        <label>
          Recording
          <select
            value={selected}
            disabled={busy}
            onChange={(e) => {
              select(Number(e.target.value));
              setMessage("");
            }}
          >
            {entries.map((x, i) => (
              <option key={x.round.id} value={i}>
                {i + 1}.{" "}
                {x.round.kind === "language"
                  ? x.round.choices[x.result.answer]
                  : x.round.title}{" "}
                · {labelMix(x.result)}
              </option>
            ))}
          </select>
        </label>
        <span>
          {replay} before answering ·{" "}
          {((result.elapsed ?? 0) / 1000).toFixed(1)}s
        </span>
      </div>
      <Match entry={entry} retry={() => analyze(entry)} />
      <div className="dnaGrid" key={round.id}>
        <div>
          <Recording
            clip={round.clip}
            script={result.script}
            label={
              result.level
                ? "Original · quiet"
                : result.alternative
                  ? "A · Digits"
                  : "Original clip"
            }
          />
          {result.level > 0 && (
            <Recording
              clip={round.clip}
              mix={result}
              script="Exactly what you and the recognizer heard."
              label={labelMix(result)}
            />
          )}
          {comparison ? (
            <Recording
              clip={comparison}
              script={result.alternative}
              label="B · Words"
            />
          ) : (
            round.clip.source === "api" &&
            round.kind !== "language" && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => action(compare)}
              >
                Compare with words <AudioLines size={19} />
              </button>
            )
          )}
          {round.clip.source === "api" && !round.clip.proUnavailable && (
            <ProComparison
              entry={entry}
              update={update}
              busy={busy}
              setBusy={setBusy}
            />
          )}
        </div>
        <div className="finding">
          <div className="tag">
            {analysis?.model ?? "Voice analysis"}
            {analysis && !round.canAnalyzeLive ? " · Precomputed" : ""}
          </div>
          <h3>Machine transcript</h3>
          <p>
            {entry.pending
              ? "Analyzing the same recording…"
              : entry.error || analysis?.transcript || "No words detected."}
          </p>
          {analysis && (
            <div className="diagnosis">
              <b>{analysis.issue}</b>
              <p>{analysis.reason}</p>
              {analysis.classifier && (
                <small>
                  {analysis.classifier} ·{" "}
                  {Math.round(100 * (analysis.confidence ?? 0))}% category
                  probability
                </small>
              )}
            </div>
          )}
          <small>Source · {round.generator}</small>
        </div>
      </div>
      <label className="notes">
        Listener notes
        <textarea
          rows={2}
          maxLength={1000}
          value={notes}
          placeholder="What sounded clear or confusing?"
          onChange={(e) => update(round.id, { notes: e.target.value })}
        />
      </label>
      <div className="exports flex items-center flex-wrap gap-5">
        <button
          disabled={busy || entry.pending}
          className="primary"
          onClick={() => {
            setPacking(true);
            void action(() => pack(entry)).finally(() => setPacking(false));
          }}
        >
          {packing ? <LoaderCircle className="spin" /> : <Download size={18} />}
          Download report + audio
        </button>
        <button
          className="back"
          onClick={() =>
            saveFile(
              new Blob(
                [
                  JSON.stringify(
                    {
                      round,
                      result,
                      analysis,
                      comparison,
                      pro: entry.pro,
                      notes,
                      verified: false,
                    },
                    null,
                    2,
                  ),
                ],
                { type: "application/json" },
              ),
              "kaansen-" + round.id + ".json",
            )
          }
        >
          Export JSON
        </button>
      </div>
      {round.canSave && (
        <div className="details">
          <p>
            Sharing saves this answer, replay count, voice clips, machine
            analysis and notes with the research team. Leave out personal
            details.
          </p>
          <button
            disabled={busy || entry.saved || entry.pending}
            className="primary mt-3"
            onClick={() => action(share)}
          >
            {entry.saved ? "Report shared" : "I agree and share this report"}
          </button>
        </div>
      )}
      {message && (
        <p role="alert" className="notice">
          {message}
        </p>
      )}
    </section>
  );
}

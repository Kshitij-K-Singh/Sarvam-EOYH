"use client";
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Gamepad2,
  CircleHelp,
  X,
  Headphones,
  Check,
  ArrowRight,
  RotateCcw,
  Banknote,
  TrainFront,
  PhoneCall,
  Coffee,
  Languages,
  Trophy,
  Info,
  SlidersHorizontal,
  ChevronRight,
} from "lucide-react";
import Player, { pauseAll } from "@/components/Player";
import { Artwork, Logo } from "@/components/Artwork";
import {
  Arena,
  Heading,
  League,
  Studio,
  Loader,
  levels,
  labelMix,
} from "@/components/Controls";
import { Inspector, Match, type Entry } from "@/components/Inspector";
import {
  clean,
  type Setup,
  type Round,
  type Analysis,
  type Mix,
  type Result,
} from "@/lib/types";

const letters = ["A", "B", "C", "D"];
const navigation = [
  ["play", "Play", Gamepad2],
  ["league", "League", Languages],
  ["studio", "Studio", SlidersHorizontal],
  ["inspect", "Voice DNA", AudioLines],
] as const;
type Page = (typeof navigation)[number][0];
const initial: Setup = {
  mode: "classic",
  first: 0,
  lang: "hi",
  seed: "",
  samples: false,
  difficulty: "close",
  adaptive: false,
};
let statusRequest: Promise<{ live: boolean }> | undefined;
function liveStatus() {
  return (statusRequest ??= fetch("/api/rounds")
    .then(async (response) => {
      if (!response.ok) throw Error("Could not load the game status.");
      return response.json();
    })
    .catch((error) => {
      statusRequest = undefined;
      throw error;
    }));
}
async function request<T>(url: string, data: object): Promise<T> {
  if (!url) await liveStatus().catch(() => {});
  const response = await fetch("/api/rounds" + url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response
    .json()
    .catch(() => ({ error: "Could not load the round. Please retry." }));
  if (!response.ok) throw Error(body.error || "Request failed. Try again.");
  return body;
}
function correct(entry: Entry) {
  return entry.result.answer === entry.result.chosen;
}
function Summary({
  entries,
  open,
  restart,
  classic,
  extra,
}: {
  entries: Entry[];
  open: (e: Entry) => void;
  restart: () => void;
  classic: () => void;
  extra: boolean;
}) {
  const matches = entries.filter(
    (e) => e.analysis?.heard === e.round.choices[e.result.answer],
  ).length;
  const processed = entries.filter((e) => e.analysis).length;
  const score = entries.filter(correct).length;
  return (
    <section className="summarypage">
      <div className="intro flex justify-between items-center">
        <Heading title="Final score" />
        <Trophy size={44} />
      </div>
      <div className="scores">
        <div>
          You
          <strong>
            {score} / {entries.length}
          </strong>
        </div>
        <span>vs</span>
        <div>
          {entries[0].round.canAnalyzeLive ? "Saaras" : "Whisper"}
          <strong>
            {processed
              ? matches + " / " + processed
              : entries.some((e) => e.pending)
                ? "…"
                : "—"}
          </strong>
        </div>
      </div>
      <p className="details">
        {processed < entries.length
          ? "AI score includes completed analyses only. "
          : ""}
        Choose a recording to see how you and the model heard it.
      </p>
      {entries.map((e) => (
        <button className="summary" key={e.round.id} onClick={() => open(e)}>
          {correct(e) ? <Check /> : <X />}
          {e.round.kind === "language"
            ? e.round.choices[e.result.answer]
            : e.round.title}
          <span>{labelMix(e.result)}</span>
          <strong>{e.round.choices[e.result.chosen]}</strong>
          <ChevronRight />
        </button>
      ))}
      <div className="flex gap-5 mt-6 items-center">
        <button className="primary" onClick={restart}>
          <RotateCcw size={17} />
          Play again
        </button>
        {extra && (
          <button className="back" onClick={classic}>
            Classic game
          </button>
        )}
      </div>
    </section>
  );
}
export default function Game() {
  const [page, setPage] = useState<Page>("play");
  const [setup, configure] = useState(initial);
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState<Round>();
  const [connected, setConnected] = useState(false);
  const [mix, setMix] = useState<Mix>(clean);
  const [heard, setHeard] = useState(false);
  const [plays, setPlays] = useState(0);
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, select] = useState(0);
  const [firstEntry, markStart] = useState(0);
  const [complete, setComplete] = useState(false);
  const [retry, setRetry] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const firstListen = useRef(0);
  const task = useRef<Promise<Round> | null>(null);
  const league = setup.mode === "league";
  const total = league ? 10 : 3;
  const entry = entries.find((e) => e.round.id === round?.id);
  const result = entry?.result;
  const loading = !round && !error;
  const sample = round?.clip.source === "sample";
  useEffect(() => {
    liveStatus()
      .then((data) => setConnected(data.live))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (round || complete) return;
    let active = true;
    task.current ??= request<Round>("", {
      ...setup,
      index,
      shuffle: !!setup.seed,
    });
    task.current
      .then((r) => {
        if (active) setRound(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [round, index, setup, complete, retry]);
  useEffect(() => {
    if (result && page === "play" && !complete) {
      const reveal = document.querySelector(".reveal");
      if (reveal && reveal.getBoundingClientRect().bottom > window.innerHeight)
        reveal.scrollIntoView({
          block: "nearest",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        });
    }
  }, [result]);
  function go(target: Page) {
    if (lock.current) return;
    pauseAll();
    if (target === "inspect" && page !== "inspect")
      select(Math.max(0, entries.length - 1));
    setPage(target);
    window.scrollTo({ top: 0 });
  }
  function open(e: Entry) {
    go("inspect");
    select(entries.indexOf(e));
  }
  function adjust(m: Mix) {
    if (
      result ||
      lock.current ||
      (m.scene === mix.scene && m.level === mix.level)
    )
      return;
    pauseAll();
    setHeard(false);
    setHint(false);
    setMix(m);
  }
  function prepare() {
    pauseAll();
    task.current = null;
    firstListen.current = 0;
    setHeard(false);
    setPlays(0);
    setHint(false);
    setError("");
    setRound(undefined);
    setRetry((n) => n + 1);
    window.scrollTo({ top: 0 });
  }
  function launch(options: Partial<Setup> = {}) {
    if (lock.current) return;
    prepare();
    configure({
      ...initial,
      samples: setup.samples,
      ...options,
      seed: crypto.randomUUID(),
    });
    markStart(entries.length);
    setMix(clean);
    setPage("play");
    setIndex(0);
    setComplete(false);
  }
  function next() {
    if (!entry) return;
    if (index + 1 === total) {
      pauseAll();
      setComplete(true);
      window.scrollTo({ top: 0 });
      return;
    }
    if (setup.adaptive) {
      const difficulty =
        levels[
          Math.max(
            0,
            Math.min(
              2,
              levels.indexOf(setup.difficulty) + (correct(entry) ? 1 : -1),
            ),
          )
        ];
      configure({ ...setup, difficulty });
    }
    setIndex(index + 1);
    prepare();
  }
  function update(id: string, patch: Partial<Entry>) {
    setEntries((old) =>
      old.map((r) => (r.round.id === id ? { ...r, ...patch } : r)),
    );
  }
  async function analyze(e: Entry) {
    const id = e.round.id;
    update(id, { pending: true, error: undefined });
    try {
      const analysis = await request<Analysis>("/" + id + "/analyze", {});
      update(id, { pending: false, analysis });
    } catch (err) {
      update(id, { pending: false, error: (err as Error).message });
    }
  }
  async function choose(chosen: number) {
    if (result || lock.current || !round || page !== "play" || complete) return;
    if (!heard) {
      setHint(true);
      return;
    }
    pauseAll();
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await request<Result>("/" + round.id + "/answer", {
        chosen,
        replays: Math.max(plays - 1, 0),
        ...mix,
        elapsed: Math.min(3600000, Date.now() - firstListen.current),
      });
      const e: Entry = { round, result, notes: "", pending: true };
      setEntries((old) => [...old, e]);
      void analyze(e);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.repeat ||
        dialog.current?.open ||
        page !== "play"
      )
        return;
      const i = letters.indexOf(e.key.toUpperCase());
      if (i >= 0) void choose(i);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function help() {
    pauseAll();
    dialog.current?.showModal();
  }
  function changeMode() {
    dialog.current?.close();
    launch({ samples: !setup.samples });
  }
  const Icon = league
    ? Languages
    : round?.kind === "rail"
      ? TrainFront
      : round?.kind === "city"
        ? sample
          ? PhoneCall
          : Coffee
        : Banknote;
  return (
    <>
      <header>
        <div className="top flex items-center justify-between">
          <Logo />
          <nav className="flex">
            {navigation.map(([id, label, Glyph]) => (
              <button
                key={id}
                aria-current={page === id ? "page" : undefined}
                onClick={() => go(id)}
              >
                <Glyph />
                {label}
              </button>
            ))}
          </nav>
          <button className="help" onClick={help}>
            <CircleHelp size={19} />
            How to play
          </button>
        </div>
      </header>
      <main>
        {page === "inspect" ? (
          <Inspector
            entries={entries}
            selected={selected}
            select={(i) => {
              pauseAll();
              select(i);
            }}
            back={() => go("play")}
            update={update}
            analyze={analyze}
          />
        ) : page === "league" ? (
          <League launch={launch} />
        ) : page === "studio" ? (
          <Studio
            launch={launch}
            connected={connected}
            samplesInitially={setup.samples}
          />
        ) : complete ? (
          <Summary
            entries={entries.slice(firstEntry)}
            open={open}
            restart={() => launch(setup)}
            classic={() => launch()}
            extra={setup.mode !== "classic"}
          />
        ) : (
          <>
            <div className="intro flex items-center justify-between">
              <Heading title={league ? "Blind round" : "Kya Bola?"} />
              <div className="progress">
                <div>
                  Round <b>{index + 1}</b> <span>of {total}</span>
                </div>
                <div className={"segments " + (league ? "ten" : "")}>
                  {Array.from({ length: total }, (_, i) => (
                    <i key={i} className={i <= index ? "lit" : ""} />
                  ))}
                </div>
              </div>
            </div>
            <section
              className={
                "board" + (heard ? " started" : "") + (league ? " blind" : "")
              }
              aria-label="Listening round"
            >
              <Artwork
                kind={round?.kind ?? (league ? "language" : "payment")}
                chai={!sample}
              />
              <div className="category">
                <Icon size={21} />{" "}
                {round?.title ??
                  (loading ? "Preparing clip" : "Audio unavailable")}{" "}
                <i /> <span>{round?.language ?? "Sarvam AI"}</span>
                {round?.mode === "studio" && (
                  <>
                    <i />
                    <span>{round.difficulty}</span>
                  </>
                )}
              </div>
              <h2 className={round?.localQuestion ? "dual" : ""}>
                {round?.question ??
                  (loading ? "Loading your round…" : "Couldn’t load this clip")}
                {round?.localQuestion && (
                  <small lang={setup.lang}>{round.localQuestion}</small>
                )}
              </h2>
              {round ? (
                <Player
                  key={round.id + mix.scene + mix.level}
                  clip={round.clip}
                  mix={mix}
                  shortcut
                  onStart={(repeat) => {
                    if (firstListen.current === 0)
                      firstListen.current = Date.now();
                    if (repeat || !heard) setPlays((p) => p + 1);
                    setHint(false);
                    setHeard(true);
                  }}
                />
              ) : loading ? (
                <Loader />
              ) : (
                <div className="loading" />
              )}
              {!league && (
                <Arena
                  mix={mix}
                  onMix={adjust}
                  disabled={!!result || busy || !round}
                />
              )}
            </section>
            {error && (
              <div className="notice" role="alert">
                {error}
                <button onClick={() => (round ? launch(setup) : prepare())}>
                  Retry
                </button>
                {connected && !setup.samples && (
                  <button onClick={() => launch({ ...setup, samples: true })}>
                    Play samples
                  </button>
                )}
              </div>
            )}
            <div
              className={
                "answers grid grid-cols-2 md:grid-cols-4" +
                (league ? " words" : "")
              }
              aria-label="Answer choices"
            >
              {letters.map((l, i) => {
                const status = !result
                  ? ""
                  : result.answer === i
                    ? "correct"
                    : result.chosen === i
                      ? "wrong"
                      : "other";
                return (
                  <button
                    key={l}
                    className={status}
                    onClick={() => choose(i)}
                    disabled={!!result || busy || !round}
                  >
                    <kbd>
                      {status === "correct" ? (
                        <Check size={18} />
                      ) : status === "wrong" ? (
                        <X size={18} />
                      ) : (
                        l
                      )}
                    </kbd>
                    {round?.choices[i] ?? "—"}
                  </button>
                );
              })}
            </div>
            {entry && result ? (
              <section className="reveal" aria-live="polite">
                <div className="result">
                  <h3>
                    {correct(entry)
                      ? "You got it!"
                      : "The answer was " +
                        entry.round.choices[result.answer] +
                        "."}
                  </h3>
                  <div className="flex items-center gap-5">
                    <button className="back" onClick={() => open(entry)}>
                      <AudioLines size={18} />
                      Inspect clip
                    </button>
                    <button className="primary" onClick={next}>
                      {index + 1 === total ? "See score" : "Next round"}{" "}
                      <ArrowRight size={18} />
                    </button>
                  </div>
                </div>
                <Match entry={entry} retry={() => analyze(entry)} />
                <p className="details">{result.script}</p>
                {entry.error && <p className="notice">{entry.error}</p>}
              </section>
            ) : (
              <div className="hints flex items-center justify-between">
                <div aria-live="polite" className={hint ? "alert" : ""}>
                  <Headphones size={18} />
                  {hint
                    ? "Play this clip before answering"
                    : league
                      ? "Listen for the language"
                      : mix.level
                        ? "Same mix for you and AI"
                        : "Headphones recommended"}
                </div>
                <div className="keys">
                  <kbd>Space</kbd>Play / pause <span />
                  <kbd>A–D</kbd>Choose answer
                </div>
              </div>
            )}
            {setup.mode !== "classic" && (
              <button className="return" onClick={() => launch()}>
                Return to classic game
              </button>
            )}
          </>
        )}
      </main>
      <footer>
        <div className="bottom flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AudioLines size={20} />
            Powered by <b>Sarvam AI</b>
          </div>
          <button onClick={help}>
            {connected && !setup.samples
              ? round?.clip.model === "bulbul:v4-pro"
                ? "Bulbul v4 Pro"
                : round?.clip.model === "bulbul:v4-flash"
                  ? "Bulbul v4 Flash"
                  : "Live API mode"
              : "Sample mode"}{" "}
            <Info size={15} />
          </button>
        </div>
      </footer>
      <dialog
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
        aria-labelledby="guide"
      >
        <div className="guide">
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2 id="guide">How to play</h2>
          {round?.clip.proUnavailable && (
            <p>
              This round uses Bulbul v4 Flash. Sarvam has not enabled Pro for
              this account.
            </p>
          )}
          <ol>
            <li>
              Press play. Listen for the detail in the question. Choose a
              background in Noise Arena to make it harder, then play that mix.
            </li>
            <li>
              Pick A–D. Your first choice counts. Compare your answer with the
              machine reading and the answer key.
            </li>
            <li>
              Open Voice DNA for the recording, transcript and report. Try
              League to identify languages or Studio for a custom set.
            </li>
          </ol>
          <p>
            {connected && !setup.samples
              ? "Live rounds use Sarvam credits. Bulbul speaks, Saaras listens and Prism checks the transcript. Studio adds Sarvam 105B and Translate. Replaying audio is free."
              : "Sample mode uses published Bulbul clips and precomputed Whisper transcripts for each exact mix. These rounds use no API credits."}
          </p>
          <p>
            All scenarios are simulated. No microphone is used. Answers expire
            on the server after one hour. Sharing with the research team is
            optional.
          </p>
          <div className="guide-actions">
            <button className="primary" onClick={() => dialog.current?.close()}>
              Got it
            </button>
            {connected && (
              <button className="back" onClick={changeMode}>
                {setup.samples ? "Start live game" : "Start sample game"}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

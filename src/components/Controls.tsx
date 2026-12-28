import { useState } from "react";
import {
  ArrowRight,
  AudioLines,
  CarFront,
  Check,
  Headphones,
  Languages,
  Shuffle,
  Store,
  TrainFront,
  VolumeX,
  Settings2,
  Volume2,
  LoaderCircle,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import {
  languages,
  type Mix,
  type Setup,
  type Difficulty,
  type Scene,
  type Clip,
} from "@/lib/types";
import Player from "./Player";

export const sceneNames = {
  quiet: "Quiet",
  station: "Station",
  traffic: "Traffic",
  market: "Market",
};
const scenes = {
  quiet: VolumeX,
  station: TrainFront,
  traffic: CarFront,
  market: Store,
};
export const labelMix = (m: Mix) =>
  m.scene === "quiet" ? "Quiet" : sceneNames[m.scene] + " · " + m.level + "%";
export const levels: Difficulty[] = ["easy", "close", "expert"];
export function Heading({ title }: { title: string }) {
  return (
    <h1>
      {title}
      <svg viewBox="0 0 42 50" aria-hidden="true">
        <path
          d="M5 23Q7 15 10 5M15 29L33 14M21 40L37 38"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
    </h1>
  );
}
export function Arena({
  mix,
  onMix,
  disabled,
}: {
  mix: Mix;
  onMix: (m: Mix) => void;
  disabled: boolean;
}) {
  return (
    <div className="arena" role="group" aria-label="Noise Arena">
      <div className="scene-list">
        {(Object.keys(scenes) as Scene[]).map((k) => {
          const Icon = scenes[k];
          return (
            <button
              key={k}
              disabled={disabled}
              aria-pressed={mix.scene === k}
              onClick={() =>
                onMix({ scene: k, level: k === "quiet" ? 0 : mix.level || 50 })
              }
            >
              <Icon size={17} />
              {sceneNames[k]}
            </button>
          );
        })}
      </div>
      <label>
        <Volume2 size={17} />
        Noise
        <input
          aria-label="Noise level"
          min="0"
          max="100"
          step="25"
          type="range"
          disabled={disabled}
          value={mix.level}
          onChange={(e) => {
            const n = Number(e.target.value);
            onMix(
              n
                ? {
                    scene: mix.scene === "quiet" ? "station" : mix.scene,
                    level: n,
                  }
                : { scene: "quiet", level: 0 },
            );
          }}
          style={{
            background:
              "linear-gradient(to right, var(--lime) " +
              mix.level +
              "%, #515273 " +
              mix.level +
              "%)",
          }}
        />
        <output>{mix.level}%</output>
      </label>
    </div>
  );
}
type Launch = (setup: Partial<Setup>) => void;
export function League({ launch }: { launch: Launch }) {
  const [pick, setPick] = useState(0);
  const [code, name, native] = languages[pick];
  const clip: Clip = {
    id: "lang-" + code,
    model: "Bulbul v3",
    source: "sample",
    speaker: "Ishita",
    ms: null,
  };
  return (
    <section className="league">
      <div className="intro flex items-center justify-between">
        <Heading title="Language League" />
      </div>
      <div className="leagueHero">
        <div>
          <h2>Ten languages. One game.</h2>
          <p>
            Practice with Ishita, then identify each language in a blind
            listening round.
          </p>
          <button
            className="primary"
            onClick={() => launch({ mode: "league" })}
          >
            Start blind challenge <ArrowRight size={19} />
          </button>
        </div>
        <div className="typeart" aria-hidden="true">
          {[1, 0, 2].map((i) => (
            <span key={i}>{languages[i][3]}</span>
          ))}
        </div>
      </div>
      <div className="decktitle">
        <h3>Practice by ear</h3>
        <span>Bulbul v3 · Sarvam samples</span>
      </div>
      <div className="langgrid">
        {languages.map(([c, en, n], i) => (
          <button key={c} aria-pressed={pick === i} onClick={() => setPick(i)}>
            <span lang={c}>{n}</span>
            <small>{en}</small>
            {pick === i && <Check size={17} />}
          </button>
        ))}
      </div>
      <div className="recording leagueplayer">
        <div className="flex justify-between">
          <h3>
            {name} · {native}
          </h3>
          <span>Ishita</span>
        </div>
        <Player key={code} clip={clip} shortcut />
      </div>
    </section>
  );
}
export function Studio({
  launch,
  connected,
  samplesInitially,
}: {
  launch: Launch;
  connected: boolean;
  samplesInitially: boolean;
}) {
  const [lang, setLang] = useState<Setup["lang"]>("hi");
  const [first, setFirst] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("close");
  const [adaptive, setAdaptive] = useState(true);
  const [samples, setSamples] = useState(samplesInitially);
  const local = samples || !connected;
  const themes = ["Payment", "Train seat", local ? "Phone call" : "Chai order"];
  return (
    <section className="studio">
      <div className="intro">
        <Heading title="Challenge Studio" />
      </div>
      <div className="studioBody">
        <div className="settings">
          <h3>
            <Settings2 size={22} />
            Build a set
          </h3>
          {connected && (
            <label className="check">
              <input
                type="checkbox"
                checked={samples}
                onChange={(e) => setSamples(e.target.checked)}
              />{" "}
              Use published examples
            </label>
          )}
          <fieldset>
            <legend>Start with</legend>
            <div className="options">
              {themes.map((t, i) => (
                <button
                  key={i}
                  aria-pressed={first === i}
                  onClick={() => setFirst(i)}
                >
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Voice language</legend>
            {local ? (
              <p className="readonly">
                <Languages size={18} /> Hindi &amp; English{" "}
                <small>Sample set</small>
              </p>
            ) : (
              <div className="selectbox">
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as Setup["lang"])}
                >
                  {languages.map(([code, name, native]) => (
                    <option value={code} key={code}>
                      {name} · {native}
                    </option>
                  ))}
                </select>
                <ChevronDown size={17} />
              </div>
            )}
          </fieldset>
          <fieldset>
            <legend>Answer difficulty</legend>
            <div className="options">
              {levels.map((d, i) => (
                <button
                  key={d}
                  aria-pressed={d === difficulty}
                  onClick={() => setDifficulty(d)}
                >
                  {["Easy", "Close", "Expert"][i]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="check">
            <input
              type="checkbox"
              checked={adaptive}
              onChange={(e) => setAdaptive(e.target.checked)}
            />
            Adapt difficulty after each answer
          </label>
          <button
            className="primary"
            onClick={() =>
              launch({
                mode: "studio",
                first,
                difficulty,
                adaptive,
                samples: local,
                lang,
              })
            }
          >
            {local ? <Shuffle size={19} /> : <Sparkles size={19} />}
            {local ? "Build practice set" : "Generate with 105B"}
            <ArrowRight size={18} />
          </button>
        </div>
        <div className="ticket">
          <div className="tag">
            <AudioLines /> {local ? "Practice session" : "Sarvam 105B session"}
          </div>
          <h2>3 rounds</h2>
          <div className="ticketline" />
          {themes.map((_, i) => (
            <div key={i} className="order">
              <span>{i + 1}</span>
              {themes[(i + first) % 3]}
              <Headphones size={18} />
            </div>
          ))}
          <div className="ticketline" />
          <p>
            {local
              ? "Practice uses published voices and locally generated choices. A server key unlocks new scripts and translated rounds."
              : "105B writes the scripts and wrong answers. Translate localizes each round and Bulbul speaks it."}
          </p>
        </div>
      </div>
    </section>
  );
}
export function Loader() {
  return (
    <div className="loading flex items-center">
      <LoaderCircle className="spin" />
      Preparing audio…
    </div>
  );
}

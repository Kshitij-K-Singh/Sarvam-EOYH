"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, LoaderCircle } from "lucide-react";
import WaveSurfer from "wavesurfer.js";
import { soundUrl, type Mix, type Clip } from "@/lib/types";

function clock(s: number) {
  return "0:" + String(Math.floor(s)).padStart(2, "0");
}
let current: WaveSurfer | undefined;
export function pauseAll() {
  current?.pause();
}
export default function Player({
  clip,
  onStart,
  shortcut = false,
  mix,
  speed = 1,
}: {
  clip: Clip;
  onStart?: (repeat: boolean) => void;
  shortcut?: boolean;
  mix?: Mix;
  speed?: number;
}) {
  const url = soundUrl(clip, mix);
  const container = useRef<HTMLDivElement>(null);
  const wave = useRef<WaveSurfer>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const started = useRef(false);
  const start = useRef(onStart);
  useEffect(() => {
    start.current = onStart;
  }, [onStart]);
  useEffect(() => {
    const w = WaveSurfer.create({
      container: container.current!,
      url,
      height: 78,
      interact: false,
      barWidth: 3,
      barGap: 3,
      barRadius: 3,
      barMinHeight: 4,
      cursorWidth: 0,
      waveColor: "#ccfa70",
      progressColor: "#fff",
      normalize: true,
      barHeight: window.innerWidth <= 520 ? 0.52 : 0.76,
    });
    wave.current = w;
    w.on("ready", (d) => setDuration(d));
    w.on("timeupdate", setTime);
    w.on("error", () => setFailed(true));
    w.on("play", () => {
      if (current !== w) pauseAll();
      current = w;
      setPlaying(true);
      if (!started.current || w.getCurrentTime() < 0.05) {
        start.current?.(started.current);
        started.current = true;
      }
    });
    w.on("pause", () => setPlaying(false));
    w.on("finish", () => {
      setPlaying(false);
      w.setTime(0);
    });
    return () => {
      if (current === w) current = undefined;
      wave.current = null;
      w.destroy();
    };
  }, [url, attempt]);
  useEffect(() => {
    wave.current?.setPlaybackRate(speed, true);
  }, [speed, attempt, duration]);
  function play(restart = false) {
    const w = wave.current;
    if (!w || !duration) return;
    if (!restart && w.isPlaying()) {
      w.pause();
      return;
    }
    if (restart) {
      if (w.isPlaying()) start.current?.(true);
      w.setTime(0);
    }
    w.play().catch((e) => {
      if (e.name !== "AbortError") setFailed(true);
    });
  }
  useEffect(() => {
    if (!shortcut) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.code !== "Space" ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          (e.target.matches("input,textarea,select,a") ||
            (e.target.matches("button") &&
              !e.target.matches(".arena button")))) ||
        document.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      play();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="player flex items-center">
      <button
        disabled={!duration && !failed}
        type="button"
        className="play"
        aria-label={
          failed ? "Retry audio" : playing ? "Pause audio" : "Play audio"
        }
        onClick={() => {
          if (failed) {
            setFailed(false);
            setDuration(0);
            setAttempt((x) => x + 1);
          } else play();
        }}
      >
        {failed ? (
          <RotateCcw />
        ) : !duration ? (
          <LoaderCircle className="spin" />
        ) : playing ? (
          <Pause fill="currentColor" />
        ) : (
          <Play fill="currentColor" className="triangle" />
        )}
      </button>
      <div className="sound">
        <div ref={container} className="wave" />
        {failed && <span role="alert">Audio unavailable. Retry playback.</span>}
      </div>
      <div className="timer">
        {clock(time)} <span>/</span> {duration ? clock(duration) : "–:––"}
      </div>
      <button
        className="replay"
        disabled={!duration || failed}
        aria-label="Replay from start"
        title="Replay from start"
        onClick={() => play(true)}
      >
        <RotateCcw size={22} />
      </button>
    </div>
  );
}

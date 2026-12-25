import { ref, watch } from "vue";
import countdownUrl from "../assets/audio/countdown.mp3";
import dangerUrl from "../assets/audio/danger.mp3";
import goUrl from "../assets/audio/go.mp3";
import loseUrl from "../assets/audio/lose.mp3";
import matchUrl from "../assets/audio/match.mp3";
import popUrl from "../assets/audio/pop.mp3";
import swapUrl from "../assets/audio/swap.mp3";
import thudUrl from "../assets/audio/thud.mp3";
import titleUrl from "../assets/audio/title.mp3";
import winUrl from "../assets/audio/win.mp3";

const FILES = {
  title: titleUrl,
  match: matchUrl,
  danger: dangerUrl,
  swap: swapUrl,
  pop: popUrl,
  thud: thudUrl,
  countdown: countdownUrl,
  go: goUrl,
  win: winUrl,
  lose: loseUrl,
};

type FileName = keyof typeof FILES;
type LoopName = "title" | "match" | "danger";
type SoundName = Exclude<FileName, LoopName>;
type Music = "title" | "match";

/** The loops have this much extra audio at both ends; see `music/render.rb`. */
const LOOP_MARGIN_SECONDS = 0.25;
const LOOP_SECONDS: Record<LoopName, number> = {
  title: (16 * 4 * 60) / 112,
  match: (32 * 4 * 60) / 144,
  danger: (32 * 4 * 60) / 144,
};
const MUSIC_VOLUME = 0.55;
const FADE_SECONDS = 0.3;
const MUTED_KEY = "block-swap-muted";

type Player = {
  context: AudioContext;
  output: GainNode;
  buffers: Map<FileName, AudioBuffer>;
};
type Loop = { source: AudioBufferSourceNode; gain: GainNode };

export const isMuted = ref(localStorage.getItem(MUTED_KEY) === "true");

/** Missing until the first tap or key press, because browsers block it before. */
let player: Player | undefined;
/** A ref, so that a quick back and forth between screens changes nothing. */
const wantedMusic = ref<Music>();
let playingMusic: Music | undefined;
let loops: Partial<Record<LoopName, Loop>> = {};
let isInDanger = false;

/** Fades to other music, or to silence. Starts as soon as sound is allowed. */
export function playMusic(music: Music | undefined): void {
  wantedMusic.value = music;
}

/** Fades between the normal and the frantic version of the match music. */
export function setDanger(danger: boolean): void {
  if (danger === isInDanger) {
    return;
  }
  isInDanger = danger;
  fade(loops.match, danger ? 0 : 1);
  fade(loops.danger, danger ? 1 : 0);
}

export function playSound(name: SoundName, semitones = 0): void {
  const buffer = player?.buffers.get(name);
  // Sounds that were held back while paused would all play at once.
  if (!player || !buffer || player.context.state !== "running") {
    return;
  }
  const source = player.context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = 2 ** (semitones / 12);
  source.connect(player.output);
  source.start();
}

function updateMusic(): void {
  if (!player || wantedMusic.value === playingMusic) {
    return;
  }
  const names: LoopName[] =
    wantedMusic.value === "match"
      ? ["match", "danger"]
      : wantedMusic.value === "title"
        ? ["title"]
        : [];
  for (const loop of Object.values(loops)) {
    fade(loop, 0);
    loop.source.stop(player.context.currentTime + FADE_SECONDS);
  }
  loops = {};
  playingMusic = undefined;

  if (!names.every((name) => player?.buffers.has(name))) {
    // Tried again when the next file has loaded.
    return;
  }
  playingMusic = wantedMusic.value;
  // One shared start time keeps both versions of the match music in step.
  const startTime = player.context.currentTime + 0.05;
  for (const name of names) {
    const isAudible = name === "title" || (name === "danger") === isInDanger;
    loops[name] = startLoop(player, name, startTime, isAudible);
  }
}

function startLoop(
  { context, output, buffers }: Player,
  name: LoopName,
  startTime: number,
  isAudible: boolean,
): Loop {
  const gain = context.createGain();
  gain.gain.value = isAudible ? MUSIC_VOLUME : 0;
  gain.connect(output);
  const source = context.createBufferSource();
  source.buffer = buffers.get(name)!;
  source.loop = true;
  source.loopStart = LOOP_MARGIN_SECONDS;
  source.loopEnd = LOOP_MARGIN_SECONDS + LOOP_SECONDS[name];
  source.connect(gain);
  source.start(startTime, LOOP_MARGIN_SECONDS);
  return { source, gain };
}

function fade(loop: Loop | undefined, volume: number): void {
  if (!player || !loop) {
    return;
  }
  const { currentTime } = player.context;
  loop.gain.gain.cancelScheduledValues(currentTime);
  loop.gain.gain.setTargetAtTime(
    volume * MUSIC_VOLUME,
    currentTime,
    FADE_SECONDS / 4,
  );
}

function unlock(): void {
  player ??= createPlayer();
  if (player.context.state !== "running" && !document.hidden) {
    void player.context.resume();
  }
}

function createPlayer(): Player {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = isMuted.value ? 0 : 1;
  output.connect(context.destination);
  const created: Player = { context, output, buffers: new Map() };
  for (const name of Object.keys(FILES) as FileName[]) {
    void load(created, name);
  }
  return created;
}

async function load(
  { context, buffers }: Player,
  name: FileName,
): Promise<void> {
  const response = await fetch(FILES[name]);
  buffers.set(
    name,
    await context.decodeAudioData(await response.arrayBuffer()),
  );
  updateMusic();
}

// These are the events that every browser accepts as permission to play sound.
for (const event of ["pointerup", "keydown", "click"]) {
  addEventListener(event, unlock, { capture: true });
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    void player?.context.suspend();
  } else {
    void player?.context.resume();
  }
});

watch(wantedMusic, updateMusic);

watch(isMuted, (muted) => {
  localStorage.setItem(MUTED_KEY, String(muted));
  if (player) {
    player.output.gain.value = muted ? 0 : 1;
  }
});

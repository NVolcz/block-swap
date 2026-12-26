import { ref, watch } from "vue";

export const MAX_NAME_LENGTH = 12;

const NAME_KEY = "block-swap-name";
const DEFAULT_NAMES = [
  "Badger",
  "Bear",
  "Beaver",
  "Crow",
  "Deer",
  "Falcon",
  "Fox",
  "Frog",
  "Hare",
  "Hedgehog",
  "Lynx",
  "Mole",
  "Moose",
  "Otter",
  "Owl",
  "Puffin",
  "Salmon",
  "Seal",
  "Squirrel",
  "Wolf",
];

/** What the other players see. A random animal until the player changes it. */
export const playerName = ref(
  localStorage.getItem(NAME_KEY) ??
    DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)]!,
);

watch(playerName, (name) => localStorage.setItem(NAME_KEY, name));

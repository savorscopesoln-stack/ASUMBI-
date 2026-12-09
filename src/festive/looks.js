/* Festive themes (update 51): how each festivity looks: colours, the decoration that falls over the pages,
   and the artwork used on posters. Keyed by the festival id from the server (backend/utils/festive/catalogue.js).
   A custom celebration borrows one of these looks. */

const KENYA = { black: "#111111", red: "#BB0000", green: "#006600", white: "#FFFFFF" };

export const LOOKS = {
  christmas: {
    label: "Christmas", kicker: "Season's greetings", motif: "christmas", overlay: "snow",
    deep: "#0B3D2E", deep2: "#05231A", accent: "#C8102E", accent2: "#1E7A4E", gold: "#E9C46A", light: "#FFF8EC", ink: "#1C1917",
    particles: ["#FFFFFF", "#DCEBFA", "#C7DDF2"], banner: ["#0B3D2E", "#14573F"],
  },
  newyear: {
    label: "New Year", kicker: "Cheers to a new beginning", motif: "newyear", overlay: "fireworks",
    deep: "#0B1533", deep2: "#050A1C", accent: "#E85D75", accent2: "#4C6FFF", gold: "#F3C969", light: "#FFFBF0", ink: "#111827",
    particles: ["#F3C969", "#E85D75", "#8EA8FF", "#FFFFFF"], banner: ["#0B1533", "#22306A"],
  },
  "eid-fitr": {
    label: "Eid al-Fitr", kicker: "Idd-ul-Fitr", motif: "eid", overlay: "stars",
    deep: "#0E4D45", deep2: "#052E29", accent: "#2FA48F", accent2: "#7FC8B7", gold: "#D9B45A", light: "#FBF6E9", ink: "#10201D",
    particles: ["#E8C872", "#F6E7B4", "#FFFFFF"], banner: ["#0E4D45", "#17695E"],
  },
  "eid-adha": {
    label: "Eid al-Adha", kicker: "Idd-ul-Azha", motif: "eid", overlay: "stars",
    deep: "#123B5C", deep2: "#081F33", accent: "#3A8DB8", accent2: "#9CCBE3", gold: "#E2BE6A", light: "#F8F5EC", ink: "#0F1B26",
    particles: ["#E8C872", "#F6E7B4", "#FFFFFF"], banner: ["#123B5C", "#1D557F"],
  },
  easter: {
    label: "Easter", kicker: "He is risen", motif: "easter", overlay: "petals",
    deep: "#3D2266", deep2: "#21113A", accent: "#B79CE0", accent2: "#F2A7C3", gold: "#F2D27A", light: "#FFF9F2", ink: "#1F1530",
    particles: ["#F7C6D9", "#E5D4F7", "#FFF1C9"], banner: ["#3D2266", "#5A3591"],
  },
  labour: {
    label: "Labour Day", kicker: "1st May", motif: "labour", overlay: "confetti",
    deep: "#1E2A38", deep2: "#0F1620", accent: "#E4572E", accent2: "#2E86AB", gold: "#F4B942", light: "#FAF7F2", ink: "#111827",
    particles: ["#E4572E", "#F4B942", "#2E86AB", "#FFFFFF"], banner: ["#1E2A38", "#33465C"],
  },
  madaraka: {
    label: "Madaraka Day", kicker: "1st June · Self-rule", motif: "kenya", overlay: "flag",
    deep: "#0B3B1E", deep2: "#04200F", accent: KENYA.red, accent2: KENYA.green, gold: "#E3B341", light: "#FBFAF5", ink: "#111111",
    particles: [KENYA.black, KENYA.red, KENYA.green, "#FFFFFF"], banner: ["#0B3B1E", "#7A0A0A"], kenya: KENYA,
  },
  teachers: {
    label: "World Teachers' Day", kicker: "5th October", motif: "teachers", overlay: "confetti",
    deep: "#123A6B", deep2: "#081F3D", accent: "#FF7A59", accent2: "#3CB4E5", gold: "#FFC857", light: "#FAF8F3", ink: "#0F172A",
    particles: ["#FF7A59", "#FFC857", "#3CB4E5", "#FFFFFF"], banner: ["#123A6B", "#1E5596"],
  },
  mazingira: {
    label: "Mazingira Day", kicker: "10th October · Environment", motif: "mazingira", overlay: "leaves",
    deep: "#1F5130", deep2: "#0D2E19", accent: "#7BC043", accent2: "#3FA34D", gold: "#E8D27C", light: "#F4FAEE", ink: "#10230F",
    particles: ["#7BC043", "#3FA34D", "#A9D86E", "#D9C36A"], banner: ["#1F5130", "#2E7344"],
  },
  mashujaa: {
    label: "Mashujaa Day", kicker: "20th October · Heroes' Day", motif: "kenya", overlay: "flag",
    deep: "#141414", deep2: "#000000", accent: KENYA.red, accent2: KENYA.green, gold: "#E3B341", light: "#FBFAF5", ink: "#111111",
    particles: [KENYA.black, KENYA.red, KENYA.green, "#FFFFFF"], banner: ["#141414", "#8B0000"], kenya: KENYA,
  },
  diwali: {
    label: "Diwali", kicker: "Festival of lights", motif: "diwali", overlay: "lights",
    deep: "#4A0D3A", deep2: "#22051B", accent: "#FF8C1A", accent2: "#E83F7A", gold: "#FFC94D", light: "#FFF4E2", ink: "#2A0A1F",
    particles: ["#FFC94D", "#FF8C1A", "#FFE7A3"], banner: ["#4A0D3A", "#7A1A5C"],
  },
  jamhuri: {
    label: "Jamhuri Day", kicker: "12th December · Independence", motif: "kenya", overlay: "flag",
    deep: "#5A0808", deep2: "#2B0303", accent: KENYA.green, accent2: KENYA.red, gold: "#E3B341", light: "#FBFAF5", ink: "#111111",
    particles: [KENYA.black, KENYA.red, KENYA.green, "#FFFFFF"], banner: ["#5A0808", "#0B4D22"], kenya: KENYA,
  },
};

export const LOOK_IDS = Object.keys(LOOKS);
export const lookOf = (id) => LOOKS[id] || LOOKS.christmas;

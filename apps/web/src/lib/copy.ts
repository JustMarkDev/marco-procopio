import { notFound } from "next/navigation";

import { langs, links, type Lang } from "@/lib/content";
import type { SceneKey } from "@/lib/scenes";

export const asLang = (value: string): Lang =>
  langs.includes(value as Lang) ? (value as Lang) : notFound();

type Action = { text: string; href: string };
type SceneCopy = { line: string; toy: string; actions: Action[] };

const github = (repo: string) => `${links.github}/${repo}`;

export const copy = {
  en: {
    title: "Marco Procopio, Applied AI Developer",
    description:
      "Applied AI Developer in Milan. Apps, websites and tools built with coding agents and checked by tests.",
    write: "Write to me",
    cv: "Download the CV",
    scenes: {
      gecko: { line: "Applied AI Developer", toy: "A clay gecko in a cap. Tap it.", actions: [] },
      car: {
        line: "Car diagnostics in plain language",
        toy: "A clay gecko in a toy car. Tap it.",
        actions: [{ text: "Ask me for a demo", href: `${links.email}?subject=Mekko` }],
      },
      brace: {
        line: "Agent-native git hosting",
        toy: "Brace, a clay ember that wakes up and glows. Tap it.",
        actions: [
          { text: "Open the site", href: "https://cobaltforge.dev" },
          { text: "See the code", href: github("cobalt") },
        ],
      },
      note: {
        line: "Word-by-word lyrics over any player",
        toy: "A clay music note with words lighting up. Tap it.",
        actions: [
          { text: "Open the site", href: "https://music-companion-orcin.vercel.app" },
          { text: "See the code", href: github("music-companion") },
        ],
      },
      mask: {
        line: "The website of an actor, clown and performer",
        toy: "A clay theatre mask that laughs and cries. Tap it.",
        actions: [
          { text: "Open the site", href: "https://sergioprocopio.it" },
          { text: "See the code", href: github("sergio-procopio") },
        ],
      },
      drawer: {
        line: "Finds, sorts and emails contacts with AI",
        toy: "A clay filing cabinet that opens. Tap it.",
        actions: [{ text: "See the code", href: github("database-contatti") }],
      },
      island: {
        line: "Finds the best place to start on the map",
        toy: "A clay island with a map pin. Tap it.",
        actions: [{ text: "See the code", href: github("satisfactory-start-optimizer") }],
      },
    },
    end: {
      line: "I’m looking for a team to build AI products with",
      body: "Milan or remote. English C2. Ready now.",
      more: "What I listen to and watch",
    },
    me: {
      title: "Me",
      playing: "On repeat right now",
      lastPlayed: "Last played",
      films: "Favourite films",
      listening: "One of my most played",
      play: "Play the preview",
      pause: "Pause",
      previous: "Previous song",
      next: "Next song",
      back: "Back to the projects",
    },
  },
  it: {
    title: "Marco Procopio, sviluppatore AI applicata",
    description:
      "Sviluppatore AI applicata a Milano. App, siti e strumenti costruiti con agenti di programmazione e controllati dai test.",
    write: "Scrivimi",
    cv: "Scarica il CV",
    scenes: {
      gecko: {
        line: "Sviluppatore AI applicata",
        toy: "Un geco di plastilina col cappellino. Toccalo.",
        actions: [],
      },
      car: {
        line: "Diagnosi auto in parole semplici",
        toy: "Un geco di plastilina su una macchinina. Toccalo.",
        actions: [{ text: "Chiedimi una demo", href: `${links.email}?subject=Mekko` }],
      },
      brace: {
        line: "Git hosting agent-native",
        toy: "Brace, una brace di plastilina che si sveglia e si accende. Toccala.",
        actions: [
          { text: "Apri il sito", href: "https://cobaltforge.dev" },
          { text: "Guarda il codice", href: github("cobalt") },
        ],
      },
      note: {
        line: "Testi parola per parola, sopra ogni player",
        toy: "Una nota di plastilina con le parole che si accendono. Toccala.",
        actions: [
          { text: "Apri il sito", href: "https://music-companion-orcin.vercel.app" },
          { text: "Guarda il codice", href: github("music-companion") },
        ],
      },
      mask: {
        line: "Il sito di un attore, clown e performer",
        toy: "Una maschera di plastilina che ride e piange. Toccala.",
        actions: [
          { text: "Apri il sito", href: "https://sergioprocopio.it" },
          { text: "Guarda il codice", href: github("sergio-procopio") },
        ],
      },
      drawer: {
        line: "Trova contatti, li ordina e scrive le email con l’AI",
        toy: "Uno schedario di plastilina che si apre. Toccalo.",
        actions: [{ text: "Guarda il codice", href: github("database-contatti") }],
      },
      island: {
        line: "Trova il punto migliore dove iniziare sulla mappa",
        toy: "Un’isola di plastilina con un segnaposto. Toccala.",
        actions: [{ text: "Guarda il codice", href: github("satisfactory-start-optimizer") }],
      },
    },
    end: {
      line: "Cerco un team con cui creare prodotti AI",
      body: "Milano o da remoto. Inglese C2. Pronto da subito.",
      more: "Cosa ascolto e cosa guardo",
    },
    me: {
      title: "Io",
      playing: "In loop adesso",
      lastPlayed: "Ultimo ascolto",
      films: "Film preferiti",
      listening: "Tra i brani che ascolto di più",
      play: "Ascolta l’anteprima",
      pause: "Pausa",
      previous: "Brano precedente",
      next: "Brano successivo",
      back: "Torna ai progetti",
    },
  },
} satisfies Record<Lang, { scenes: Record<SceneKey, SceneCopy> } & Record<string, unknown>>;

export type Copy = (typeof copy)["en"];

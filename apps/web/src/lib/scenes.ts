import { links } from "@/lib/content";

export type SceneKey = "gecko" | "car" | "brace" | "note" | "mask" | "drawer" | "island";
export type Look = { back: string; ink: string; type: string };
export type Line = { em: number; words: [text: string, em: number][] };
type Scene = {
  key: SceneKey;
  look: Look;
  size: number;
  title: Line[];
  links: { site?: string; repo?: string; demo?: string };
};

export const scenes: Scene[] = [
  {
    key: "gecko",
    look: { back: "#74cdf4", ink: "#0c2a4a", type: "#ffffff" },
    size: 76,
    title: [
      {
        em: 6.9,
        words: [
          ["Marco", 2.81],
          ["Procopio", 3.93],
        ],
      },
    ],
    links: {},
  },
  {
    key: "car",
    look: { back: "#0fa65a", ink: "#04331b", type: "#eaffc2" },
    size: 75,
    title: [{ em: 2.99, words: [["Mekko", 2.99]] }],
    links: { demo: `${links.email}?subject=Mekko` },
  },
  {
    key: "brace",
    look: { back: "#1546e0", ink: "#ffffff", type: "#ffd98a" },
    size: 70,
    title: [{ em: 2.97, words: [["Cobalt", 2.97]] }],
    links: { site: "https://cobaltforge.dev", repo: `${links.github}/cobalt` },
  },
  {
    key: "note",
    look: { back: "#ffc91f", ink: "#33101f", type: "#33101f" },
    size: 78,
    title: [
      {
        em: 7.58,
        words: [
          ["Music", 2.57],
          ["Companion", 4.85],
        ],
      },
    ],
    links: {
      site: "https://music-companion-orcin.vercel.app",
      repo: `${links.github}/music-companion`,
    },
  },
  {
    key: "mask",
    look: { back: "#9ceac4", ink: "#082f22", type: "#0a7a55" },
    size: 74,
    title: [
      {
        em: 6.96,
        words: [
          ["Sergio", 2.88],
          ["Procopio", 3.93],
        ],
      },
    ],
    links: { site: "https://sergioprocopio.it", repo: `${links.github}/sergio-procopio` },
  },
  {
    key: "drawer",
    look: { back: "#ffafcb", ink: "#3a0a20", type: "#e5195f" },
    size: 78,
    title: [
      {
        em: 8.26,
        words: [
          ["Database", 4.23],
          ["Contatti", 3.88],
        ],
      },
    ],
    links: { repo: `${links.github}/database-contatti` },
  },
  {
    key: "island",
    look: { back: "#5a2be2", ink: "#ffffff", type: "#ffb7f1" },
    size: 68,
    title: [
      { em: 5.74, words: [["Satisfactory", 5.74]] },
      {
        em: 7.16,
        words: [
          ["Start", 2.57],
          ["Optimizer", 4.44],
        ],
      },
    ],
    links: { repo: `${links.github}/satisfactory-start-optimizer` },
  },
];

export const endLook: Look = { back: "#ffe9d2", ink: "#2a1208", type: "#ff5405" };

export const endTitle: Record<"en" | "it", Line[]> = {
  en: [
    {
      em: 4.32,
      words: [
        ["Let’s", 2.34],
        ["talk", 1.83],
      ],
    },
  ],
  it: [
    {
      em: 4.91,
      words: [["Parliamone", 4.91]],
    },
  ],
};

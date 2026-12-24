export const SITE_URL = "https://marco-procopio.vercel.app";

export type Lang = "en" | "it";
export const langs: Lang[] = ["en", "it"];

export const links = {
  email: "mailto:procopiomarco@protonmail.com",
  emailAddress: "procopiomarco@protonmail.com",
  github: "https://github.com/JustMarkDev",
  linkedin: "https://www.linkedin.com/in/justmark",
  x: "https://x.com/Just_Mark_2",
};

export const cvs: Record<Lang, string> = {
  en: "/Marco_Procopio_CV_EN.pdf",
  it: "/Marco_Procopio_CV_IT.pdf",
};

export const profiles = {
  lastfm: "JustMark03",
  trakt: "just-mark",
};

const screenshot = (slug: string) => ({ src: `/projects/${slug}.webp`, width: 2880, height: 1800 });

export const projects = {
  databaseContatti: { preview: screenshot("database-contatti") },
  musicCompanion: {
    href: "https://music-companion-orcin.vercel.app",
    preview: { live: "https://music-companion-orcin.vercel.app" },
  },
  sergioProcopio: {
    href: "https://sergioprocopio.it",
    preview: { live: "https://sergioprocopio.it" },
  },
  satisfactory: {
    href: `${links.github}/satisfactory-start-optimizer`,
    preview: screenshot("satisfactory-start-optimizer"),
  },
  oss: { href: "https://github.com/pulls?q=is%3Apr+is%3Amerged+author%3AJustMarkDev" },
};

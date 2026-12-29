(() => {
  const asked = new URLSearchParams(location.search).get("l");
  const it = asked ? asked === "it" : navigator.language.toLowerCase().startsWith("it");
  const t = (a, b) => (it ? a : b);
  const mail = "mailto:procopiomarco@protonmail.com";
  const cv = `../apps/web/public/Marco_Procopio_CV_${it ? "IT" : "EN"}.pdf`;
  const code = (name) => [t("Codice", "Code"), `https://github.com/JustMarkDev/${name}`];
  const site = (href) => [t("Apri il sito", "Open the site"), href];
  const film = (name, start) => ({
    film: `assets/film/${name}.mp4`,
    poster: `assets/film/${name}-film.webp`,
    start,
  });
  document.documentElement.lang = it ? "it" : "en";
  document.title = t(
    "Marco Procopio, sviluppatore full-stack a Milano",
    "Marco Procopio, full-stack developer in Milan",
  );
  window.TESTI = {
    it,
    watch: t("Guarda", "See it"),
    close: t("Chiudi", "Close"),
    scenes: [
      {
        key: "gecko",
        name: "Marco Procopio",
        look: ["#74cdf4", "#0c2a4a", "#ffffff"],
        size: "76vh",
        pitch: t(
          "Faccio app con gli agenti AI, tanti test e un po’ di carattere.",
          "I build apps with AI agents, lots of tests and a bit of character.",
        ),
        proof: t(
          "Sviluppatore <nobr>full-stack</nobr> junior, a Milano.",
          "Junior <nobr>full-stack</nobr> developer in Milan.",
        ),
        toy: t("Un geco di plastilina col cappellino. Toccalo.", "A clay gecko in a cap. Tap it."),
        links: [
          [t("Scrivimi", "Write to me"), mail],
          [t("Scarica il CV", "Download the CV"), cv],
          [it ? "English" : "Italiano", `?l=${it ? "en" : "it"}`, "quiet"],
        ],
      },
      {
        key: "car",
        name: "Mekko",
        look: ["#2a1fd6", "#ffffff", "#7fd4ff"],
        size: "75vh",
        pitch: t("La tua auto, spiegata da un geco.", "Your car, explained by a gecko."),
        proof: t(
          "65.536 codici errore possibili. Provati tutti.",
          "65,536 possible fault codes. All of them tested.",
        ),
        toy: t("Un geco su una macchinina", "A gecko in a toy car"),
        ...film("mekko", 9.5),
        links: [[t("Chiedimi una demo", "Ask me for a demo"), `${mail}?subject=Mekko`]],
      },
      {
        key: "note",
        name: "Music Companion",
        look: ["#ffc91f", "#33101f", "#33101f"],
        size: "78vh",
        pitch: t("I testi, sopra ogni canzone.", "Lyrics, over any song."),
        proof: t("Più di 230 test, su Windows e macOS.", "Over 230 tests, on Windows and macOS."),
        toy: t(
          "Una nota musicale con le parole che si accendono",
          "A music note with words lighting up",
        ),
        ...film("music", 0),
        links: [site("https://music-companion-orcin.vercel.app"), code("music-companion")],
      },
      {
        key: "mask",
        name: "Sergio Procopio",
        look: ["#9ceac4", "#082f22", "#0a7a55"],
        size: "74vh",
        pitch: t("Un attore che si aggiorna il sito da solo.", "An actor who edits his own site."),
        proof: t("PageSpeed: da 60 a 100.", "PageSpeed: from 60 to 100."),
        toy: t("Una maschera da teatro che ride e piange", "A theatre mask that laughs and cries"),
        ...film("sergio", 10),
        links: [site("https://sergioprocopio.it"), code("sergio-procopio")],
      },
      {
        key: "branch",
        name: "Cobalt",
        look: ["#ff7a1a", "#1b0d3d", "#fff0dc"],
        size: "71vh",
        pitch: t("Git per persone e agenti.", "Git for people and their agents."),
        proof: t(
          "Una modifica entra solo quando i controlli sono verdi.",
          "A change lands only when every check is green.",
        ),
        toy: t(
          "Un ramo di git che si unisce quando i controlli passano",
          "A git branch that merges when checks pass",
        ),
        ...film("cobalt", 2),
        links: [code("cobalt")],
      },
      {
        key: "drawer",
        name: "Database Contatti",
        look: ["#ffafcb", "#3a0a20", "#e5195f"],
        size: "80vh",
        pitch: t("335.000 contatti in un cassetto.", "335,000 contacts in one drawer."),
        proof: t("Più di 400 test automatici.", "More than 400 automated tests."),
        toy: t(
          "Uno schedario che trova il contatto giusto",
          "A filing cabinet that finds the right contact",
        ),
        still: "assets/film/contatti.webp",
        links: [code("database-contatti")],
      },
      {
        key: "island",
        name: "Satisfactory",
        look: ["#5a2be2", "#ffffff", "#ffb7f1"],
        size: "71vh",
        pitch: t(
          "Il punto migliore dove atterrare, in 16 ms.",
          "The best place to land, in 16 ms.",
        ),
        proof: t(
          "Per un gioco di fabbriche. Pesa 9.000 risorse.",
          "For a game about factories. It weighs 9,000 resources.",
        ),
        toy: t("Un’isola con un segnaposto", "An island with a map pin"),
        still: "assets/film/satisfactory.webp",
        links: [code("satisfactory-start-optimizer")],
      },
    ],
    end: {
      title: t("Mi prendi?", "Pick me"),
      pitch: t("Cerco una squadra che costruisce cose.", "I want a team that makes things."),
      body: t(
        "Milano o da remoto, da subito. Italiano madrelingua, inglese C2.",
        "Milan or remote, starting now. Italian native, English C2.",
      ),
      links: [
        [t("Scrivimi", "Write to me"), mail],
        [t("Scarica il CV", "Download the CV"), cv],
        ["GitHub", "https://github.com/JustMarkDev"],
        ["LinkedIn", "https://www.linkedin.com/in/justmark"],
      ],
    },
  };
})();

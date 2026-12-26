import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { Stage } from "@/components/stage/stage";
import { Title } from "@/components/title";
import { cvs, links } from "@/lib/content";
import { asLang, copy } from "@/lib/copy";
import { endLook, endTitle, scenes, type Look } from "@/lib/scenes";

const paint = ({ back, ink, type }: Look, size = 0) =>
  ({ "--back": back, "--ink": ink, "--type": type, "--size": size }) as CSSProperties;

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang);
  const t = copy[lang];
  const contact = [
    { text: t.write, href: links.email },
    { text: t.cv, href: cvs[lang] },
  ];

  return (
    <main className="stage">
      <Stage />
      {scenes.map(({ key, look, size, title, links: sceneLinks }, i) => {
        const { line, toy } = t.scenes[key];
        const actions = (["site", "repo", "demo"] as const).flatMap((kind) => {
          const href = sceneLinks[kind];
          return href ? [{ text: t.actions[kind], href }] : [];
        });
        return (
          <section key={key} className="scene" data-scene={key} style={paint(look, size)}>
            <div className="layer" data-layer>
              <Title as={i ? "h2" : "h1"} lines={title} />
              <button type="button" className="toy" data-toy aria-label={toy}>
                <Image src={`/clay/${key}.webp`} alt="" fill sizes="78vh" preload={i === 0} />
              </button>
              <div className="words">
                <p className="line">{line}</p>
                <div className="actions">
                  {(i ? actions : contact).map(({ text, href }) => (
                    <a key={href} href={href}>
                      {text}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );
      })}
      <section className="scene end" data-scene="end" style={paint(endLook)}>
        <div className="layer" data-layer>
          <Title as="h2" lines={endTitle[lang]} />
          <div className="words" data-words>
            <div>
              <p className="line">{t.end.line}</p>
              <p className="body">{t.end.body}</p>
            </div>
            <div className="actions">
              {contact.map(({ text, href }) => (
                <a key={href} href={href}>
                  {text}
                </a>
              ))}
              <a href={links.github}>GitHub</a>
              <a href={links.linkedin}>LinkedIn</a>
              <Link href="/me" className="quiet">
                {t.end.more}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

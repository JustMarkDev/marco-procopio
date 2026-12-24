import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";

import { Player } from "@/components/player";
import { asLang, copy } from "@/lib/copy";
import { getFilms } from "@/lib/favorites";
import { getNowPlaying } from "@/lib/lastfm";
import { getSongs } from "@/lib/music";

export const revalidate = 3600;
export const viewport: Viewport = { themeColor: "#ffc91f" };

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: copy[asLang((await params).lang)].me.title };
}

export default async function Page({ params }: Props) {
  const lang = asLang((await params).lang);
  const { me: t } = copy[lang];
  const [track, songs, films] = await Promise.all([getNowPlaying(), getSongs(), getFilms()]);

  return (
    <main className="me flex flex-col justify-between gap-14 px-[5vw] py-[4vh] md:px-[3.4vw]">
      <Link href="/" className="self-start font-bold underline decoration-2 underline-offset-4">
        {t.back}
      </Link>
      <Player lang={lang} t={t} songs={songs} initial={track} />
      {films.length > 0 && (
        <section aria-labelledby="films">
          <h2 id="films" className="text-[1.5em] leading-none font-extrabold tracking-tight">
            {t.films}
          </h2>
          <ul className="films mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-8">
            {films.map(({ title, href, image }) => (
              <li key={title}>
                <a href={href} className="block">
                  <span className="relative block aspect-2/3 overflow-hidden rounded-[22px] bg-[#33101f]/15">
                    {image && (
                      <Image src={image} alt="" fill sizes="(max-width: 640px) 44vw, 190px" />
                    )}
                  </span>
                  <span className="mt-3 block leading-tight font-bold">{title}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { OnRepeat } from "@/components/on-repeat";
import { asLang, copy } from "@/lib/copy";
import { getFilms } from "@/lib/favorites";
import { getNowPlaying } from "@/lib/lastfm";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: copy[asLang((await params).lang)].me.title };
}

export default async function Page({ params }: Props) {
  const lang = asLang((await params).lang);
  const { me: t } = copy[lang];
  const [track, films] = await Promise.all([getNowPlaying(), getFilms()]);

  return (
    <main className="me flex flex-col justify-between gap-14 px-[5vw] py-[4vh] md:px-[3.4vw]">
      <Link href="/" className="self-start font-bold underline decoration-2 underline-offset-4">
        {t.back}
      </Link>
      <OnRepeat lang={lang} t={t} initial={track} />
      {films.length > 0 && (
        <section aria-labelledby="films">
          <h2 id="films" className="text-[1.5em] leading-none font-extrabold tracking-tight">
            {t.films}
          </h2>
          <ul className="films mt-5 grid max-w-[760px] grid-cols-2 gap-5 sm:grid-cols-4">
            {films.slice(0, 4).map(({ title, meta, href, image }) => (
              <li key={title}>
                <a href={href} className="block">
                  <span className="relative block aspect-2/3 overflow-hidden rounded-[22px] bg-[#33101f]/15">
                    {image && <Image src={image} alt="" fill sizes="190px" />}
                  </span>
                  <span className="mt-3 block leading-tight font-bold">{title}</span>
                  <span className="mt-1 block leading-tight">
                    {t.rated} {meta}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

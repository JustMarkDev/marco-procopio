import { Fragment, type CSSProperties } from "react";

import type { Line } from "@/lib/scenes";

const em = (value: number) => ({ "--em": value }) as CSSProperties;

export function Title({ as: Tag, lines }: { as: "h1" | "h2"; lines: Line[] }) {
  return (
    <Tag className="title" data-title style={{ "--lines": lines.length } as CSSProperties}>
      {lines.map(({ em: wide, words }, i) => (
        <Fragment key={words[0]![0]}>
          {i > 0 && " "}
          <span className="title-line" style={em(wide)}>
            {words.map(([word, narrow], n) => (
              <Fragment key={word}>
                {n > 0 && " "}
                <span data-word className="title-word" style={em(narrow)}>
                  {word}
                </span>
              </Fragment>
            ))}
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}

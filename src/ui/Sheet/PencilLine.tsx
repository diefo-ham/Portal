import type { CSSProperties } from "react";
import { useT } from "../i18n";

export type PencilLineProps = { answered: number; total: number };

/**
 * Progress through the bank as one pencil line: it grows with every new
 * question answered, and the pencil rests where the line ends.
 */
export const PencilLine = ({ answered, total }: PencilLineProps) => {
  const t = useT();
  const share = total ? answered / total : 0;
  return (
    <div className="pencil-line">
      <p>
        {t("{answered} of {total} questions answered", { answered, total })}
      </p>
      <div
        className="pencil-track"
        aria-hidden="true"
        style={{ "--share": share } as CSSProperties}
      >
        <svg
          className="pencil-trace"
          viewBox="0 0 400 8"
          preserveAspectRatio="none"
        >
          <path d="M0 4.4C40 3 70 5.6 118 4.2S196 3.2 240 4.6S330 5.2 400 4" />
        </svg>
        <svg className="pencil" viewBox="0 0 168 40">
          <g transform="rotate(-9 3 34)">
            <path className="pencil-wood" d="M3 34L27 25.5V42.5Z" />
            <path className="pencil-lead" d="M3 34L10.5 31.3V36.7Z" />
            <path className="pencil-body" d="M27 25.5H134V42.5H27Z" />
            <path className="pencil-light" d="M27 25.5H134V30.5H27Z" />
            <path className="pencil-shade" d="M27 37.5H134V42.5H27Z" />
            <path className="pencil-band" d="M134 25H146V43H134Z" />
            <path className="pencil-ridge" d="M137.5 25V43M142.5 25V43" />
            <path
              className="pencil-rubber"
              d="M146 25.5H156Q163 25.5 163 34T156 42.5H146Z"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

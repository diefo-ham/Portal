import { useEffect, useRef } from "react";
import type { SheetMark } from "../../core/sheet";
import { drawMark, layout } from "./drawMarks";

export type MarksProps = {
  marks: readonly SheetMark[];
  /** Tallest the block may grow before the bubbles shrink. */
  height?: number;
  /** Draw today's marks in, as if the pencil had just made them. */
  arrive?: boolean;
};

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A block of bubbles. One canvas, however many questions: a bank of thousands
 * stays light. It is a picture only; the words beside it say the same.
 */
export const Marks = ({ marks, height = 62, arrive = false }: MarksProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const arrived = useRef(false);
  useEffect(() => {
    const element = canvas.current;
    // Neither exists where nothing is laid out (unit tests).
    if (!element || typeof ResizeObserver === "undefined") return;
    const context = element.getContext("2d");
    if (!context) return;
    let frame = 0;
    const paint = (progress: number) => {
      const width = element.clientWidth;
      if (!width) return;
      const { pitch, columns, rows } = layout(marks.length, width, height);
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      element.style.height = `${rows * pitch}px`;
      element.width = Math.round(width * ratio);
      element.height = Math.round(rows * pitch * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const css = getComputedStyle(element);
      const colours = {
        ink: css.getPropertyValue("--ink").trim(),
        line: css.getPropertyValue("--line-strong").trim(),
        missed: css.getPropertyValue("--incorrect").trim(),
      };
      marks.forEach((mark, i) =>
        drawMark(
          context,
          mark,
          ((i % columns) + 0.5) * pitch,
          (Math.floor(i / columns) + 0.5) * pitch,
          pitch,
          colours,
          mark.today ? progress : 1,
        ),
      );
    };
    // While marks are being drawn in, the next frame repaints anyway.
    let arriving = false;
    const draw = () => {
      if (!arriving) paint(1);
    };
    if (
      arrive &&
      !arrived.current &&
      marks.some((mark) => mark.today && mark.mark !== "open") &&
      !reduced()
    ) {
      arriving = true;
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / 700));
        paint(progress);
        if (progress < 1) frame = requestAnimationFrame(step);
        else {
          arriving = false;
          arrived.current = true;
        }
      };
      frame = requestAnimationFrame(step);
    }
    const resize = new ResizeObserver(draw);
    resize.observe(element.parentElement!);
    // A new theme, tint or test changes the root's attributes, not this element.
    const recolour = new MutationObserver(draw);
    recolour.observe(document.documentElement, { attributes: true });
    draw();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      recolour.disconnect();
    };
  }, [marks, height, arrive]);
  return <canvas ref={canvas} className="marks" aria-hidden="true" />;
};

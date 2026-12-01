"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { layoutWall } from "@/lib/wall-layout";

type WallImage = {
  src: string;
  width: number;
  height: number;
  full: string;
  fullWidth: number;
  fullHeight: number;
  alt: string;
  /** Text-heavy images span two columns so they read without opening. */
  wide?: boolean;
};

// Gap over a typical column width, per column count. Only used to pick
// the shorter column; the page positions everything with exact calc().
const GAP_RATIO_2 = 12 / 175;
const GAP_RATIO_3 = 12 / 365;

export function WallGallery({ images }: { images: readonly WallImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(null);
    lastFocus.current?.focus();
  }, []);

  const step = useCallback(
    (delta: number) =>
      setOpen((current) =>
        current === null
          ? null
          : (current + delta + images.length) % images.length,
      ),
    [images.length],
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, close, step]);

  const current = open === null ? null : images[open];

  const layout = useMemo(() => {
    const shapes = images.map((image) => ({
      ratio: image.height / image.width,
      wide: Boolean(image.wide),
    }));
    return {
      two: layoutWall(shapes, 2, GAP_RATIO_2),
      three: layoutWall(shapes, 3, GAP_RATIO_3),
    };
  }, [images]);

  return (
    <>
      <div className="wall-grid">
        <ul
          className="wall-layout"
          style={
            {
              "--ha2": layout.two.height.a,
              "--hk2": layout.two.height.k,
              "--ha3": layout.three.height.a,
              "--hk3": layout.three.height.k,
            } as CSSProperties
          }
        >
          {images.map((image, index) => {
            const two = layout.two.items[index];
            const three = layout.three.items[index];
            return (
              <li
                key={image.src}
                className="wall-item"
                style={
                  {
                    "--c2": two.col,
                    "--s2": two.span,
                    "--ta2": two.top.a,
                    "--tk2": two.top.k,
                    "--c3": three.col,
                    "--s3": three.span,
                    "--ta3": three.top.a,
                    "--tk3": three.top.k,
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  className="wall-open"
                  aria-label={`Open: ${image.alt}`}
                  onClick={(event) => {
                    lastFocus.current = event.currentTarget;
                    setOpen(index);
                  }}
                >
                  {/* Wide images load from the full file: the 700px thumb
                  is too soft for small text at two columns. */}
                  <Image
                    src={image.wide ? image.full : image.src}
                    alt={image.alt}
                    width={image.wide ? image.fullWidth : image.width}
                    height={image.wide ? image.fullHeight : image.height}
                    sizes={
                      image.wide
                        ? "(min-width: 1160px) 742px, (min-width: 560px) 66vw, 100vw"
                        : "(min-width: 1160px) 365px, (min-width: 560px) 33vw, 50vw"
                    }
                    priority={index < 3}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {current
        ? createPortal(
            <div
              className="wall-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label={current.alt}
              onClick={close}
            >
              <button
                ref={closeRef}
                type="button"
                className="wall-lightbox-close"
                aria-label="Close"
                onClick={close}
              >
                ×
              </button>
              <button
                type="button"
                className="wall-lightbox-nav wall-lightbox-prev"
                aria-label="Previous image"
                onClick={(event) => {
                  event.stopPropagation();
                  step(-1);
                }}
              >
                ‹
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={current.full}
                src={current.full}
                alt={current.alt}
                width={current.fullWidth}
                height={current.fullHeight}
                onClick={(event) => event.stopPropagation()}
              />
              <button
                type="button"
                className="wall-lightbox-nav wall-lightbox-next"
                aria-label="Next image"
                onClick={(event) => {
                  event.stopPropagation();
                  step(1);
                }}
              >
                ›
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

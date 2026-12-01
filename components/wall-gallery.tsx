"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";

type WallImage = {
  src: string;
  width: number;
  height: number;
  full: string;
  fullWidth: number;
  fullHeight: number;
  alt: string;
};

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

  return (
    <>
      <ul className="wall-grid">
        {images.map((image, index) => (
          <li key={image.src} className="wall-item">
            <button
              type="button"
              className="wall-open"
              aria-label={`Open: ${image.alt}`}
              onClick={(event) => {
                lastFocus.current = event.currentTarget;
                setOpen(index);
              }}
            >
              <Image
                src={image.src}
                alt={image.alt}
                width={image.width}
                height={image.height}
                sizes="(min-width: 1160px) 365px, (min-width: 560px) 33vw, 50vw"
                priority={index < 3}
              />
            </button>
          </li>
        ))}
      </ul>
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

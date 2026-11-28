import type { Metadata } from "next";
import Image from "next/image";
import { wallImages } from "@/lib/slow-and-steady";

export const metadata: Metadata = {
  title: "Slow and steady wins the race",
  description:
    "A wall of tweets, quotes and comics I come back to when I want to quit.",
};

export default function SlowAndSteadyPage() {
  return (
    <div className="wall-page">
      <p className="wall-crumb">slajuwomi/slow-and-steady-wins-the-race</p>
      <ul className="wall-grid">
        {wallImages.map((image, index) => (
          <li key={image.src} className="wall-item">
            <Image
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              sizes="(min-width: 1100px) 25vw, (min-width: 700px) 33vw, 50vw"
              priority={index < 4}
            />
          </li>
        ))}
      </ul>
      <section className="wall-blurb">
        <h1 className="page-title">Slow and steady wins the race</h1>
        <p>
          Most people never start, and most of the rest quit after a few
          failed attempts. These are the tweets, quotes and comics I keep
          close for the days I want to stop. Keep going, one small step at a
          time.
        </p>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import { WallGallery } from "@/components/wall-gallery";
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
      <WallGallery images={wallImages} />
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

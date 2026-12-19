import Link from "next/link";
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
      <Link href="/">← Home</Link>
      <p className="wall-crumb">slajuwomi/slow-and-steady-wins-the-race</p>
      <h1 className="sr-only">Slow and steady wins the race</h1>
      <WallGallery images={wallImages} />
    </div>
  );
}

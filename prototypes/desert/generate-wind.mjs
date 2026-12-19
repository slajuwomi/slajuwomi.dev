// Run from the repository root with bun prototypes/desert/generate-wind.mjs.
// Bun loads .env locally. Only the generated audio ships with the prototype.
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { writeFile } from "node:fs/promises";

const client = new ElevenLabsClient();
const audio = await client.textToSoundEffects.convert({
  text: "A single delicate, quick swish of desert wind lifting fine dry sand. Soft airy brush, subtle granular texture, immediate onset and gentle taper to silence. Isolated subtle interface sound, no music, no impact.",
  modelId: "eleven_text_to_sound_v3",
  durationSeconds: 0.65,
  promptInfluence: 0.6,
});
await writeFile(new URL("wind-source.mp3", import.meta.url), audio);

// Normalize the soft recording and taper the edges for repeated playback.
import { execFileSync } from "node:child_process";
execFileSync("ffmpeg", ["-y", "-i", "wind-source.mp3", "-af",
  "loudnorm=I=-22:TP=-3:LRA=7,afade=t=in:d=0.012,afade=t=out:st=0.49:d=0.15",
  "-ar", "44100", "-b:a", "128k", "../../public/sand.mp3"], { cwd: new URL(".", import.meta.url) });

// Run from the repository root with bun prototypes/desert/generate-wind.mjs.
// Append --storm to regenerate the page transition instead of the hover.
// Bun loads .env locally. Only the generated audio ships with the prototype.
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { writeFile } from "node:fs/promises";

const storm = process.argv.includes("--storm");
const source = storm ? "storm-source.mp3" : "wind-source.mp3";
const client = new ElevenLabsClient();
const audio = await client.textToSoundEffects.convert({
  text: storm
    ? "One short immersive cinematic desert sandstorm rushing past the listener. Immediate low airy swell, rough turbulent wind with fine granular sand rattling through it. Crescendo halfway through, then quickly recede to silence with a soft sandy hiss. Dry natural stereo field recording, no impact, no voices or music."
    : "A single delicate, quick swish of desert wind lifting fine dry sand. Soft airy brush, subtle granular texture, immediate onset and gentle taper to silence. Isolated subtle interface sound, no music, no impact.",
  modelId: "eleven_text_to_sound_v3",
  durationSeconds: storm ? 1.5 : 0.65,
  promptInfluence: 0.6,
});
await writeFile(new URL(source, import.meta.url), audio);

// Normalize the soft recording and taper the edges for repeated playback.
import { execFileSync } from "node:child_process";
execFileSync("ffmpeg", ["-y", "-i", source, "-af",
  storm ? "loudnorm=I=-21:TP=-3:LRA=7,afade=t=in:d=0.09,afade=t=out:st=1.12:d=0.36"
    : "loudnorm=I=-22:TP=-3:LRA=7,afade=t=in:d=0.012,afade=t=out:st=0.49:d=0.15",
  "-ar", "44100", "-b:a", "128k", storm ? "../../public/storm.mp3" : "../../public/sand.mp3"], { cwd: new URL(".", import.meta.url) });

// Lists the sound files in audio/ for the game, since a browser cannot list a folder itself.
// Runs every time the local server starts (play.cmd, npm start); `npm run audio` runs it alone.
// Before publishing to a static host (GitHub Pages), run it once and commit audio/manifest.json.
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const MUSIC = ['menu', 'deck', 'duel', 'advantage', 'disadvantage', 'win', 'lose'];
const EXT = /\.(wav|mp3|ogg|oga|m4a|aac|flac|webm)$/i;
const root = new URL('../audio/', import.meta.url);

async function files(sub) {
  try {
    return (await readdir(new URL(sub, root), { withFileTypes: true }))
      .filter((e) => e.isFile() && EXT.test(e.name))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  } catch { return []; }
}

// Returns the manifest, and writes it only if it changed.
export async function buildAudioManifest() {
  for (const dir of ['sfx/', ...MUSIC.map((m) => `music/${m}/`)]) await mkdir(new URL(dir, root), { recursive: true });
  const out = { sfx: {}, music: {} };
  // attack.wav, attack-2.wav and attack_3.ogg are all variations of "attack", picked at random.
  for (const f of await files('sfx/')) {
    const name = f.replace(EXT, '').replace(/[-_ ]\d+$/, '').toLowerCase();
    (out.sfx[name] ||= []).push(`audio/sfx/${encodeURIComponent(f)}`);
  }
  for (const m of MUSIC) {
    const list = await files(`music/${m}/`);
    if (list.length) out.music[m] = list.map((f) => `audio/music/${m}/${encodeURIComponent(f)}`);
  }
  const text = JSON.stringify(out, null, 2) + '\n';
  const file = new URL('manifest.json', root);
  const old = await readFile(file, 'utf8').catch(() => null);
  if (old !== text) await writeFile(file, text);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const m = await buildAudioManifest();
  const n = Object.values(m.sfx).reduce((a, l) => a + l.length, 0);
  console.log(`audio/manifest.json: ${n} sound effect file(s) for ${Object.keys(m.sfx).length} sound(s); music: ${MUSIC.map((k) => `${k} ${(m.music[k] || []).length}`).join(', ')}`);
}

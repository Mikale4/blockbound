// Lists the sound files in audio/ for the game, since a browser cannot list a folder itself.
// Runs every time the local server starts (play.cmd, npm start); `npm run audio` runs it alone.
// Before publishing to a static host (GitHub Pages), run it once and commit audio/manifest.json.
//
// audio/local/ has the same layout and its own manifest. It is for this computer only: it is
// git-ignored, the game reads it only when served from localhost, and the local server hands it
// only to this computer. Files there win over files of the same name in audio/.
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const MUSIC = ['menu', 'deck', 'duel', 'advantage', 'disadvantage', 'win', 'lose'];
const EXT = /\.(wav|mp3|ogg|oga|m4a|aac|flac|webm)$/i;
const root = new URL('../audio/', import.meta.url);
const localRoot = new URL('local/', root);

async function files(base, sub) {
  try {
    return (await readdir(new URL(sub, base), { withFileTypes: true }))
      .filter((e) => e.isFile() && EXT.test(e.name))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  } catch { return []; }
}

// The manifest for one folder; `prefix` is that folder's address from the page.
async function listFolder(base, prefix) {
  const out = { sfx: {}, music: {} };
  // attack.wav, attack-2.wav and attack_3.ogg are all variations of "attack", picked at random.
  for (const f of await files(base, 'sfx/')) {
    const name = f.replace(EXT, '').replace(/[-_ ]\d+$/, '').toLowerCase();
    (out.sfx[name] ||= []).push(`${prefix}sfx/${encodeURIComponent(f)}`);
  }
  for (const m of MUSIC) {
    const list = await files(base, `music/${m}/`);
    if (list.length) out.music[m] = list.map((f) => `${prefix}music/${m}/${encodeURIComponent(f)}`);
  }
  return out;
}

async function writeIfChanged(file, data) {
  const text = JSON.stringify(data, null, 2) + '\n';
  const old = await readFile(file, 'utf8').catch(() => null);
  if (old !== text) await writeFile(file, text);
}

// Returns { sfx, music, local }, writing each manifest only if it changed. `local` is null when
// there is no audio/local/ folder.
export async function buildAudioManifest() {
  for (const dir of ['sfx/', ...MUSIC.map((m) => `music/${m}/`)]) await mkdir(new URL(dir, root), { recursive: true });
  const out = await listFolder(root, 'audio/');
  await writeIfChanged(new URL('manifest.json', root), out);
  let local = null;
  if (await stat(localRoot).then((s) => s.isDirectory(), () => false)) {
    local = await listFolder(localRoot, 'audio/local/');
    await writeIfChanged(new URL('manifest.json', localRoot), local);
  }
  return { ...out, local };
}

function describe(m) {
  const n = Object.values(m.sfx).reduce((a, l) => a + l.length, 0);
  return `${n} sound effect file(s) for ${Object.keys(m.sfx).length} sound(s); music: ${MUSIC.map((k) => `${k} ${(m.music[k] || []).length}`).join(', ')}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const m = await buildAudioManifest();
  console.log(`audio/manifest.json: ${describe(m)}`);
  if (m.local) console.log(`audio/local/manifest.json (this computer only): ${describe(m.local)}`);
}

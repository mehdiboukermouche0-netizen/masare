// Fetch English transcripts for the new sources into transcripts/new/.
// Run from the temp folder that has youtube-transcript installed:
//   node "C:\...\bouke\scripts\fetch-new-transcripts.mjs"
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:/Users/AUVIGHA TECH/AppData/Local/Temp/opencode/ytt/package.json');
const { YoutubeTranscript } = require('youtube-transcript');

const root = 'C:/Users/AUVIGHA TECH/Desktop/bouke';
const src = JSON.parse(fs.readFileSync(path.join(root, 'transcripts', 'sources-new.json'), 'utf8'));
const outDir = path.join(root, 'transcripts', 'new');
fs.mkdirSync(outDir, { recursive: true });

const ids = [];
for (const p of src.playlists) for (const v of p.items) ids.push(v.id);
for (const v of src.videos) ids.push(v.id);
const unique = [...new Set(ids)];

const status = [];
let cursor = 0;
const CONCURRENCY = 3;

async function work() {
  while (cursor < unique.length) {
    const i = cursor++;
    const id = unique[i];
    const file = path.join(outDir, `${id}.txt`);
    if (fs.existsSync(file) && fs.statSync(file).size > 200) {
      status.push({ id, ok: true, cached: true, chars: fs.statSync(file).size });
      continue;
    }
    try {
      const t = await YoutubeTranscript.fetchTranscript(id, { lang: 'en' });
      const text = t.map(x => x.text.replace(/\s+/g, ' ').trim()).join('\n');
      fs.writeFileSync(file, text, 'utf8');
      status.push({ id, ok: true, chars: text.length, segments: t.length });
      console.log(`ok ${id} ${text.length}`);
    } catch (e) {
      status.push({ id, ok: false, error: String(e.message || e).slice(0, 160) });
      console.log(`ERR ${id} ${String(e.message || e).slice(0, 120)}`);
      await new Promise(r => setTimeout(r, 2500));
    }
    await new Promise(r => setTimeout(r, 400));
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, work));
fs.writeFileSync(path.join(root, 'transcripts', 'new-index.json'), JSON.stringify(status, null, 2), 'utf8');
console.log(`done ${status.filter(s => s.ok).length}/${status.length}`);

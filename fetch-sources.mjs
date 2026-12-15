// Fetch playlist + video metadata for the new sources.
// Usage: node scripts/fetch-sources.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rawDir = path.join(root, 'transcripts', 'raw');
fs.mkdirSync(rawDir, { recursive: true });

const playlists = [
  { key: 'pl1', id: 'PLJR61fXkAx134Wp5NgFSP5-nIruNRm033' },
  { key: 'pl2', id: 'PL9ooVrP1hQOH-nMMFeSG-DFwyATtUg4YA' },
  { key: 'pl3', id: 'PLos822zNwtUudRr9bQSadP5OfBFhFkP_g' }
];
const videos = [
  { key: 'v1', id: 'OC0nBt3nuDg' },
  { key: 'v2', id: 'Ch4Sl0POBhU' },
  { key: 'v3', id: 'StVqS0jD7Ls' }
];

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9'
};

async function get(url, file) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const text = await res.text();
  fs.writeFileSync(path.join(rawDir, file), text, 'utf8');
  return text;
}

function unquote(s) {
  try { return JSON.parse('"' + s + '"'); } catch { return s; }
}

function parsePlaylist(html) {
  const items = [];
  const seen = new Set();
  let idx = 0;
  const needle = '"lockupViewModel":';
  while ((idx = html.indexOf(needle, idx)) !== -1) {
    const chunk = html.slice(idx, idx + 7000);
    const vid = (chunk.match(/\/vi\/([\w-]{11})\//) || [])[1];
    const title = (chunk.match(/"lockupMetadataViewModel":\{"title":\{"content":"((?:[^"\\]|\\.)*)"/) || [])[1];
    const dur = (chunk.match(/"thumbnailBadgeViewModel":\{"text":"([\d:]+)"/) || [])[1];
    if (vid && title && !seen.has(vid)) {
      seen.add(vid);
      items.push({ id: vid, title: unquote(title), duration: dur || '' });
    }
    idx += needle.length;
  }
  const pageTitle = unquote((html.match(/<title>([^<]*)<\/title>/) || [])[1] || '')
    .replace(/\s*-\s*YouTube$/, '');
  return { title: pageTitle, items };
}

function parseVideo(html) {
  const pm = html.match(/"videoDetails":(\{.*?"isLiveContent":(?:true|false)\})/s);
  let title = '', seconds = 0, description = '', author = '';
  if (pm) {
    const vd = JSON.parse(pm[1]);
    title = vd.title || '';
    seconds = Number(vd.lengthSeconds || 0);
    description = vd.shortDescription || '';
    author = vd.author || '';
  }
  if (!title) title = unquote((html.match(/"title":"((?:[^"\\]|\\.)*)"/) || [])[1] || '');
  if (!seconds) seconds = Number((html.match(/"lengthSeconds":"(\d+)"/) || [])[1] || 0);
  if (!author) author = unquote((html.match(/"author":"((?:[^"\\]|\\.)*)"/) || [])[1] || '');
  const chapters = [];
  const re = /"macroMarkersListItemRenderer":\{"title":\{"simpleText":"((?:[^"\\]|\\.)*)"/g;
  let m;
  while ((m = re.exec(html))) chapters.push(unquote(m[1]));
  return { title, author, seconds, chapters, description };
}

const out = { playlists: [], videos: [] };

for (const p of playlists) {
  const html = await get(`https://www.youtube.com/playlist?list=${p.id}`, `${p.key}.html`);
  const parsed = parsePlaylist(html);
  out.playlists.push({ ...p, ...parsed });
  console.log(`playlist ${p.key}: ${parsed.title} -> ${parsed.items.length} videos`);
}

for (const v of videos) {
  const html = await get(`https://www.youtube.com/watch?v=${v.id}`, `${v.key}.html`);
  const parsed = parseVideo(html);
  out.videos.push({ ...v, ...parsed });
  console.log(`video ${v.key} ${v.id}: ${parsed.title} (${parsed.seconds}s, ${parsed.chapters.length} chapters)`);
}

fs.writeFileSync(path.join(root, 'transcripts', 'sources-new.json'), JSON.stringify(out, null, 2), 'utf8');
console.log('written transcripts/sources-new.json');

// Merge clean base courses + new partial files into complete clean courses.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
globalThis.window = {};
const dataDir = path.join(root, 'data');

function flatten(x, out = []) {
  if (Array.isArray(x)) x.forEach(v => flatten(v, out));
  else if (x && typeof x === 'object') out.push(x);
  return out;
}
function isComplete(l) {
  return l && l.id && l.title && l.videoId &&
    Array.isArray(l.sections) && l.sections.length >= 4 && l.sections.every(s => s && s.h && s.p) &&
    Array.isArray(l.terms) && l.terms.length >= 4 &&
    Array.isArray(l.summary) && l.summary.length >= 4 &&
    l.mind && Array.isArray(l.mind.b) && l.mind.b.length >= 4 &&
    Array.isArray(l.quiz) && l.quiz.length >= 1 && l.quiz.every(q => Array.isArray(q.o) && q.o.length === 4 && typeof q.a === 'number');
}

async function merge(id, baseFile, partials, outFile) {
  window.APP_COURSES = [];
  const files = [baseFile, ...partials];
  for (const f of files) {
    const p = path.join(dataDir, f + '.js');
    if (!fs.existsSync(p)) { console.log('missing', f); continue; }
    await import('file:///' + p.replace(/\\/g, '/') + `?x=${Math.random()}`);
  }
  const course = (window.APP_COURSES || []).find(c => c.id === id);
  const flat = flatten(course.lessons || []);
  const seen = new Set();
  const lessons = [];
  for (const l of flat) {
    if (!isComplete(l)) { console.log('incomplete skipped', id, l?.id || '(no id)', l?.title?.slice(0, 40) || ''); continue; }
    if (seen.has(l.id)) continue;
    seen.add(l.id);
    lessons.push(l);
  }
  lessons.sort((a, b) => {
    const na = Number(String(a.id).replace(/\D+/g, '')) || 0;
    const nb = Number(String(b.id).replace(/\D+/g, '')) || 0;
    return na - nb;
  });
  lessons.forEach((l, i) => { l.n = i + 1; });
  const out = `/* Merged complete lessons — ${id} (${lessons.length}) */\n(function () {\n  const COURSES = (window.APP_COURSES = window.APP_COURSES || []);\n  COURSES.push(${JSON.stringify({ ...course, lessons }, null, 1)});\n})();\n`;
  fs.writeFileSync(path.join(dataDir, outFile), out, 'utf8');
  console.log(`${outFile}: ${lessons.length} lessons`);
}

await merge('content', 'course-5', ['course-5c', 'course-5d', 'course-5e'], 'course-5.js');
await merge('digital', 'course-6', ['course-6c'], 'course-6.js');
await merge('analytics', 'course-7', ['course-7a2', 'course-7b2', 'course-7c', 'course-7d', 'course-7e', 'course-7f'], 'course-7.js');

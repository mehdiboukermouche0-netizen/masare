// Validate every data file and print a per-course report.
// Usage: node scripts/validate-data.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
globalThis.window = {};

const files = [
  'course-1a.js', 'course-1b.js', 'course-1c.js', 'course-2.js',
  'course-3.js', 'course-4.js',
  'course-5.js', 'course-6.js', 'course-7.js', 'course-8.js', 'course-9.js', 'course-10.js'
];

const missingFiles = [];
for (const f of files) {
  const p = path.join(root, 'data', f);
  if (!fs.existsSync(p)) { missingFiles.push(f); continue; }
  await import('file:///' + p.replace(/\\/g, '/'));
}

const courses = window.APP_COURSES || [];
const problems = [];
const seenCourse = new Set();
const seenLesson = new Set();
let total = 0;

for (const c of courses) {
  if (seenCourse.has(c.id)) problems.push(`duplicate course id: ${c.id}`);
  seenCourse.add(c.id);
  for (const key of ['id', 'title', 'short', 'color', 'icon', 'description', 'sourceUrl', 'lessons']) {
    if (!c[key]) problems.push(`${c.id}: missing ${key}`);
  }
  if (!Array.isArray(c.lessons) || !c.lessons.length) problems.push(`${c.id}: no lessons`);
  for (const l of c.lessons || []) {
    total++;
    const tag = `${c.id}/${l.id}`;
    if (seenLesson.has(tag)) problems.push(`duplicate lesson: ${tag}`);
    seenLesson.add(tag);
    for (const key of ['id', 'n', 'title', 'subtitle', 'videoId', 'duration', 'tags', 'objectives', 'intro', 'sections', 'terms', 'summary', 'mind', 'quiz']) {
      if (l[key] === undefined || l[key] === null || l[key] === '') problems.push(`${tag}: missing ${key}`);
    }
    if (!/^[\w-]{11}$/.test(l.videoId || '')) problems.push(`${tag}: bad videoId ${l.videoId}`);
    if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(l.duration || '')) problems.push(`${tag}: bad duration ${l.duration}`);
    if ((l.sections || []).length < 4) problems.push(`${tag}: sections ${l.sections?.length}`);
    for (const s of l.sections || []) {
      if (!s.h || !s.p) problems.push(`${tag}: section missing h/p`);
    }
    if ((l.terms || []).length < 4) problems.push(`${tag}: terms ${l.terms?.length}`);
    for (const t of l.terms || []) {
      if (!t.en || !t.ar || !t.d) problems.push(`${tag}: bad term ${JSON.stringify(t).slice(0, 60)}`);
    }
    if ((l.summary || []).length < 4) problems.push(`${tag}: summary ${l.summary?.length}`);
    if (!l.mind || !Array.isArray(l.mind.b) || l.mind.b.length < 4) problems.push(`${tag}: mind branches ${l.mind?.b?.length}`);
    for (const b of l.mind?.b || []) {
      if (!b.t || !Array.isArray(b.i) || b.i.length < 3) problems.push(`${tag}: bad mind branch ${JSON.stringify(b).slice(0, 60)}`);
    }
    for (const k of l.keyideas || []) {
      if (typeof k !== 'object' || !k.t || !k.d) problems.push(`${tag}: bad keyidea ${JSON.stringify(k).slice(0, 60)}`);
    }
    if (!Array.isArray(l.quiz) || l.quiz.length < 1) problems.push(`${tag}: quiz ${l.quiz?.length}`);
    for (const q of l.quiz || []) {
      if (!Array.isArray(q.o) || q.o.length !== 4) problems.push(`${tag}: quiz options ${q.o?.length}`);
      if (typeof q.a !== 'number' || q.a < 0 || q.a > 3) problems.push(`${tag}: quiz answer ${q.a}`);
      if (!q.e) problems.push(`${tag}: quiz explanation missing`);
    }
  }
  console.log(`${c.id.padEnd(10)} ${String(c.lessons.length).padStart(3)} lessons  ${c.title}`);
}

console.log(`\nTOTAL ${total} lessons in ${courses.length} courses`);
if (missingFiles.length) console.log(`missing files: ${missingFiles.join(', ')}`);
if (problems.length) {
  console.log(`\nPROBLEMS ${problems.length}`);
  for (const p of problems.slice(0, 80)) console.log(' - ' + p);
  process.exitCode = 1;
} else {
  console.log('All schema checks passed.');
}

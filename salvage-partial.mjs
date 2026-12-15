// Salvage complete lessons from partially generated files into clean course files.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
globalThis.window = {};

async function salvage(files, id, outFile, min = 1) {
  // reset
  window.APP_COURSES = [];
  for (const f of files) {
    const p = path.join(root, 'data', f + '.js');
    if (!fs.existsSync(p)) continue;
    await import('file:///' + p.replace(/\\/g, '/') + `?x=${Math.random()}`);
  }
  const course = (window.APP_COURSES || []).find(c => c.id === id);
  if (!course) { console.log('course not found', id); return; }
  const flat = [];
  const push = (x) => { if (Array.isArray(x)) x.forEach(push); else if (x && typeof x === 'object') flat.push(x); };
  (course.lessons || []).forEach(push);
  const complete = flat.filter(l =>
    l && l.id && l.title && l.videoId &&
    Array.isArray(l.sections) && l.sections.length >= 4 && l.sections.every(s => s && s.h && s.p) &&
    Array.isArray(l.terms) && l.terms.length >= 4 &&
    Array.isArray(l.summary) && l.summary.length >= 4 &&
    l.mind && Array.isArray(l.mind.b) && l.mind.b.length >= 4 &&
    Array.isArray(l.quiz) && l.quiz.length >= 4 && l.quiz.every(q => Array.isArray(q.o) && q.o.length === 4 && typeof q.a === 'number')
  );
  // dedupe by id
  const seen = new Set();
  const lessons = [];
  for (const l of complete) { if (seen.has(l.id)) continue; seen.add(l.id); lessons.push(l); }
  lessons.sort((a, b) => (a.n || 0) - (b.n || 0));
  lessons.forEach((l, i) => { l.n = i + 1; });
  const out = `/* Salvaged complete lessons — ${id} (${lessons.length}) */\n(function () {\n  const COURSES = (window.APP_COURSES = window.APP_COURSES || []);\n  const course = {\n    id: ${JSON.stringify(course.id)},\n    title: ${JSON.stringify(course.title)},\n    short: ${JSON.stringify(course.short || course.title)},\n    badge: ${JSON.stringify(course.badge || '')},\n    color: ${JSON.stringify(course.color || '#0f766e')},\n    icon: ${JSON.stringify(course.icon || 'i-book')},\n    description: ${JSON.stringify(course.description || '')},\n    source: ${JSON.stringify(course.source || '')},\n    sourceUrl: ${JSON.stringify(course.sourceUrl || '')},\n    tags: ${JSON.stringify(course.tags || [])},\n    outcomes: ${JSON.stringify(course.outcomes || [])},\n    lessons: ${JSON.stringify(lessons, null, 1)}\n  };\n  COURSES.push(course);\n})();\n`;
  fs.writeFileSync(path.join(root, 'data', outFile), out, 'utf8');
  console.log(`${outFile}: ${lessons.length} lessons (flattened ${flat.length}, complete ${complete.length})`);
}

await salvage(['course-5a', 'course-5b'], 'content', 'course-5.js');
await salvage(['course-6a', 'course-6b'], 'digital', 'course-6.js');
await salvage(['course-7a', 'course-7b'], 'analytics', 'course-7.js');

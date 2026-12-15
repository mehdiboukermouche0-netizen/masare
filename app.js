/* =========================================================
   مَسار — تطبيق تعليم التسويق العربي
   ========================================================= */
(function () {
  'use strict';

  const COURSES = (window.APP_COURSES || []).slice();
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const STORE_PROGRESS = 'masar.progress.v1';
  const STORE_THEME = 'masar.theme.v1';
  const STORE_NOTES = 'masar.notes.v1';
  const COURSE_COLORS = ['#0f766e', '#b45309', '#4f46e5', '#be123c', '#0369a1', '#7c3aed'];
  const PALETTE = ['#0f766e', '#d97706', '#4f46e5', '#e11d48', '#0284c7', '#7c3aed', '#15803d', '#c2410c'];

  const state = {
    progress: readJSON(STORE_PROGRESS, {}),
    notes: readJSON(STORE_NOTES, {}),
    theme: localStorage.getItem(STORE_THEME) || 'light',
    searchIndex: null,
    searchSel: 0,
    searchResults: []
  };

  /* ---------------- utils ---------------- */
  function readJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function stripTags(s) { return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function lessonKey(courseId, lessonId) { return courseId + '/' + lessonId; }
  function isDone(courseId, lessonId) { return !!state.progress[lessonKey(courseId, lessonId)]; }
  function totalLessons() { return COURSES.reduce((n, c) => n + c.lessons.length, 0); }
  function completedCount() {
    let n = 0;
    COURSES.forEach(c => c.lessons.forEach(l => { if (isDone(c.id, l.id)) n++; }));
    return n;
  }
  function courseDone(course) { return course.lessons.filter(l => isDone(course.id, l.id)).length; }
  function minutesOf(dur) {
    const p = String(dur || '').split(':').map(Number);
    if (p.length === 3) return p[0] * 60 + p[1] + p[2] / 60;
    if (p.length === 2) return p[0] + p[1] / 60;
    return 0;
  }
  function totalHours() {
    const m = COURSES.reduce((n, c) => n + c.lessons.reduce((x, l) => x + minutesOf(l.duration), 0), 0);
    return Math.round(m / 60);
  }
  function findCourse(id) { return COURSES.find(c => c.id === id); }
  function findLesson(courseId, lessonId) {
    const c = findCourse(courseId);
    if (!c) return null;
    return c.lessons.find(l => l.id === lessonId) || null;
  }
  function lessonContext(courseId, lessonId) {
    const c = findCourse(courseId);
    if (!c) return null;
    const i = c.lessons.findIndex(l => l.id === lessonId);
    if (i < 0) return null;
    return { course: c, lesson: c.lessons[i], index: i, prev: c.lessons[i - 1] || null, next: c.lessons[i + 1] || null };
  }
  function courseColor(course) { return course.color || COURSE_COLORS[COURSES.indexOf(course) % COURSE_COLORS.length]; }
  function totalChapters() {
    return COURSES.reduce((n, c) => n + c.lessons.reduce((x, l) => x + (l.chapters ? l.chapters.length : 0), 0), 0);
  }

  /* ---------------- theme ---------------- */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORE_THEME, state.theme);
    const btn = $('#themeBtn');
    if (btn) btn.setAttribute('aria-label', state.theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#070d18' : '#0f766e');
  }

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------------- progress UI ---------------- */
  function updateProgressUI() {
    const total = totalLessons();
    const done = completedCount();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const ring = $('#ringFg');
    const txt = $('#progressText');
    if (ring) ring.style.strokeDashoffset = String(94.25 - (94.25 * pct) / 100);
    if (txt) txt.textContent = pct + '%';
    const pill = $('#progressPill');
    if (pill) pill.title = `أنجزت ${done} من ${total} درسًا (${pct}%)`;
    $$('.lesson-link').forEach(a => {
      const k = a.dataset.key;
      a.classList.toggle('done', !!state.progress[k]);
      const num = a.querySelector('.num');
      if (num) num.innerHTML = state.progress[k] ? '<svg class="ic done" style="width:12px;height:12px"><use href="#i-check"/></svg>' : (a.dataset.n || '');
    });
    const sp = $('#sideProgressText');
    if (sp) sp.textContent = pct + '%';
    const spb = $('#sideProgressBar');
    if (spb) spb.style.width = pct + '%';
  }

  /* ---------------- sidebar ---------------- */
  function renderSidebar() {
    const nav = $('#sidebarNav');
    if (!nav) return;
    const hash = location.hash || '#/';
    const parts = parseHash(hash);
    const activeCourse = parts.name === 'lesson' || parts.name === 'course' ? parts.params[0] : null;
    const activeLesson = parts.name === 'lesson' ? parts.params[1] : null;

    let html = '';
    html += `<a class="nav-link ${hash === '#/' || hash === '' ? 'active' : ''}" href="#/"><svg class="ic"><use href="#i-home"/></svg> الرئيسية</a>`;
    html += `<a class="nav-link ${parts.name === 'map' ? 'active' : ''}" href="#/map"><svg class="ic"><use href="#i-map"/></svg> خريطة التعلّم</a>`;
    html += `<a class="nav-link ${parts.name === 'glossary' ? 'active' : ''}" href="#/glossary"><svg class="ic"><use href="#i-book"/></svg> قاموس المصطلحات</a>`;
    html += `<div class="nav-label">الدورات</div>`;

    COURSES.forEach(course => {
      const color = courseColor(course);
      const done = courseDone(course);
      const open = activeCourse === course.id || (!activeCourse && course.id === COURSES[0].id);
      html += `<div class="course-group ${open ? 'open' : ''}" data-course="${esc(course.id)}">
        <button class="course-toggle" aria-expanded="${open}">
          <span class="course-dot" style="background:${color};color:${color}"></span>
          <span class="course-toggle-text"><strong>${esc(course.short || course.title)}</strong><small>${done} / ${course.lessons.length} درسًا</small></span>
          <svg class="ic chev"><use href="#i-arrow"/></svg>
        </button>
        <div class="lesson-links">`;
      course.lessons.forEach((lesson, i) => {
        const active = activeCourse === course.id && activeLesson === lesson.id;
        html += `<a class="lesson-link ${active ? 'active' : ''} ${isDone(course.id, lesson.id) ? 'done' : ''}" data-key="${esc(lessonKey(course.id, lesson.id))}" data-n="${i + 1}" href="#/lesson/${encodeURIComponent(course.id)}/${encodeURIComponent(lesson.id)}"><span class="num">${i + 1}</span><span>${esc(lesson.title)}</span></a>`;
      });
      html += `</div></div>`;
    });

    html += `<div class="nav-label">أخرى</div>`;
    html += `<a class="nav-link ${parts.name === 'method' ? 'active' : ''}" href="#/method"><svg class="ic"><use href="#i-spark"/></svg> منهجية الدراسة</a>`;
    html += `<a class="nav-link ${parts.name === 'about' ? 'active' : ''}" href="#/about"><svg class="ic"><use href="#i-target"/></svg> عن التطبيق والمصادر</a>`;
    nav.innerHTML = html;

    $$('.course-toggle', nav).forEach(btn => {
      btn.addEventListener('click', () => {
        const group = btn.closest('.course-group');
        const isOpen = group.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(isOpen));
      });
    });
  }

  /* ---------------- router ---------------- */
  function parseHash(hash) {
    const clean = (hash || '').replace(/^#\/?/, '');
    const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
    if (!parts.length) return { name: 'home', params: [] };
    return { name: parts[0], params: parts.slice(1) };
  }

  function navigate() {
    const parsed = parseHash(location.hash);
    renderSidebar();
    const main = $('#main');
    if (!main) return;
    let html = '';
    if (parsed.name === 'home') html = viewHome();
    else if (parsed.name === 'course') html = viewCourse(parsed.params[0]);
    else if (parsed.name === 'lesson') html = viewLesson(parsed.params[0], parsed.params[1]);
    else if (parsed.name === 'map') html = viewMap();
    else if (parsed.name === 'glossary') html = viewGlossary();
    else if (parsed.name === 'method') html = viewMethod();
    else if (parsed.name === 'about') html = viewAbout();
    else html = `<div class="empty"><h1>الصفحة غير موجودة</h1><p><a class="text-link" href="#/">العودة إلى الرئيسية</a></p></div>`;
    main.innerHTML = html;
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
    closeSidebar();
    updateProgressUI();
    bindView(parsed);
    document.title = pageTitle(parsed) + ' | مَسار';
  }

  function pageTitle(parsed) {
    if (parsed.name === 'lesson') {
      const ctx = lessonContext(parsed.params[0], parsed.params[1]);
      if (ctx) return ctx.lesson.title;
    }
    if (parsed.name === 'course') {
      const c = findCourse(parsed.params[0]);
      if (c) return c.short || c.title;
    }
    const map = { home: 'الرئيسية', map: 'خريطة التعلّم', glossary: 'قاموس المصطلحات', method: 'منهجية الدراسة', about: 'عن التطبيق' };
    return map[parsed.name] || 'مَسار';
  }

  /* ---------------- home ---------------- */
  function viewHome() {
    const total = totalLessons();
    const done = completedCount();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const hours = totalHours();
    const first = COURSES[0];
    const nextLesson = nextUnfinished();
    const startHref = nextLesson ? `#/lesson/${nextLesson.course.id}/${nextLesson.lesson.id}` : (first ? `#/course/${first.id}` : '#/map');

    let cards = '';
    COURSES.forEach((c, i) => {
      const color = courseColor(c);
      const cd = courseDone(c);
      const cpct = Math.round((cd / c.lessons.length) * 100);
      cards += `<a class="course-card reveal ${i ? 'reveal-' + Math.min(i + 1, 3) : ''}" href="#/course/${encodeURIComponent(c.id)}" style="--cc:${color}">
        <div class="course-card-top">
          <span class="course-icon"><svg class="ic"><use href="#${c.icon || 'i-layers'}"/></svg></span>
          <span class="course-badge">${esc(c.badge || (c.lessons.length + ' درسًا'))}</span>
        </div>
        <h3>${esc(c.title)}</h3>
        <p>${esc(c.description)}</p>
        <div class="course-meta">${(c.tags || []).slice(0, 3).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>
        <div class="course-card-foot">
          <div class="course-progress"><span>${cd} من ${c.lessons.length} · ${cpct}%</span><div class="course-progress-bar"><i style="width:${cpct}%"></i></div></div>
          <span class="course-go"><svg class="ic"><use href="#i-arrow"/></svg></span>
        </div>
      </a>`;
    });

    return `<div class="main-inner">
      <section class="hero reveal">
        <div class="hero-grid">
          <div>
            <span class="eyebrow"><svg class="ic"><use href="#i-spark"/></svg> منهج تسويق كامل بالعربية</span>
            <h1>افهم التسويق <em>من الفكرة إلى القرار</em>، لا من الشرائح فقط.</h1>
            <p>${COURSES.length} دورات، ${total} درسًا، وملخصات وخرائط ذهنية واختبارات — أُعيد بناؤها بالعربية من المحاضرات والدورات المرفقة، لتفهم المبادئ وتطبّقها على منتجات وأسواق حقيقية.</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="${startHref}"><svg class="ic"><use href="#i-play"/></svg> ${done ? 'أكمل من حيث توقفت' : 'ابدأ الدرس الأول'}</a>
              <a class="btn btn-ghost" href="#/map"><svg class="ic"><use href="#i-map"/></svg> خريطة التعلّم الكاملة</a>
            </div>
            <div class="hero-stats">
              <div class="hero-stat"><strong>${total}</strong><span>درسًا مشروحًا</span></div>
              <div class="hero-stat"><strong>${hours}</strong><span>ساعة من المحتوى الأصلي</span></div>
              <div class="hero-stat"><strong>${COURSES.length}</strong><span>دورات مترابطة</span></div>
              <div class="hero-stat"><strong>${pct}%</strong><span>تقدّمك الحالي</span></div>
            </div>
          </div>
          <div class="hero-visual" aria-hidden="true">
            <div class="orbit">
              <div class="orbit-core">تسويق</div>
              <span class="orbit-node n1">قيمة</span>
              <span class="orbit-node n2">تجزئة</span>
              <span class="orbit-node n3">سعر</span>
              <span class="orbit-node n4">تواصل</span>
            </div>
          </div>
        </div>
      </section>

      <div class="section-head">
        <div><h2>كل الدورات</h2><p>ابدأ بالأساسيات، ثم المختبر التطبيقي، ثم تخصّص في المحتوى أو التسويق الرقمي أو التحليلات، وأكمل بمهارات الكتابة والعلامة الشخصية والبيع.</p></div>
        <a class="text-link" href="#/map">خريطة التعلّم <svg class="ic"><use href="#i-arrow"/></svg></a>
      </div>
      <div class="course-grid">${cards}</div>

      <div class="home-split">
        <section class="panel">
          <h3>مسارك المقترح</h3>
          <p class="panel-sub">أربع خطوات مرتبة؛ لا تنتقل قبل أن تستطيع شرح الخطوة السابقة بجملتك.</p>
          <div class="path-list">
            ${pathItem(1, 'أساسيات التسويق', 'المفاهيم، البيئة، التجزئة، المزيج التسويقي', pct > 0, pct === 0)}
            ${pathItem(2, 'محاضرات تطبيقية', 'قرارات، محاكاة، حالات، وأخلاقيات', false, false)}
            ${pathItem(3, 'التخصص', 'المحتوى، التسويق الرقمي، وتحليلات التسويق', false, false)}
            ${pathItem(4, 'المهارات المتقدمة', 'الكتابة، العلامة الشخصية، والبيع', false, false)}
          </div>
        </section>

        <section class="quote-card">
          <svg class="ic"><use href="#i-spark"/></svg>
          <blockquote>«التسويق ليس فن إقناع الناس بشراء ما لا يحتاجونه، بل فن فهم ما يحتاجونه وتقديمه بطريقة تستحق ثقتهم.»</blockquote>
          <cite>فكرة محورية تتكرر في المحاضرات: القيمة قبل البيع.</cite>
          <div class="mini-map" id="miniMap"></div>
        </section>
      </div>

      <div class="section-head">
        <div><h2>ماذا يغطي المنهج؟</h2><p>خمسة محاور تظهر في كل درس، وكل محور يُبنى عليه في الدرس التالي.</p></div>
      </div>
      <div class="method-grid">
        ${topicCard('i-target', 'فهم السوق', 'الحاجة والرغبة والطلب، سلوك المستهلك، المشتري الصناعي، والبيئة التسويقية.')}
        ${topicCard('i-grid', 'الاستراتيجية', 'الرؤية والرسالة، SWOT، محفظة الأعمال BCG، وأهداف التسويق ومؤشراته.')}
        ${topicCard('i-layers', 'التموضع والمزيج', 'التجزئة والاستهداف والتموضع، ثم المنتج والسعر والتوزيع والترويج.')}
        ${topicCard('i-quiz', 'القياس والاختبار', 'هامش المساهمة، التعادل، مرونة السعر، CPM، وقياس أثر الإعلان.')}
      </div>

      <footer class="footer">
        <span>مَسار — محتوى تعليمي عربي مستقل. جميع الحقوق للمحاضرين الأصليين.</span>
        <span><a href="#/about">المصادر والاستخدام العادل</a></span>
      </footer>
    </div>`;
  }

  function pathItem(n, title, sub, done, active) {
    return `<div class="path-item ${done ? 'done' : ''} ${active ? 'active' : ''}">
      <span class="path-step">${done ? '<svg class="ic" style="width:13px;height:13px"><use href="#i-check"/></svg>' : n}</span>
      <div class="path-body"><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
    </div>`;
  }
  function topicCard(icon, title, body) {
    return `<div class="method-card"><div class="n" style="background:var(--surface-2);color:var(--primary)"><svg class="ic" style="width:16px;height:16px"><use href="#${icon}"/></svg></div><h3>${esc(title)}</h3><p>${esc(body)}</p></div>`;
  }

  function nextUnfinished() {
    for (const c of COURSES) {
      for (const l of c.lessons) {
        if (!isDone(c.id, l.id)) return { course: c, lesson: l };
      }
    }
    return null;
  }

  /* ---------------- course ---------------- */
  function viewCourse(courseId) {
    const course = findCourse(courseId);
    if (!course) return `<div class="empty"><h1>الدورة غير موجودة</h1><p><a class="text-link" href="#/">الرئيسية</a></p></div>`;
    const color = courseColor(course);
    const done = courseDone(course);
    const pct = Math.round((done / course.lessons.length) * 100);
    const hours = Math.round(course.lessons.reduce((n, l) => n + minutesOf(l.duration), 0) / 60);

    const lessons = course.lessons.map((l, i) => {
      const d = isDone(course.id, l.id);
      return `<a class="lesson-row ${d ? 'done' : ''}" href="#/lesson/${encodeURIComponent(course.id)}/${encodeURIComponent(l.id)}">
        <span class="lnum">${d ? '<svg class="ic" style="width:15px;height:15px"><use href="#i-check"/></svg>' : i + 1}</span>
        <span class="lesson-row-body"><strong>${esc(l.title)}</strong><span>${esc(l.subtitle || '')}</span></span>
        <span class="pill"><svg class="ic"><use href="#i-clock"/></svg>${esc(l.duration || '')}</span>
        <span class="go"><svg class="ic"><use href="#i-arrow"/></svg></span>
      </a>`;
    }).join('');

    return `<div class="main-inner" style="--cc:${color}">
      ${breadcrumb([['#/', 'الرئيسية'], [null, course.short || course.title]])}
      <section class="course-hero">
        <span class="eyebrow"><svg class="ic"><use href="#${course.icon || 'i-layers'}"/></svg> ${esc(course.badge || 'دورة')}</span>
        <h1>${esc(course.title)}</h1>
        <p>${esc(course.description)}</p>
        <div class="hero-stats">
          <div class="hero-stat"><strong>${course.lessons.length}</strong><span>درسًا</span></div>
          <div class="hero-stat"><strong>${hours}</strong><span>ساعة تقريبًا</span></div>
          <div class="hero-stat"><strong>${pct}%</strong><span>أنجزت ${done}</span></div>
        </div>
      </section>

      <div class="section-head"><div><h2>ماذا ستتقن؟</h2><p>نتائج عملية يمكنك ملاحظتها في أي منتج أو حملة حولك.</p></div></div>
      <div class="panel">
        <div class="outcome-grid">${(course.outcomes || []).map(o => `<div class="outcome"><svg class="ic"><use href="#i-check"/></svg><span>${esc(o)}</span></div>`).join('')}</div>
      </div>

      <div class="section-head"><div><h2>الدروس</h2><p>${course.lessons.length} درسًا — كل درس يبني على سابقه.</p></div><span class="pill">${done} / ${course.lessons.length} مكتمل</span></div>
      <div class="lesson-list">${lessons}</div>

      <div class="section-head"><div><h2>خريطة الدورة</h2><p>نظرة شاملة قبل أن تبدأ، ثم عُد إليها بعد كل درس.</p></div><button class="btn btn-ghost btn-sm" id="courseMapBtn"><svg class="ic"><use href="#i-expand"/></svg> ملء الشاشة</button></div>
      <div class="map-wrap"><div class="map-canvas" id="courseMap"></div></div>

      <footer class="footer"><span>${esc(course.source || '')}</span><a href="${esc(course.sourceUrl || '#/about')}" target="_blank" rel="noopener">المصدر الأصلي</a></footer>
    </div>`;
  }

  /* ---------------- lesson ---------------- */
  function viewLesson(courseId, lessonId) {
    const ctx = lessonContext(courseId, lessonId);
    if (!ctx) return `<div class="empty"><h1>الدرس غير موجود</h1><p><a class="text-link" href="#/">العودة إلى الرئيسية</a></p></div>`;
    const { course, lesson, prev, next, index } = ctx;
    const color = courseColor(course);
    const done = isDone(course.id, lesson.id);
    const notes = state.notes[lessonKey(course.id, lesson.id)] || '';

    const tabs = [
      ['content', 'الشرح', 'i-book'],
      ['summary', 'الملخص', 'i-spark'],
      ['mind', 'الخريطة الذهنية', 'i-map'],
      ['quiz', 'اختبر نفسك', 'i-quiz']
    ];
    if (lesson.chapters && lesson.chapters.length) tabs.push(['chapters', 'الفصول', 'i-layers']);

    return `<div class="main-inner" style="--cc:${color}">
      ${breadcrumb([['#/', 'الرئيسية'], ['#/course/' + encodeURIComponent(course.id), course.short || course.title], [null, 'الدرس ' + (index + 1)]])}

      <header class="lesson-head">
        <div class="lesson-kicker">
          <span class="eyebrow" style="--primary:${color};color:${color};background:color-mix(in srgb, ${color} 12%, transparent)">الدرس ${index + 1} من ${course.lessons.length}</span>
          <span class="pill"><svg class="ic"><use href="#i-clock"/></svg>${esc(lesson.duration || '')}</span>
          ${done ? '<span class="pill" style="color:var(--success);background:color-mix(in srgb,var(--success) 12%,transparent)"><svg class="ic"><use href="#i-check"/></svg>مكتمل</span>' : ''}
        </div>
        <h1>${esc(lesson.title)}</h1>
        <p class="sub">${esc(lesson.subtitle || '')}</p>
        <div class="lesson-meta">${(lesson.tags || []).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>
      </header>

      <div class="lesson-layout">
        <div class="lesson-main">
          <div class="tabs" role="tablist" aria-label="أقسام الدرس">
            ${tabs.map((t, i) => `<button class="tab ${i === 0 ? 'active' : ''}" role="tab" aria-selected="${i === 0}" data-tab="${t[0]}"><svg class="ic"><use href="#${t[2]}"/></svg>${t[1]}</button>`).join('')}
          </div>

          <div class="tab-panel active" data-panel="content">
            <article class="prose">
              <p class="lead">${lesson.intro || ''}</p>
              <div class="objectives">
                ${(lesson.objectives || []).map(o => `<div class="objective"><svg class="ic"><use href="#i-check"/></svg><span>${esc(o)}</span></div>`).join('')}
              </div>
              ${(lesson.sections || []).map((s, i) => `
                <h2 id="sec-${i + 1}">${esc(s.h)}</h2>
                <p>${s.p || ''}</p>
                ${s.list ? `<ul>${s.list.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
                ${s.example ? `<div class="example"><strong>مثال تطبيقي</strong>${s.example}</div>` : ''}
                ${s.tip ? `<div class="callout"><svg class="ic"><use href="#i-spark"/></svg><div><strong>خلاصة عملية:</strong> ${s.tip}</div></div>` : ''}
              `).join('')}
              ${(lesson.terms && lesson.terms.length) ? `<h2>مصطلحات أساسية</h2><div class="terms">${lesson.terms.map(t => `<div class="term"><span class="en">${esc(t.en)}</span><strong>${esc(t.ar)}</strong><p>${esc(t.d)}</p></div>`).join('')}</div>` : ''}
            </article>
          </div>

          <div class="tab-panel" data-panel="summary">
            <div class="summary-wrap">
              <div class="summary-card">
                <h3><svg class="ic"><use href="#i-spark"/></svg> الملخص في سبع نقاط</h3>
                <ul class="summary-list">${(lesson.summary || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
              </div>
              <div class="summary-card">
                <h3><svg class="ic"><use href="#i-target"/></svg> الأفكار التي يجب أن تبقى</h3>
                <div class="keyidea">
                  ${(lesson.keyideas || (lesson.summary || []).slice(0, 3).map(x => ({ t: 'فكرة', d: x }))).map(k => `<div><b>${esc(k.t)}</b>${esc(k.d)}</div>`).join('')}
                </div>
              </div>
              ${lesson.chapters && lesson.chapters.length ? `<div class="summary-card"><h3><svg class="ic"><use href="#i-layers"/></svg> خريطة الفصول</h3><ul class="summary-list">${lesson.chapters.map(c => `<li><strong>${esc(c.t || c)}:</strong> ${esc(c.d || '')}</li>`).join('')}</ul></div>` : ''}
            </div>
          </div>

          <div class="tab-panel" data-panel="mind">
            <div class="map-wrap">
              <div class="map-toolbar">
                <button class="icon-btn" data-zoom="in" aria-label="تكبير"><svg class="ic"><use href="#i-plus"/></svg></button>
                <button class="icon-btn" data-zoom="out" aria-label="تصغير"><svg class="ic"><use href="#i-minus"/></svg></button>
                <button class="icon-btn" data-zoom="reset" aria-label="إعادة الضبط"><svg class="ic"><use href="#i-reset"/></svg></button>
                <span class="spacer"></span>
                <span class="map-hint">اسحب للتنقل · عجلة الفأرة للتكبير</span>
                <button class="icon-btn" data-map-export aria-label="تنزيل الخريطة"><svg class="ic"><use href="#i-download"/></svg></button>
                <button class="icon-btn" data-map-full aria-label="ملء الشاشة"><svg class="ic"><use href="#i-expand"/></svg></button>
              </div>
              <div class="map-canvas" id="lessonMap"></div>
            </div>
            <div class="callout" style="margin-top:16px"><svg class="ic"><use href="#i-note"/></svg><div><strong>تمرين:</strong> أغلق الخريطة، ارسمها على ورقة من الذاكرة، ثم افتحها وقارن. الفجوات التي ستلاحظها هي أول ما يجب أن تراجعه.</div></div>
          </div>

          <div class="tab-panel" data-panel="quiz">
            <div class="quiz-wrap" id="quizWrap">
              ${(lesson.quiz || []).map((q, qi) => `<div class="quiz-card" data-q="${qi}">
                <div class="quiz-q"><span class="qn">${qi + 1}</span><span>${esc(q.q)}</span></div>
                <div class="quiz-options">${q.o.map((o, oi) => `<button class="quiz-opt" data-opt="${oi}"><span class="mark">${String.fromCharCode(1571 + oi)}</span><span>${esc(o)}</span></button>`).join('')}</div>
                <div class="quiz-explain">${esc(q.e || '')}</div>
              </div>`).join('')}
              <div class="quiz-score" id="quizScore" hidden><div class="big">0/0</div><div><strong>نتيجتك</strong><br><small>أعد المحاولة أو راجع الملخص قبل الانتقال.</small></div></div>
            </div>
          </div>

          ${lesson.chapters && lesson.chapters.length ? `<div class="tab-panel" data-panel="chapters">
            <div class="chapter-list">${lesson.chapters.map((c, ci) => `<div class="chapter-item">
              <button class="chapter-btn"><span class="chapter-num">${ci + 1}</span><strong>${esc(c.t || c)}</strong><svg class="ic chev"><use href="#i-arrow"/></svg></button>
              <div class="chapter-body">${esc(c.d || '')}</div>
            </div>`).join('')}</div>
          </div>` : ''}

          <div class="lesson-actions">
            <button class="btn btn-primary complete-btn ${done ? 'done' : ''}" id="completeBtn">
              <svg class="ic"><use href="#i-check"/></svg> ${done ? 'تم إنجاز الدرس' : 'علّم الدرس كمكتمل'}
            </button>
            <button class="btn btn-ghost" id="printBtn"><svg class="ic"><use href="#i-print"/></svg> طباعة / PDF</button>
            <span class="spacer"></span>
            <span class="muted" style="font-size:11px">الدرس ${index + 1} / ${course.lessons.length}</span>
          </div>

          <nav class="lesson-nav" aria-label="التنقل بين الدروس">
            ${prev ? `<a href="#/lesson/${encodeURIComponent(course.id)}/${encodeURIComponent(prev.id)}"><svg class="ic"><use href="#i-arrow-left"/></svg><span><small>السابق</small><strong>${esc(prev.title)}</strong></span></a>` : '<span></span>'}
            ${next ? `<a class="next" href="#/lesson/${encodeURIComponent(course.id)}/${encodeURIComponent(next.id)}"><span><small>التالي</small><strong>${esc(next.title)}</strong></span><svg class="ic"><use href="#i-arrow"/></svg></a>` : '<span></span>'}
          </nav>
        </div>

        <aside class="lesson-side">
          <div class="video-card">
            <div class="video-frame" id="videoFrame">
              <div class="poster" data-video="${esc(lesson.videoId)}" style="background-image:linear-gradient(140deg, ${color}, #0b1220)">
                <span class="play-btn"><svg class="ic"><use href="#i-play"/></svg></span>
              </div>
            </div>
            <div class="video-info">
              <svg class="ic"><use href="#i-play"/></svg>
              <span>المحاضرة الأصلية · ${esc(lesson.duration || '')}</span>
              <a href="https://www.youtube.com/watch?v=${esc(lesson.videoId)}" target="_blank" rel="noopener">YouTube ↗</a>
            </div>
          </div>

          <div class="side-card">
            <h4><svg class="ic"><use href="#i-grid"/></svg> محتويات الدرس</h4>
            <div class="toc">
              ${(lesson.sections || []).map((s, i) => `<a href="#sec-${i + 1}" data-toc="${i + 1}">${esc(s.h)}</a>`).join('')}
              ${(lesson.terms && lesson.terms.length) ? '<a href="#terms" data-toc="terms">مصطلحات أساسية</a>' : ''}
            </div>
          </div>

          <div class="side-card">
            <h4><svg class="ic"><use href="#i-note"/></svg> ملاحظاتي</h4>
            <textarea id="notesBox" placeholder="اكتب هنا خلاصة بجملتك، أو سؤالًا عائدًا إليه لاحقًا…" style="width:100%;min-height:92px;margin-top:9px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);padding:10px;font-size:11.5px;line-height:1.7;resize:vertical;outline:none">${esc(notes)}</textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><small class="muted" style="font-size:9.5px">تُحفظ محليًا في متصفحك</small><button class="text-link" id="saveNotes" style="font-size:10px">حفظ</button></div>
          </div>

          <div class="side-card">
            <h4><svg class="ic"><use href="#i-layers"/></svg> تقدّم الدورة</h4>
            <div class="side-progress">
              <div class="bar"><i id="courseBar" style="width:${Math.round((courseDone(course) / course.lessons.length) * 100)}%"></i></div>
              <small><span id="sideProgressText">${Math.round((completedCount() / totalLessons()) * 100)}%</span><span>${courseDone(course)} / ${course.lessons.length}</span></small>
            </div>
          </div>
        </aside>
      </div>

      <footer class="footer"><span>${esc(course.source || '')}</span><a href="${esc(course.sourceUrl || '#/about')}" target="_blank" rel="noopener">المصدر الأصلي</a></footer>
    </div>`;
  }

  function breadcrumb(items) {
    return `<nav class="breadcrumb" aria-label="مسار التنقل">${items.map((it, i) => {
      const sep = i ? '<svg class="ic"><use href="#i-arrow"/></svg>' : '';
      return sep + (it[0] ? `<a href="${it[0]}">${esc(it[1])}</a>` : `<span>${esc(it[1])}</span>`);
    }).join('')}</nav>`;
  }

  /* ---------------- map page ---------------- */
  function viewMap() {
    const total = totalLessons();
    const done = completedCount();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const hours = totalHours();
    const nextLesson = nextUnfinished();
    const startHref = nextLesson ? `#/lesson/${nextLesson.course.id}/${nextLesson.lesson.id}` : (COURSES[0] ? `#/lesson/${COURSES[0].id}/${COURSES[0].lessons[0].id}` : '#/');
    let offset = 0;

    return `<div class="main-inner">
      <header class="learn-hero">
        <div class="learn-hero-copy">
          <span class="eyebrow"><svg class="ic"><use href="#i-map"/></svg> خريطة واحدة · ${total} فيديو</span>
          <h1>خريطة التعلّم الكاملة</h1>
          <p>جمعت الدروس المتاحة الـ${total} في مسار واحد: ${COURSES.length} مراحل متتابعة، تبدأ من أساسيات التسويق، ثم المختبر التطبيقي، ثم تخصصات المحتوى والتسويق الرقمي والتحليلات، وتنتهي بمهارات الكتابة والعلامة الشخصية والبيع. اضغط أي محطة لتبدأ الدرس، وتابع تقدّمك عليها مباشرة.</p>
          <div class="learn-stats">
            <div><strong>${total}</strong><span>فيديو</span></div>
            <div><strong>${COURSES.length}</strong><span>مراحل</span></div>
            <div><strong>${hours}</strong><span>ساعة تقريبًا</span></div>
            <div><strong>${done}</strong><span>مكتمل</span></div>
          </div>
        </div>
        <div class="learn-progress-card">
          <span class="learn-progress-label">تقدّمك على الخريطة</span>
          <div class="learn-progress-num">${pct}<small>%</small></div>
          <div class="learn-progress-bar"><i style="width:${pct}%"></i></div>
          <p>${done} من ${total} فيديو مكتمل</p>
          <a class="btn btn-primary" href="${startHref}"><svg class="ic"><use href="#${done ? 'i-play' : 'i-arrow'}"/></svg> ${done ? 'تابع من حيث توقفت' : 'ابدأ أول فيديو'}</a>
        </div>
      </header>

      <div class="journey-head">
        <div><h2>المسار الكامل</h2><p>الخط الرأسي هو مسارك؛ كل محطة فيديو يمكن فتحه مباشرة.</p></div>
        <span class="pill">${COURSES.length} مراحل · ${total} محطة</span>
      </div>

      <div class="journey">
        ${COURSES.map((c, ci) => {
          const color = courseColor(c);
          const cd = courseDone(c);
          const base = offset;
          offset += c.lessons.length;
          const label = c.lessons.length === 1 ? 'فيديو واحد' : c.lessons.length + ' فيديو';
          return `<section class="journey-stage" style="--cc:${color}">
            <div class="stage-rail" aria-hidden="true"><span class="stage-dot">${ci + 1}</span></div>
            <div class="stage-card">
              <header class="stage-head">
                <span class="stage-icon"><svg class="ic"><use href="#${c.icon || 'i-layers'}"/></svg></span>
                <div class="stage-copy">
                  <span class="stage-kicker">المرحلة ${ci + 1} · ${label}</span>
                  <h2>${esc(c.short || c.title)}</h2>
                  <p>${esc(c.description)}</p>
                </div>
                <div class="stage-side">
                  <span class="stage-count">${cd}<small>/${c.lessons.length}</small></span>
                  <a class="stage-open" href="#/course/${encodeURIComponent(c.id)}">فتح الدورة <svg class="ic"><use href="#i-arrow"/></svg></a>
                </div>
              </header>
              <div class="stage-lessons ${c.lessons.length > 3 ? 'two-col' : ''}">
                ${c.lessons.map((l, li) => {
                  const d = isDone(c.id, l.id);
                  const num = String(base + li + 1).padStart(2, '0');
                  const tag = (l.tags || [])[0];
                  return `<a class="lm-node ${d ? 'is-done' : ''} ${li >= 12 ? 'lm-extra' : ''}" href="#/lesson/${encodeURIComponent(c.id)}/${encodeURIComponent(l.id)}" style="--cc:${color}" title="${esc(l.subtitle || l.title)}">
                    <span class="lm-num">${d ? '<svg class="ic"><use href="#i-check"/></svg>' : num}</span>
                    <span class="lm-copy">
                      <strong>${esc(l.title)}</strong>
                      <small><span>${esc(l.duration || '')}</span>${tag ? `<span>${esc(tag)}</span>` : ''}</small>
                    </span>
                    <span class="lm-go"><svg class="ic"><use href="#i-play"/></svg></span>
                  </a>`;
                }).join('')}
                ${c.lessons.length > 12 ? `<button class="stage-more" data-stage-more>عرض كل المحطات (${c.lessons.length}) <svg class="ic"><use href="#i-arrow"/></svg></button>` : ''}
              </div>
            </div>
          </section>`;
        }).join('')}
      </div>

      <div class="section-head" style="margin-top:36px">
        <div><h2>ملحق: خريطة المفاهيم</h2><p>الصورة الكلية للمنهج بعيون ذهنية: أربعة فروع كبرى تجمع المفاهيم المتكررة في كل مرحلة.</p></div>
      </div>
      <div class="map-wrap">
        <div class="map-toolbar">
          <button class="icon-btn" data-zoom="in" aria-label="تكبير"><svg class="ic"><use href="#i-plus"/></svg></button>
          <button class="icon-btn" data-zoom="out" aria-label="تصغير"><svg class="ic"><use href="#i-minus"/></svg></button>
          <button class="icon-btn" data-zoom="reset" aria-label="إعادة الضبط"><svg class="ic"><use href="#i-reset"/></svg></button>
          <span class="spacer"></span>
          <span class="map-hint">اسحب للتنقل · عجلة الفأرة للتكبير</span>
          <button class="icon-btn" data-map-export aria-label="تنزيل الخريطة"><svg class="ic"><use href="#i-download"/></svg></button>
          <button class="icon-btn" data-map-full aria-label="ملء الشاشة"><svg class="ic"><use href="#i-expand"/></svg></button>
        </div>
        <div class="map-canvas" id="fullMap"></div>
        <div class="map-legend">${COURSES.map(c => `<span><i style="background:${courseColor(c)}"></i>${esc(c.short || c.title)}</span>`).join('')}</div>
      </div>

      <footer class="footer"><span>خريطة التعلّم تجمع ${total} فيديو في ${COURSES.length} مراحل، وتُبنى من عناوين الدروس ومفاهيمها الأساسية.</span><a href="#/glossary">قاموس المصطلحات</a></footer>
    </div>`;
  }

  /* ---------------- glossary ---------------- */
  let glossaryFilter = 'all';
  function collectGlossary() {
    const seen = new Map();
    COURSES.forEach(c => c.lessons.forEach(l => (l.terms || []).forEach(t => {
      const key = String(t.en || t.ar).toLowerCase();
      if (!seen.has(key)) seen.set(key, { ...t, course: c.short || c.title, courseId: c.id });
    })));
    return Array.from(seen.values()).sort((a, b) => String(a.en).localeCompare(String(b.en)));
  }
  function viewGlossary() {
    const items = collectGlossary();
    const courses = Array.from(new Set(items.map(i => i.courseId)));
    const filtered = glossaryFilter === 'all' ? items : items.filter(i => i.courseId === glossaryFilter);
    return `<div class="main-inner">
      <div class="page-head">
        <span class="eyebrow"><svg class="ic"><use href="#i-book"/></svg> ${items.length} مصطلحًا</span>
        <h1>قاموس التسويق</h1>
        <p>المصطلحات كما تظهر في المحاضرات، مع تعريف عربي قصير يربطها بالسياق. استخدمه كمرجع سريع أثناء القراءة.</p>
      </div>
      <div class="glossary-filter">
        <button class="filter-btn ${glossaryFilter === 'all' ? 'active' : ''}" data-filter="all">الكل (${items.length})</button>
        ${courses.map(id => { const c = findCourse(id); return c ? `<button class="filter-btn ${glossaryFilter === id ? 'active' : ''}" data-filter="${esc(id)}">${esc(c.short || c.title)}</button>` : ''; }).join('')}
      </div>
      <div class="glossary-grid" id="glossaryGrid">
        ${filtered.map(t => `<div class="glossary-item"><span class="en">${esc(t.en)}</span><strong>${esc(t.ar)}</strong><p>${esc(t.d)}</p><small>${esc(t.course)}</small></div>`).join('')}
      </div>
      <footer class="footer"><span>${filtered.length} مصطلحًا معروضًا</span><a href="#/map">خريطة التعلّم</a></footer>
    </div>`;
  }

  /* ---------------- method ---------------- */
  function viewMethod() {
    return `<div class="main-inner">
      <div class="page-head">
        <span class="eyebrow"><svg class="ic"><use href="#i-spark"/></svg> كيف تستفيد أكثر؟</span>
        <h1>منهجية دراسة مبنية على الفهم لا الحفظ</h1>
        <p>كل درس هنا مصمم ليُقرأ، يُلخّص، يُرسم، ثم يُختبر. هذه الدورة ليست للاستهلاك السريع؛ إنها للبناء التدريجي للحدس التسويقي.</p>
      </div>
      <div class="method-grid">
        ${methodStep(1, 'اقرأ الشرح أولًا دون توقف', 'مرّ على النص كاملًا حتى لو لم تفهم كل تفصيل. الهدف هو بناء الخريطة الذهنية العامة قبل التفاصيل.')}
        ${methodStep(2, 'اكتب الملخص بجملتك', 'أغلق الملخص الرسمي، واكتب سبع نقاط من ذاكرتك. المقارنة تكشف الفجوات أسرع من إعادة القراءة.')}
        ${methodStep(3, 'ارسم الخريطة من الذاكرة', 'ارسم الجذر والفروع الرئيسية فقط، ثم أضف التفاصيل. الخريطة ليست زينة؛ إنها اختبار للبنية.')}
        ${methodStep(4, 'اختبر نفسك ثم اشرح لغيرك', 'الاختبار يكشف الحدس الخاطئ، والشرح لشخص آخر يكشف الفهم السطحي. إن لم تستطع الشرح ببساطة، فلم تفهم بعد.')}
        ${methodStep(5, 'طبّق على علامة تعرفها', 'خذ منتجًا تستخدمه يوميًا، ومرّ على مفاهيم الدرس: من العميل؟ ما القيمة؟ كيف سعّروا؟ أين يوزعون؟')}
        ${methodStep(6, 'راجع بتباعد', 'راجع ملخص الدرس بعد يوم، ثم بعد أسبوع، ثم بعد شهر. المراجعة القصيرة المتكررة أفضل من جلسة طويلة واحدة.')}
      </div>
      <div class="about-card">
        <h2>كيف يعمل التطبيق؟</h2>
        <p>كل درس مرتبط بمحاضرة أصلية على يوتيوب. الشرح والملخص والخريطة والاختبار مواد عربية أُعدّت خصيصًا لتغطية أفكار المحاضرة، وليست نسخة حرفية من النص المنطوق. زر «المحاضرة الأصلية» يفتح الفيديو في يوتيوب لمن يريد المتابعة بصوت المحاضر.</p>
        <ul>
          <li>التقدّم والملاحظات يُحفظان محليًا في متصفحك فقط.</li>
          <li>يمكنك طباعة أي درس إلى PDF من زر الطباعة.</li>
          <li>الخرائط الذهنية قابلة للسحب والتكبير والتنزيل.</li>
          <li>استخدم البحث (Ctrl+K) للوصول السريع إلى أي مفهوم.</li>
        </ul>
      </div>
      <div class="about-card">
        <h2>قبل أن تبدأ</h2>
        <p>لا تحاول إنهاء دورة كاملة في جلسة واحدة. ادرس درسًا واحدًا، ثم توقف واكتب ثلاث جمل: ماذا تعلمت؟ ما الذي لم أفهمه؟ وكيف أطبقه على مثال أعرفه؟ هذه العادة الصغيرة تصنع فرقًا أكبر من مشاهدة عشر ساعات متتالية.</p>
      </div>
      <footer class="footer"><a href="#/">العودة للرئيسية</a></footer>
    </div>`;
  }
  function methodStep(n, t, d) {
    return `<div class="method-card"><div class="n">${n}</div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`;
  }

  /* ---------------- about ---------------- */
  function viewAbout() {
    const sources = COURSES.map(c => `<li><strong>${esc(c.title)}</strong> — ${esc(c.source || '')} · <a href="${esc(c.sourceUrl)}" target="_blank" rel="noopener" style="color:var(--primary)">الرابط</a></li>`).join('');
    return `<div class="main-inner">
      <div class="page-head">
        <span class="eyebrow"><svg class="ic"><use href="#i-target"/></svg> الشفافية أولًا</span>
        <h1>عن «مَسار»</h1>
        <p>منصة عربية مستقلة لتعلّم أساسيات التسويق، بُنيت حول محاضرات تعليمية متاحة علنًا، وأُعيد شرحها وتلخيصها بالعربية في صياغة أصلية.</p>
      </div>
      <div class="about-card">
        <h2>ما هذا التطبيق؟</h2>
        <p>«مَسار» يجمع ${totalLessons()} درسًا في ${COURSES.length} دورات، مع ملخصات وخرائط ذهنية واختبارات وقاموس مصطلحات. الهدف هو تحويل محتوى محاضرات طويلة إلى مسار دراسة عربي منظم وقابل للتطبيق.</p>
        <p style="margin-top:10px">كل درس يقابل فيديو واحدًا من المصادر. الفيديوهات الطويلة (6–11 ساعة) عُرضت كدرس واحد غني مع قائمة فصول تفصيلية، وقوائم التشغيل قُسّمت درسًا لكل فيديو، حتى يبقى الربط بين الدرس ومصدره الأصلي واضحًا.</p>
      </div>
      <div class="about-card">
        <h2>المصادر</h2>
        <ul>${sources}</ul>
        <p style="margin-top:12px">جميع المحاضرات ملك لأصحابها. هذا التطبيق لا يعيد نشر الفيديو، بل يضمّن مشغل يوتيوب الرسمي وروابط المصدر. الشرح العربي هنا محتوى تعليمي مستقل (تلخيص وإعادة صياغة)، وليس تفريغًا حرفيًا للمحاضرات.</p>
      </div>
      <div class="about-card">
        <h2>حقوق الاستخدام</h2>
        <p>يُستخدم المحتوى لأغراض تعليمية شخصية. لا يجوز إعادة نشر نصوص المحاضرات الأصلية أو بيع هذا التطبيق دون إذن. إذا كنت أحد المؤلفين وتريد تعديل الإسناد أو إزالة رابط، فتواصل معنا.</p>
      </div>
      <div class="about-card">
        <h2>ملاحظة تقنية</h2>
        <p>يعمل التطبيق بلا خادم: كل البيانات في ملفات ثابتة، والتقدّم والملاحظات في التخزين المحلي للمتصفح. يتطلب اتصالًا بالإنترنت لتحميل الخطوط وتشغيل فيديوهات يوتيوب فقط.</p>
      </div>
      <footer class="footer"><span>الإصدار 1.0 · ${new Date().getFullYear()}</span><a href="#/method">منهجية الدراسة</a></footer>
    </div>`;
  }

  /* ---------------- bind view ---------------- */
  function bindView(parsed) {
    if (parsed.name === 'home') bindHome();
    if (parsed.name === 'course') bindCourse(parsed.params[0]);
    if (parsed.name === 'lesson') bindLesson(parsed.params[0], parsed.params[1]);
    if (parsed.name === 'map') bindMapPage();
    if (parsed.name === 'glossary') bindGlossary();
  }

  function bindHome() {
    const mini = $('#miniMap');
    if (mini) {
      drawMiniMap(mini);
    }
  }

  function bindCourse(courseId) {
    const course = findCourse(courseId);
    if (!course) return;
    const host = $('#courseMap');
    if (host) {
      const data = courseMindMap(course);
      renderMindMap(host, data, { compact: true });
      const btn = $('#courseMapBtn');
      if (btn) btn.addEventListener('click', () => toggleFullscreen(host.closest('.map-wrap')));
    }
  }

  function bindLesson(courseId, lessonId) {
    const ctx = lessonContext(courseId, lessonId);
    if (!ctx) return;
    const { course, lesson } = ctx;

    // tabs
    const tabs = $$('.tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', String(t === tab)); });
      $$('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === tab.dataset.tab));
      if (tab.dataset.tab === 'mind' && !$('#lessonMap').dataset.rendered) {
        renderMindMap($('#lessonMap'), lessonMindMap(lesson, course), {});
        $('#lessonMap').dataset.rendered = '1';
        bindMapControls($('#lessonMap').closest('.map-wrap'));
      }
      if (tab.dataset.tab === 'quiz') bindQuiz(lesson);
      if (window.innerWidth < 900) {
        setTimeout(() => $('.tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
      }
    }));

    // video
    const poster = $('.poster');
    if (poster) poster.addEventListener('click', () => {
      const id = poster.dataset.video;
      const frame = $('#videoFrame');
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0" title="المحاضرة الأصلية" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    });

    // complete
    const btn = $('#completeBtn');
    if (btn) btn.addEventListener('click', () => {
      const key = lessonKey(course.id, lesson.id);
      if (state.progress[key]) delete state.progress[key]; else state.progress[key] = true;
      writeJSON(STORE_PROGRESS, state.progress);
      const done = !!state.progress[key];
      btn.classList.toggle('done', done);
      btn.innerHTML = `<svg class="ic"><use href="#i-check"/></svg> ${done ? 'تم إنجاز الدرس' : 'علّم الدرس كمكتمل'}`;
      updateProgressUI();
      renderSidebar();
      toast(done ? 'أُضيف الدرس إلى تقدّمك. أحسنت!' : 'أُزيل الدرس من المكتمل.');
    });

    // notes
    const notesBox = $('#notesBox');
    const saveNotes = $('#saveNotes');
    if (saveNotes && notesBox) saveNotes.addEventListener('click', () => {
      const key = lessonKey(course.id, lesson.id);
      state.notes[key] = notesBox.value;
      writeJSON(STORE_NOTES, state.notes);
      toast('حُفظت ملاحظاتك محليًا.');
    });
    if (notesBox) notesBox.addEventListener('blur', () => {
      const key = lessonKey(course.id, lesson.id);
      state.notes[key] = notesBox.value;
      writeJSON(STORE_NOTES, state.notes);
    });

    // print
    const printBtn = $('#printBtn');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    // toc
    $$('[data-toc]').forEach(a => a.addEventListener('click', (e) => {
      const id = a.dataset.toc;
      if (id === 'terms') {
        const termHead = Array.from($$('.prose h2')).find(h => h.textContent.includes('مصطلحات'));
        if (termHead) { e.preventDefault(); termHead.scrollIntoView({ behavior: 'smooth' }); }
        return;
      }
      e.preventDefault();
      const el = $('#sec-' + id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));

    // chapters accordion
    $$('.chapter-btn').forEach(b => b.addEventListener('click', () => b.closest('.chapter-item').classList.toggle('open')));

    // map lazy render on tab
    const mapHost = $('#lessonMap');
    if (mapHost) {
      // Render immediately so print and switching feel instant, but only when visible if needed.
      renderMindMap(mapHost, lessonMindMap(lesson, course), {});
      mapHost.dataset.rendered = '1';
      bindMapControls(mapHost.closest('.map-wrap'));
    }
  }

  function bindQuiz(lesson) {
    if (!lesson.quiz) return;
    const wrap = $('#quizWrap');
    if (!wrap || wrap.dataset.bound) return;
    wrap.dataset.bound = '1';
    const cards = $$('.quiz-card', wrap);
    let answered = 0, correct = 0;
    cards.forEach((card, qi) => {
      const q = lesson.quiz[qi];
      $$('.quiz-opt', card).forEach(opt => opt.addEventListener('click', () => {
        if (card.dataset.answered) return;
        card.dataset.answered = '1';
        const chosen = Number(opt.dataset.opt);
        const isRight = chosen === q.a;
        if (isRight) correct++;
        answered++;
        $$('.quiz-opt', card).forEach((o, oi) => {
          if (oi === q.a) o.classList.add('correct');
          else if (oi === chosen) o.classList.add('wrong');
        });
        $('.quiz-explain', card)?.classList.add('show');
        if (answered === cards.length) {
          const score = $('#quizScore');
          if (score) {
            score.hidden = false;
            $('.big', score).textContent = `${correct}/${cards.length}`;
            $('small', score).textContent = correct === cards.length ? 'ممتاز! فهمك للمفاهيم الأساسية واضح.' : correct >= cards.length / 2 ? 'جيد. راجع النقاط التي أخطأت فيها ثم أعد المحاولة.' : 'أعد قراءة الملخص والخريطة قبل المحاولة مرة أخرى.';
            score.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      }));
    });
  }

  /* ---------------- mind map data ---------------- */
  function lessonMindMap(lesson, course) {
    const base = lesson.mind || { c: lesson.title, b: [] };
    return {
      c: base.c || lesson.title,
      color: courseColor(course),
      b: (base.b || []).map((b, i) => ({
        t: b.t,
        color: PALETTE[i % PALETTE.length],
        i: b.i || []
      }))
    };
  }

  function courseMindMap(course) {
    const groups = [];
    const size = Math.ceil(course.lessons.length / 5);
    for (let i = 0; i < course.lessons.length; i += size) {
      const chunk = course.lessons.slice(i, i + size);
      groups.push({
        t: `الدروس ${i + 1}–${Math.min(i + size, course.lessons.length)}`,
        color: PALETTE[groups.length % PALETTE.length],
        i: chunk.map(l => l.title)
      });
    }
    return { c: course.short || course.title, color: courseColor(course), b: groups };
  }

  function curriculumMindMap() {
    const byId = id => COURSES.find(c => c.id === id);
    const pick = ids => ids.map(id => byId(id)).filter(Boolean);
    const group = (title, color, courses) => ({
      t: title,
      color,
      i: courses.flatMap(c => (c.lessons || []).slice(0, 2).map(l => l.title)).slice(0, 6)
    });
    const groups = [
      group('الأساسيات', '#0f766e', pick(['basics', 'lab'])),
      group('الدورات الشاملة', '#4f46e5', pick(['full1', 'full2'])),
      group('المحتوى والرقمي', '#0284c7', pick(['content', 'digital'])),
      group('تحليلات التسويق', '#0e7490', pick(['analytics'])),
      group('المهارات المتقدمة', '#db2777', pick(['copy', 'brand', 'sales']))
    ].filter(g => g.i.length);
    return { c: 'منهج التسويق', color: '#0f766e', b: groups };
  }

  /* ---------------- mind map renderer ---------------- */
  function renderMindMap(host, data, opts = {}) {
    if (!host) return;
    host.innerHTML = '';
    const NS = 'http://www.w3.org/2000/svg';
    const XHTML = 'http://www.w3.org/1999/xhtml';
    const css = getComputedStyle(document.documentElement);
    const cInk = css.getPropertyValue('--ink').trim() || '#0f172a';
    const cLine = css.getPropertyValue('--line').trim() || '#e2e8f0';
    const cSurface = css.getPropertyValue('--surface').trim() || '#fff';
    const cSurface2 = css.getPropertyValue('--surface-2').trim() || '#f8fafc';
    const font = css.getPropertyValue('--font').trim() || 'Cairo, sans-serif';

    const branches = (data.b || []).slice(0, 8);
    const n = branches.length;
    const rightCount = Math.ceil(n / 2);
    const right = branches.slice(0, rightCount);
    const left = branches.slice(rightCount);

    const ROOT_W = 168, ROOT_H = 58;
    const BR_W = 188, BR_H = 50;
    const LF_W = 214, LF_H = 46;
    const GAP = 12;
    const COL1 = 286, COL2 = 596;

    const layout = [];
    let cursor = 0;
    function place(sideBranches, dir) {
      sideBranches.forEach((b, bi) => {
        const leaves = (b.i || []).slice(0, 6);
        const ys = [];
        if (!leaves.length) {
          ys.push(cursor);
          cursor += BR_H + GAP;
        } else {
          leaves.forEach(() => {
            ys.push(cursor);
            cursor += LF_H + GAP;
          });
        }
        const by = (ys[0] + ys[ys.length - 1]) / 2;
        const bx = dir * COL1;
        const branchNode = { kind: 'branch', x: bx, y: by, w: BR_W, h: BR_H, text: b.t, color: b.color || PALETTE[bi % PALETTE.length], dir, index: layout.length };
        layout.push(branchNode);
        const leafNodes = leaves.map((txt, li) => {
          const x = dir * COL2;
          const y = ys[li];
          const node = { kind: 'leaf', x, y, w: LF_W, h: LF_H, text: txt, color: b.color || PALETTE[bi % PALETTE.length], parent: branchNode, dir };
          layout.push(node);
          return node;
        });
        branchNode.leaves = leafNodes;
        branchNode.parent = { x: 0, y: 0, w: ROOT_W, h: ROOT_H };
      });
    }
    place(right, 1);
    place(left, -1);

    const minY = Math.min(...layout.map(x => x.y - x.h / 2));
    const maxY = Math.max(...layout.map(x => x.y + x.h / 2));
    const midY = (minY + maxY) / 2;
    layout.forEach(x => x.y -= midY);
    const rootNode = { kind: 'root', x: 0, y: 0, w: ROOT_W, h: ROOT_H, text: data.c, color: data.color || '#0f766e' };
    layout.push(rootNode);

    const pad = 50;
    const minX = -COL2 - LF_W / 2 - pad;
    const maxX = COL2 + LF_W / 2 + pad;
    const top = -(maxY - midY) - pad;
    const bottom = -(minY - midY) + pad;
    const W = maxX - minX;
    const H = bottom - top;

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${minX} ${top} ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'خريطة ذهنية: ' + data.c);

    // defs shadow
    svg.innerHTML = `<defs><filter id="mmShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.10"/></filter></defs>`;
    const g = document.createElementNS(NS, 'g');
    svg.appendChild(g);

    // links
    layout.forEach(node => {
      if (node.kind === 'branch') {
        drawLink(g, 0, 0, ROOT_W, node, node.color, 2.4);
      } else if (node.kind === 'leaf' && node.parent) {
        drawLink(g, node.parent.x, node.parent.y, node.parent.w, node, node.color, 1.4, true);
      }
    });

    function drawLink(g, px, py, pw, node, color, width, dotted) {
      const p = document.createElementNS(NS, 'path');
      const dir = node.dir;
      const startX = px + dir * (pw / 2);
      const endX = node.x - dir * (node.w / 2);
      const midX = (startX + endX) / 2;
      p.setAttribute('d', `M ${startX} ${py} C ${midX} ${py}, ${midX} ${node.y}, ${endX} ${node.y}`);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', color);
      p.setAttribute('stroke-width', String(width));
      p.setAttribute('stroke-opacity', dotted ? '0.45' : '0.55');
      p.setAttribute('stroke-linecap', 'round');
      if (dotted) p.setAttribute('stroke-dasharray', '3 5');
      g.appendChild(p);
    }

    // nodes
    layout.forEach(node => {
      const isRoot = node.kind === 'root';
      const isBranch = node.kind === 'branch';
      const col = node.color;
      const fo = document.createElementNS(NS, 'foreignObject');
      fo.setAttribute('x', String(node.x - node.w / 2));
      fo.setAttribute('y', String(node.y - node.h / 2));
      fo.setAttribute('width', String(node.w));
      fo.setAttribute('height', String(node.h));
      fo.setAttribute('class', 'map-node ' + node.kind);
      if (isBranch && node.leaves && node.leaves.length) {
        fo.style.cursor = 'pointer';
        fo.addEventListener('click', () => {
          const collapsed = fo.dataset.collapsed === '1';
          fo.dataset.collapsed = collapsed ? '' : '1';
          node.leaves.forEach(lf => { lf.el.style.display = collapsed ? '' : 'none'; });
        });
      }
      const div = document.createElementNS(XHTML, 'div');
      div.setAttribute('xmlns', XHTML);
      div.setAttribute('dir', 'rtl');
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      let style = `height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:${isRoot ? '15px' : isBranch ? '12px' : '10px'};padding:5px ${isBranch ? '11px' : '9px'};font-family:${font};line-height:1.45;overflow:hidden;`;
      if (isRoot) {
        style += `background:${data.color || '#0f766e'};color:#fff;font-size:15px;font-weight:900;border:none;box-shadow:0 10px 24px -10px rgba(15,118,110,.55);`;
      } else if (isBranch) {
        style += `background:${mix(col, cSurface, isDark ? 0.18 : 0.10)};color:${isDark ? lighten(col) : col};font-size:12.5px;font-weight:800;border:1.4px solid ${mix(col, cSurface, 0.42)};box-shadow:0 3px 10px -6px rgba(15,23,42,.25);`;
      } else {
        style += `background:${cSurface2};color:${isDark ? '#e2e8f0' : '#334155'};font-size:10.5px;font-weight:600;border:1px solid ${cLine};border-inline-start:3px solid ${col};`;
      }
      div.setAttribute('style', style);
      div.textContent = node.text;
      if (isBranch) {
        const dot = document.createElementNS(XHTML, 'span');
        dot.setAttribute('style', `display:none`);
        div.appendChild(dot);
      }
      fo.appendChild(div);
      g.appendChild(fo);
      node.el = fo;
      if (node.kind === 'leaf') node.el = fo;
    });

    host.appendChild(svg);

    // interactivity
    const vb = { x: minX, y: top, w: W, h: H };
    const fit = { ...vb };
    let dragging = false, lastX = 0, lastY = 0;
    function apply() {
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    }
    function zoom(factor) {
      const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2;
      vb.w *= factor; vb.h *= factor;
      vb.x = cx - vb.w / 2; vb.y = cy - vb.h / 2;
      apply();
    }
    host.addEventListener('wheel', e => {
      if (!host.contains(svg)) return;
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1.09 : 0.92);
    }, { passive: false });
    svg.addEventListener('pointerdown', e => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      host.classList.add('dragging');
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', e => {
      if (!dragging) return;
      const rect = svg.getBoundingClientRect();
      const dx = (e.clientX - lastX) * (vb.w / rect.width);
      const dy = (e.clientY - lastY) * (vb.h / rect.height);
      vb.x -= dx; vb.y -= dy;
      lastX = e.clientX; lastY = e.clientY;
      apply();
    });
    svg.addEventListener('pointerup', e => {
      dragging = false; host.classList.remove('dragging');
      try { svg.releasePointerCapture(e.pointerId); } catch {}
    });
    svg.addEventListener('pointercancel', () => { dragging = false; host.classList.remove('dragging'); });

    host._map = { svg, fit, get vb() { return vb; }, apply, zoom };
  }

  function bindMapControls(wrap) {
    if (!wrap || wrap.dataset.controls) return;
    wrap.dataset.controls = '1';
    const host = $('.map-canvas', wrap);
    if (!host) return;
    $$('[data-zoom]', wrap).forEach(btn => btn.addEventListener('click', () => {
      const api = host._map;
      if (!api) return;
      if (btn.dataset.zoom === 'in') api.zoom(0.85);
      else if (btn.dataset.zoom === 'out') api.zoom(1.18);
      else {
        Object.assign(api.vb, api.fit);
        api.apply();
      }
    }));
    const full = $('[data-map-full]', wrap);
    if (full) full.addEventListener('click', () => toggleFullscreen(wrap));
    const exp = $('[data-map-export]', wrap);
    if (exp) exp.addEventListener('click', () => exportMap(host, 'masar-mindmap'));
  }

  function toggleFullscreen(wrap) {
    if (!wrap) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else wrap.requestFullscreen?.().catch(() => toast('ملء الشاشة غير متاح في هذا المتصفح.'));
  }

  function exportMap(host, name) {
    const svg = host._map?.svg || host.querySelector('svg');
    if (!svg) return;
    const clone = svg.cloneNode(true);
    const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    clone.setAttribute('width', String(vb[2]));
    clone.setAttribute('height', String(vb[3]));
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const data = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = vb[2] * scale;
      canvas.height = vb[3] * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, vb[2], vb[3]);
      canvas.toBlob(blob => {
        if (!blob) { toast('تعذر تصدير الصورة.'); return; }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast('نُزّلت الخريطة كصورة PNG.');
      }, 'image/png');
    };
    img.onerror = () => toast('تعذر تصدير الخريطة. جرّب لقطة شاشة.');
    img.src = url;
  }

  function drawMiniMap(host) {
    const NS = 'http://www.w3.org/2000/svg';
    const W = 360, H = 210, cx = 180, cy = 105;
    const nodes = [
      { x: 62, y: 40, t: 'فهم', c: '#0f766e' },
      { x: 298, y: 40, t: 'تجزئة', c: '#b45309' },
      { x: 50, y: 168, t: 'سعر', c: '#4f46e5' },
      { x: 300, y: 168, t: 'تواصل', c: '#e11d48' }
    ];
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    nodes.forEach(n => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M ${cx} ${cy} C ${cx + (n.x - cx) / 2} ${cy}, ${cx + (n.x - cx) / 2} ${n.y}, ${n.x} ${n.y}`);
      p.setAttribute('stroke', n.c);
      p.setAttribute('stroke-opacity', '0.4');
      p.setAttribute('stroke-width', '1.6');
      p.setAttribute('fill', 'none');
      svg.appendChild(p);
    });
    const root = document.createElementNS(NS, 'circle');
    root.setAttribute('cx', cx); root.setAttribute('cy', cy); root.setAttribute('r', '26');
    root.setAttribute('fill', '#0f766e');
    svg.appendChild(root);
    const rt = document.createElementNS(NS, 'text');
    rt.setAttribute('x', cx); rt.setAttribute('y', cy + 4); rt.setAttribute('text-anchor', 'middle');
    rt.setAttribute('fill', '#fff'); rt.setAttribute('font-size', '11'); rt.setAttribute('font-weight', '800');
    rt.setAttribute('font-family', 'Cairo, sans-serif');
    rt.textContent = 'تسويق';
    svg.appendChild(rt);
    nodes.forEach(n => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', n.x); c.setAttribute('cy', n.y); c.setAttribute('r', '8');
      c.setAttribute('fill', n.c); c.setAttribute('fill-opacity', '.14'); c.setAttribute('stroke', n.c); c.setAttribute('stroke-width', '1.2');
      svg.appendChild(c);
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', n.x); t.setAttribute('y', n.y + 3.5); t.setAttribute('text-anchor', 'middle');
      t.setAttribute('fill', n.c); t.setAttribute('font-size', '8'); t.setAttribute('font-weight', '700');
      t.setAttribute('font-family', 'Cairo, sans-serif');
      t.textContent = n.t;
      svg.appendChild(t);
    });
    host.innerHTML = '';
    host.appendChild(svg);
  }

  function toHex(c) { return c && c.startsWith('#') ? c : '#0f766e'; }
  function mix(hex, withHex, ratio) {
    try {
      const a = hexToRgb(hex), b = hexToRgb(withHex);
      const r = Math.round(a.r * (1 - ratio) + b.r * ratio);
      const g = Math.round(a.g * (1 - ratio) + b.g * ratio);
      const bl = Math.round(a.b * (1 - ratio) + b.b * ratio);
      return `rgb(${r},${g},${bl})`;
    } catch { return hex; }
  }
  function hexToRgb(hex) {
    let h = String(hex).replace('#', '');
    if (h.startsWith('rgb')) return { r: 255, g: 255, b: 255 };
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const num = parseInt(h, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }
  function lighten(hex) { return mix(hex, '#ffffff', 0.35); }

  /* ---------------- map page bind ---------------- */
  function bindMapPage() {
    const host = $('#fullMap');
    if (!host) return;
    renderMindMap(host, curriculumMindMap(), {});
    bindMapControls(host.closest('.map-wrap'));
    $$('[data-stage-more]').forEach(btn => btn.addEventListener('click', () => {
      const grid = btn.closest('.stage-lessons');
      const open = grid.classList.toggle('expanded');
      btn.innerHTML = open
        ? 'إخفاء المحطات الإضافية <svg class="ic"><use href="#i-arrow"/></svg>'
        : `عرض كل المحطات (${grid.querySelectorAll('.lm-node').length}) <svg class="ic"><use href="#i-arrow"/></svg>`;
    }));
    // click on branch navigates to course
    // (attach after render; find branch nodes by order)
    const svg = host.querySelector('svg');
    if (svg) {
      // Add invisible hit areas per branch index
      $$('.map-node.branch', svg).forEach((fo, i) => {
        fo.addEventListener('click', (e) => { e.stopPropagation(); });
      });
    }
  }

  /* ---------------- glossary bind ---------------- */
  function bindGlossary() {
    $$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
      glossaryFilter = btn.dataset.filter;
      const main = $('#main');
      main.innerHTML = viewGlossary();
      bindGlossary();
    }));
  }

  /* ---------------- search ---------------- */
  function buildSearchIndex() {
    const idx = [];
    COURSES.forEach(c => c.lessons.forEach(l => {
      idx.push({
        type: 'lesson', courseId: c.id, lessonId: l.id,
        title: l.title, sub: c.short || c.title,
        text: [l.subtitle, l.intro, ...(l.tags || []), ...(l.summary || []), ...(l.terms || []).flatMap(t => [t.ar, t.en, t.d])].join(' '),
        icon: 'i-book'
      });
    }));
    idx.push({ type: 'page', href: '#/map', title: 'خريطة التعلّم الكاملة', sub: `كل الفيديوهات الـ${totalLessons()} في مسار واحد`, text: 'خريطة تعلم مسار فيديوهات مراحل تسويق تجزئة سعر منتج توزيع ترويج محتوى رقمي تحليلات', icon: 'i-map' });
    idx.push({ type: 'page', href: '#/glossary', title: 'قاموس المصطلحات', sub: 'تعريفات سريعة', text: 'قاموس مصطلحات تعريف marketing', icon: 'i-book' });
    idx.push({ type: 'page', href: '#/method', title: 'منهجية الدراسة', sub: 'كيف تدرس بفاعلية', text: 'منهجية مراجعة ملخص خريطة اختبار', icon: 'i-spark' });
    state.searchIndex = idx;
    return idx;
  }

  function openSearch() {
    const modal = $('#searchModal');
    if (!modal) return;
    modal.hidden = false;
    const input = $('#searchInput');
    input.value = '';
    state.searchSel = 0;
    if (!state.searchIndex) buildSearchIndex();
    renderSearchHints();
    renderSearchResults('');
    setTimeout(() => input.focus(), 30);
  }
  function closeSearch() {
    const modal = $('#searchModal');
    if (modal) modal.hidden = true;
  }
  function renderSearchHints() {
    const h = $('#searchHints');
    if (!h) return;
    const chips = ['BCG', 'مرونة السعر', 'التجزئة', '4Ps', 'دورة حياة المنتج', 'التموضع', 'CPM'];
    h.innerHTML = chips.map(c => `<button class="hint-chip" data-hint="${esc(c)}">${esc(c)}</button>`).join('');
    h.hidden = false;
    $$('[data-hint]', h).forEach(b => b.addEventListener('click', () => {
      const input = $('#searchInput');
      input.value = b.dataset.hint;
      renderSearchResults(b.dataset.hint);
      input.focus();
    }));
  }
  function normalize(s) { return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْ]/g, ''); }
  function renderSearchResults(query) {
    const box = $('#searchResults');
    if (!box) return;
    const q = normalize(query.trim());
    if (!q) {
      box.innerHTML = `<div class="search-empty">اكتب كلمة مثل «BCG» أو «تجزئة» أو «سعر»…</div>`;
      state.searchResults = [];
      return;
    }
    const idx = state.searchIndex || buildSearchIndex();
    const scored = idx.map(item => {
      const title = normalize(item.title);
      const sub = normalize(item.sub);
      const text = normalize(item.text);
      let score = 0;
      if (title.includes(q)) score += 8;
      if (sub.includes(q)) score += 4;
      if (text.includes(q)) score += 2;
      const words = q.split(/\s+/).filter(Boolean);
      words.forEach(w => { if (title.includes(w)) score += 3; if (text.includes(w)) score += 1; });
      return { item, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 12);
    state.searchResults = scored.map(x => x.item);
    state.searchSel = 0;
    if (!scored.length) {
      box.innerHTML = `<div class="search-empty">لا توجد نتائج. جرّب كلمة أعم مثل «تسعير» أو «إعلان».</div>`;
      return;
    }
    box.innerHTML = scored.map((x, i) => {
      const it = x.item;
      const title = highlight(it.title, query);
      return `<a class="result ${i === 0 ? 'sel' : ''}" href="${it.type === 'lesson' ? `#/lesson/${encodeURIComponent(it.courseId)}/${encodeURIComponent(it.lessonId)}` : it.href}" data-i="${i}">
        <span class="result-icon"><svg class="ic"><use href="#${it.icon}"/></svg></span>
        <span class="result-body"><strong>${title}</strong><span>${esc(it.sub)}</span></span>
        <svg class="ic" style="width:14px;height:14px;color:var(--muted-2)"><use href="#i-arrow"/></svg>
      </a>`;
    }).join('');
    $$('.result', box).forEach(r => r.addEventListener('click', () => closeSearch()));
  }
  function highlight(text, q) {
    const safe = esc(text);
    if (!q) return safe;
    try {
      const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      return safe.replace(re, '<mark>$1</mark>');
    } catch { return safe; }
  }
  function moveSearchSel(delta) {
    const items = state.searchResults;
    if (!items.length) return;
    state.searchSel = (state.searchSel + delta + items.length) % items.length;
    $$('#searchResults .result').forEach((r, i) => r.classList.toggle('sel', i === state.searchSel));
    $$('#searchResults .result')[state.searchSel]?.scrollIntoView({ block: 'nearest' });
  }
  function activateSearchSel() {
    const item = state.searchResults[state.searchSel];
    if (!item) return;
    closeSearch();
    location.hash = item.type === 'lesson' ? `#/lesson/${encodeURIComponent(item.courseId)}/${encodeURIComponent(item.lessonId)}` : item.href;
  }

  /* ---------------- sidebar mobile ---------------- */
  function openSidebar() {
    $('#sidebar')?.classList.add('open');
    $('#scrim').hidden = false;
    $('#menuBtn')?.setAttribute('aria-expanded', 'true');
  }
  function closeSidebar() {
    $('#sidebar')?.classList.remove('open');
    const s = $('#scrim');
    if (s) s.hidden = true;
    $('#menuBtn')?.setAttribute('aria-expanded', 'false');
  }

  /* ---------------- init ---------------- */
  function init() {
    applyTheme();
    renderSidebar();
    navigate();

    window.addEventListener('hashchange', navigate);
    $('#themeBtn')?.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
    });
    $('#menuBtn')?.addEventListener('click', openSidebar);
    $('#scrim')?.addEventListener('click', closeSidebar);
    $('#searchBtn')?.addEventListener('click', openSearch);
    $('#searchClose')?.addEventListener('click', closeSearch);
    $$('[data-close-search]').forEach(el => el.addEventListener('click', closeSearch));
    $('#searchInput')?.addEventListener('input', e => renderSearchResults(e.target.value));
    $('#searchInput')?.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveSearchSel(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveSearchSel(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); activateSearchSel(); }
    });
    document.addEventListener('keydown', e => {
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
      if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); return; }
      if (e.key === 'Escape') {
        if (!$('#searchModal')?.hidden) closeSearch();
        closeSidebar();
      }
    });
    // close sidebar when clicking a link
    $('#sidebarNav')?.addEventListener('click', e => {
      if (e.target.closest('a')) closeSidebar();
    });
    // keep theme icons in sync
    applyTheme();
    // preload map data not needed
    window.addEventListener('resize', () => {
      // no-op: SVG scales with viewBox
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();

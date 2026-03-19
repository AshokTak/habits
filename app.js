const STORAGE_KEY = 'habits_data';

const HABIT_COLORS = [
  { main: '#7c3aed', light: '#f5f3ff', mid: '#ddd6fe' }, // violet
  { main: '#db2777', light: '#fdf2f8', mid: '#fbcfe8' }, // pink
  { main: '#d97706', light: '#fffbeb', mid: '#fde68a' }, // amber
  { main: '#059669', light: '#f0fdf4', mid: '#a7f3d0' }, // emerald
  { main: '#0284c7', light: '#f0f9ff', mid: '#bae6fd' }, // sky
  { main: '#9333ea', light: '#faf5ff', mid: '#e9d5ff' }, // purple
];

const CATEGORIES = [
  { id: 'health',   label: 'Health',   color: '#10b981', bg: '#ecfdf5' },
  { id: 'mind',     label: 'Mind',     color: '#8b5cf6', bg: '#f5f3ff' },
  { id: 'work',     label: 'Work',     color: '#3b82f6', bg: '#eff6ff' },
  { id: 'personal', label: 'Personal', color: '#f59e0b', bg: '#fffbeb' },
];

let selectedCatId = CATEGORIES[0].id;

// ── State ──────────────────────────────────────────────────────────────────

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { habits: [] };
  } catch {
    return { habits: [] };
  }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ── Helpers ────────────────────────────────────────────────────────────────

function calcStreak(completedDates) {
  if (!completedDates || completedDates.length === 0) return 0;
  const sorted = [...new Set(completedDates)].sort().reverse();
  const today = todayKey();
  const yesterday = offsetDay(today, -1);
  if (sorted[0] !== today && sorted[0] !== yesterday) return 0;
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === offsetDay(sorted[i - 1], -1)) streak++;
    else break;
  }
  return streak;
}

function offsetDay(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function dateKey(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function habitColor(habit) {
  return HABIT_COLORS[(habit.colorIndex ?? 0) % HABIT_COLORS.length];
}

function getCategory(habit) {
  return CATEGORIES.find(c => c.id === habit.categoryId) || CATEGORIES[3]; // default: personal
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function streakLabel(streak, doneToday) {
  if (streak === 0) return doneToday ? '1 day streak started!' : 'Not done yet';
  if (streak === 1) return doneToday ? '1 day streak' : '1 day streak — keep it going!';
  return `${streak} day streak 🔥`;
}

// ── Category picker ────────────────────────────────────────────────────────

function renderCatPicker() {
  const container = document.getElementById('cat-picker');
  container.innerHTML = CATEGORIES.map(cat => `
    <button
      class="cat-pill${cat.id === selectedCatId ? ' active' : ''}"
      data-cat="${cat.id}"
      style="${cat.id === selectedCatId ? `background:${cat.color};` : ''}"
    >
      <span class="cat-dot" style="background:${cat.color}"></span>
      ${cat.label}
    </button>
  `).join('');
}

document.getElementById('cat-picker').addEventListener('click', e => {
  const pill = e.target.closest('.cat-pill');
  if (!pill) return;
  selectedCatId = pill.dataset.cat;
  renderCatPicker();
});

// ── Render habits ──────────────────────────────────────────────────────────

function render() {
  const data = loadData();
  const today = todayKey();
  const list = document.getElementById('habit-list');
  const emptyState = document.getElementById('empty-state');

  list.innerHTML = '';

  const doneCount = data.habits.filter(h => h.completedDates?.includes(today)).length;
  const total = data.habits.length;

  document.getElementById('progress-fill').style.width = (total > 0 ? (doneCount / total) * 100 : 0) + '%';
  document.getElementById('progress-label').textContent = total > 0 ? `${doneCount} / ${total} done` : '';

  if (total === 0) {
    emptyState.classList.add('visible');
    renderGrid();
    return;
  }
  emptyState.classList.remove('visible');

  data.habits.forEach(habit => {
    const doneToday = habit.completedDates?.includes(today);
    const streak = calcStreak(habit.completedDates || []);
    const c = habitColor(habit);
    const cat = getCategory(habit);

    const li = document.createElement('li');
    li.className = 'habit-item' + (doneToday ? ' done' : '');
    li.style.setProperty('--hc-main', c.main);
    li.style.setProperty('--hc-light', c.light);
    li.style.setProperty('--hc-mid', c.mid);

    li.innerHTML = `
      <div class="habit-check" data-id="${habit.id}" role="checkbox" aria-checked="${doneToday}" tabindex="0">
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
          <polyline points="1.5,6 4.5,9 10.5,3" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="habit-info">
        <div class="habit-name-row">
          <span class="habit-name">${escapeHtml(habit.name)}</span>
          <span class="cat-badge" style="background:${cat.bg};color:${cat.color}">${cat.label}</span>
        </div>
        <div class="habit-streak">${streakLabel(streak, doneToday)}</div>
      </div>
      <button class="delete-btn" data-id="${habit.id}" aria-label="Delete habit">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <line x1="2" y1="2" x2="12" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
          <line x1="12" y1="2" x2="2" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      </button>
    `;
    list.appendChild(li);
  });

  renderGrid();
}

// ── Monthly grid ───────────────────────────────────────────────────────────

function renderGrid() {
  const data = loadData();
  const today = todayKey();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const section = document.getElementById('grid-section');
  const grid = document.getElementById('habit-grid');

  if (data.habits.length === 0) {
    section.style.display = 'none';
    return;
  }
  section.style.display = '';

  // Month label like "· MARCH 2026 ·"
  const monthName = now.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  document.getElementById('grid-month-label').textContent = `· ${monthName} ${year} ·`;

  // Set CSS grid columns: [name col] + [one col per day]
  const NAME_COL = '130px';
  const DAY_COL = '20px';
  grid.style.gridTemplateColumns = `${NAME_COL} repeat(${daysInMonth}, ${DAY_COL})`;

  let html = '';

  // ── Header row: empty corner + day numbers ──
  html += `<div class="grid-name-cell header-spacer"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = dateKey(year, month + 1, d);
    const isToday = ds === today;
    html += `<div class="grid-day-num${isToday ? ' is-today' : ''}">${d}</div>`;
  }

  // ── One row per habit ──
  data.habits.forEach(habit => {
    const c = habitColor(habit);
    const cat = getCategory(habit);

    // Name cell (sticky)
    html += `
      <div class="grid-name-cell">
        <span class="grid-cat-dot" style="background:${cat.color}"></span>
        <span class="grid-habit-label" title="${escapeHtml(habit.name)}">${escapeHtml(habit.name)}</span>
      </div>
    `;

    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = dateKey(year, month + 1, d);
      const isToday = ds === today;
      const isFuture = ds > today;
      const isDone = habit.completedDates?.includes(ds);

      let classes = 'grid-cell';
      if (isFuture) classes += ' is-future';

      let style = '';
      if (isDone) {
        style = `background:${c.main}`;
      } else if (isToday) {
        style = `background:${c.light};outline:2px solid ${c.main};outline-offset:0px`;
      } else if (!isFuture) {
        style = `background:#ede9f5`;
      }

      html += `<div class="${classes}" style="${style}" title="${ds}"></div>`;
    }
  });

  // ── Legend row ──
  html += `
    <div class="grid-name-cell" style="margin-top:10px;height:auto;padding-top:10px;border-top:1px solid #f0eef8;"></div>
  `;
  const legendItems = [
    { color: '#ede9f5', label: 'Not done' },
    { color: '#7c3aed', label: 'Done' },
    { color: 'transparent', label: 'Upcoming', border: '1.5px dashed #e0dcf0' },
  ];
  // Render legend spanning remaining columns
  html += `
    <div style="grid-column: 2 / -1; display:flex; align-items:center; gap:14px; padding-top:10px; border-top:1px solid #f0eef8;">
      ${legendItems.map(l => `
        <span style="display:flex;align-items:center;gap:5px;font-size:0.68rem;color:#9189a8;">
          <span style="width:10px;height:10px;border-radius:3px;background:${l.color};border:${l.border || 'none'};display:inline-block;flex-shrink:0"></span>
          ${l.label}
        </span>
      `).join('')}
    </div>
  `;

  grid.innerHTML = html;

  // Scroll so today's column is visible (centered in the viewport)
  requestAnimationFrame(() => {
    const wrap = document.querySelector('.grid-scroll-wrap');
    if (!wrap) return;
    const NAME_PX = 132; // 130px col + 2px gap
    const DAY_PX  = 22;  // 20px cell + 2px gap
    const todayDay = new Date().getDate();
    const todayOffset = NAME_PX + (todayDay - 1) * DAY_PX;
    wrap.scrollLeft = Math.max(0, todayOffset - wrap.clientWidth * 0.55);
  });
}

// ── Confetti ───────────────────────────────────────────────────────────────

function spawnConfetti(cx, cy, habitMainColor) {
  const palette = [habitMainColor, '#fbbf24', '#f472b6', '#34d399', '#60a5fa', '#a78bfa'];
  const count = 18;

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    const size = 4 + Math.random() * 4;
    const color = palette[Math.floor(Math.random() * palette.length)];
    const isCircle = Math.random() > 0.4;

    el.style.cssText = `
      position:fixed;
      width:${size}px;height:${size}px;
      border-radius:${isCircle ? '50%' : '2px'};
      background:${color};
      left:${cx}px;top:${cy}px;
      pointer-events:none;
      z-index:9999;
      transform:translate(-50%,-50%);
    `;
    document.body.appendChild(el);

    const angle = (360 / count) * i + (Math.random() - 0.5) * 24;
    const dist  = 28 + Math.random() * 44;
    const dx    = Math.cos(angle * Math.PI / 180) * dist;
    const dy    = Math.sin(angle * Math.PI / 180) * dist;
    const rot   = (Math.random() - 0.5) * 480;

    el.animate([
      { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0) rotate(${rot}deg)`, opacity: 0 },
    ], {
      duration: 550 + Math.random() * 250,
      easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      fill: 'forwards',
    }).onfinish = () => el.remove();
  }
}

// ── Actions ────────────────────────────────────────────────────────────────

function addHabit(name) {
  name = name.trim();
  if (!name) return;
  const data = loadData();
  data.habits.push({
    id: Date.now().toString(),
    name,
    colorIndex: data.habits.length % HABIT_COLORS.length,
    categoryId: selectedCatId,
    completedDates: [],
  });
  saveData(data);
  render();
}

function toggleHabit(id) {
  const data = loadData();
  const today = todayKey();
  const habit = data.habits.find(h => h.id === id);
  if (!habit) return;
  habit.completedDates = habit.completedDates || [];
  if (habit.completedDates.includes(today)) {
    habit.completedDates = habit.completedDates.filter(d => d !== today);
  } else {
    habit.completedDates.push(today);
  }
  saveData(data);
  render();
}

function deleteHabit(id) {
  const data = loadData();
  data.habits = data.habits.filter(h => h.id !== id);
  saveData(data);
  render();
}

// ── Events ─────────────────────────────────────────────────────────────────

document.getElementById('add-btn').addEventListener('click', () => {
  const input = document.getElementById('habit-input');
  addHabit(input.value);
  input.value = '';
  input.focus();
});

document.getElementById('habit-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    addHabit(e.target.value);
    e.target.value = '';
  }
});

document.getElementById('habit-list').addEventListener('click', e => {
  const check = e.target.closest('.habit-check');
  if (check) {
    const id = check.dataset.id;
    const alreadyDone = check.closest('.habit-item').classList.contains('done');
    if (!alreadyDone) {
      // Capture position before re-render wipes the DOM
      const rect = check.getBoundingClientRect();
      const data = loadData();
      const habit = data.habits.find(h => h.id === id);
      const color = habit ? habitColor(habit).main : '#7c3aed';
      toggleHabit(id);
      spawnConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2, color);
    } else {
      toggleHabit(id);
    }
    return;
  }
  const del = e.target.closest('.delete-btn');
  if (del) return deleteHabit(del.dataset.id);
});

document.getElementById('habit-list').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    const check = e.target.closest('.habit-check');
    if (check) { e.preventDefault(); toggleHabit(check.dataset.id); }
  }
});

// ── Init ───────────────────────────────────────────────────────────────────

document.getElementById('today-date').textContent = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric',
});

renderCatPicker();
render();

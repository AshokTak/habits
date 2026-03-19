const STORAGE_KEY = 'habits_data';

const HABIT_COLORS = [
  { main: '#7c3aed', light: '#f5f3ff', mid: '#ddd6fe' }, // violet
  { main: '#db2777', light: '#fdf2f8', mid: '#fbcfe8' }, // pink
  { main: '#d97706', light: '#fffbeb', mid: '#fde68a' }, // amber
  { main: '#059669', light: '#f0fdf4', mid: '#a7f3d0' }, // emerald
  { main: '#0284c7', light: '#f0f9ff', mid: '#bae6fd' }, // sky
  { main: '#9333ea', light: '#faf5ff', mid: '#e9d5ff' }, // purple
];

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

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function streakLabel(streak, doneToday) {
  if (streak === 0) return doneToday ? '1 day streak started!' : 'Not done yet';
  if (streak === 1) return doneToday ? '1 day streak' : '1 day streak — keep it going!';
  return `${streak} day streak 🔥`;
}

// Returns background color for a calendar day cell given completion ratio (0–1)
// Uses grey for 0%, amber for partial < 50%, indigo for partial ≥ 50%, green for 100%
function dayBgColor(ratio) {
  if (ratio === 0) return { color: '#e2ddf5', dark: false };
  if (ratio === 1) return { color: '#22c55e', dark: true };
  if (ratio < 0.5) return { color: '#fbbf24', dark: true };
  return { color: '#818cf8', dark: true };
}

// ── Render habits ──────────────────────────────────────────────────────────

function render() {
  const data = loadData();
  const today = todayKey();
  const list = document.getElementById('habit-list');
  const emptyState = document.getElementById('empty-state');

  list.innerHTML = '';

  const doneCount = data.habits.filter((h) => h.completedDates?.includes(today)).length;
  const total = data.habits.length;

  // Update progress
  const pct = total > 0 ? (doneCount / total) * 100 : 0;
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('progress-label').textContent = total > 0 ? `${doneCount} / ${total} done` : '';

  if (total === 0) {
    emptyState.classList.add('visible');
    renderCalendar();
    return;
  }
  emptyState.classList.remove('visible');

  data.habits.forEach((habit) => {
    const doneToday = habit.completedDates?.includes(today);
    const streak = calcStreak(habit.completedDates || []);
    const c = habitColor(habit);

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
        <div class="habit-name">${escapeHtml(habit.name)}</div>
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

  renderCalendar();
}

// ── Render calendar ────────────────────────────────────────────────────────

function renderCalendar() {
  const data = loadData();
  const today = todayKey();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay(); // 0 = Sun
  const section = document.getElementById('calendar-section');

  const hasHabits = data.habits.length > 0;
  // Show per-habit dots when 2–6 habits (keeps the cell readable)
  const showDots = data.habits.length >= 2 && data.habits.length <= 6;

  // Build completion map: dateStr → { ratio, completedIds }
  const dayMap = {};
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = dateKey(year, month + 1, d);
    if (!hasHabits) {
      dayMap[ds] = { ratio: null, completedIds: new Set() };
    } else {
      const done = data.habits.filter((h) => h.completedDates?.includes(ds));
      dayMap[ds] = {
        ratio: done.length / data.habits.length,
        completedIds: new Set(done.map((h) => h.id)),
      };
    }
  }

  const monthName = now.toLocaleDateString('en-US', { month: 'long' });

  let html = `
    <div class="cal-header">
      <span class="cal-title">${monthName}</span>
      <span class="cal-year">${year}</span>
    </div>
    <div class="cal-grid">
      <div class="cal-dow">Su</div>
      <div class="cal-dow">Mo</div>
      <div class="cal-dow">Tu</div>
      <div class="cal-dow">We</div>
      <div class="cal-dow">Th</div>
      <div class="cal-dow">Fr</div>
      <div class="cal-dow">Sa</div>
  `;

  // Leading empty cells
  for (let i = 0; i < firstDow; i++) {
    html += `<div class="cal-day cal-empty"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const ds = dateKey(year, month + 1, d);
    const isToday = ds === today;
    const isFuture = ds > today;
    const { ratio, completedIds } = dayMap[ds];

    let classes = 'cal-day';
    let styleAttr = '';

    if (isToday) classes += ' cal-today';
    if (isFuture) classes += ' cal-future';

    if (!isFuture && hasHabits && ratio !== null) {
      const { color, dark } = dayBgColor(ratio);
      styleAttr = `style="background:${color}"`;
      if (dark) classes += ' cal-colored';
    }

    // Habit dots (only for 2–6 habits on non-future days)
    let dotsHtml = '';
    if (showDots && !isFuture) {
      dotsHtml = '<div class="cal-dots">';
      data.habits.forEach((h) => {
        const done = completedIds.has(h.id);
        const c = habitColor(h);
        dotsHtml += `<span class="cal-dot" style="background:${done ? c.main : '#d1d5db'}"></span>`;
      });
      dotsHtml += '</div>';
    }

    html += `
      <div class="${classes}" ${styleAttr}>
        <span class="cal-day-num">${d}</span>
        ${dotsHtml}
      </div>
    `;
  }

  html += `</div>`; // close cal-grid

  // Legend (only when habits exist)
  if (hasHabits) {
    const items = [
      { color: '#e2ddf5', label: 'None' },
      { color: '#fbbf24', label: 'Partial' },
      { color: '#818cf8', label: 'Mostly' },
      { color: '#22c55e', label: 'All done' },
    ];
    html += `<div class="cal-legend">`;
    items.forEach(({ color, label }) => {
      html += `<span><span class="leg-swatch" style="background:${color}"></span>${label}</span>`;
    });
    html += `</div>`;
  }

  section.innerHTML = html;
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
    completedDates: [],
  });
  saveData(data);
  render();
}

function toggleHabit(id) {
  const data = loadData();
  const today = todayKey();
  const habit = data.habits.find((h) => h.id === id);
  if (!habit) return;
  habit.completedDates = habit.completedDates || [];
  if (habit.completedDates.includes(today)) {
    habit.completedDates = habit.completedDates.filter((d) => d !== today);
  } else {
    habit.completedDates.push(today);
  }
  saveData(data);
  render();
}

function deleteHabit(id) {
  const data = loadData();
  data.habits = data.habits.filter((h) => h.id !== id);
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

document.getElementById('habit-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addHabit(e.target.value);
    e.target.value = '';
  }
});

document.getElementById('habit-list').addEventListener('click', (e) => {
  const check = e.target.closest('.habit-check');
  if (check) return toggleHabit(check.dataset.id);
  const del = e.target.closest('.delete-btn');
  if (del) return deleteHabit(del.dataset.id);
});

document.getElementById('habit-list').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    const check = e.target.closest('.habit-check');
    if (check) { e.preventDefault(); toggleHabit(check.dataset.id); }
  }
});

// ── Init ───────────────────────────────────────────────────────────────────

document.getElementById('today-date').textContent = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric',
});

render();

const STORAGE_KEY = 'study-planner-tasks-v1';
const $ = (selector) => document.querySelector(selector);
const form = $('#task-form');
const titleInput = $('#task-title');
const dateInput = $('#task-date');
const list = $('#task-list');
const filter = $('#filter');
const installButton = $('#install-button');
const today = new Date();
const localDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const todayKey = localDate(today);
dateInput.value = todayKey;
dateInput.min = todayKey;
$('#today').textContent = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(today);

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((task) => task && typeof task.id === 'string' && typeof task.title === 'string') : [];
  } catch { return []; }
}
let tasks = loadTasks();
function saveTasks() { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function prettyDate(value) {
  if (value === todayKey) return 'Сегодня';
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(date);
}
function startOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
  return localDate(copy);
}
function render() {
  const todayTasks = tasks.filter((task) => task.date === todayKey);
  const completedToday = todayTasks.filter((task) => task.done).length;
  const percent = todayTasks.length ? Math.round(completedToday / todayTasks.length * 100) : 0;
  $('#count-today').textContent = todayTasks.filter((task) => !task.done).length;
  $('#count-done').textContent = tasks.filter((task) => task.done).length;
  const weekStart = startOfWeek(today);
  const weekEndDate = new Date(`${weekStart}T12:00:00`);
  weekEndDate.setDate(weekEndDate.getDate() + 6);
  const weekEnd = localDate(weekEndDate);
  $('#count-week').textContent = tasks.filter((task) => task.date >= weekStart && task.date <= weekEnd && !task.done).length;
  $('#progress-label').textContent = `${percent}%`;
  $('#progress-bar').style.width = `${percent}%`;
  $('#progress-caption').textContent = !todayTasks.length ? 'Добавь задание на сегодня' : percent === 100 ? 'Все дела на сегодня готовы!' : `${completedToday} из ${todayTasks.length} заданий выполнено`;

  const visible = tasks.filter((task) => filter.value === 'all' || (filter.value === 'active' ? !task.done : task.done))
    .sort((a, b) => a.date.localeCompare(b.date) || a.done - b.done || a.createdAt - b.createdAt);
  $('#empty-state').classList.toggle('hidden', visible.length > 0);
  list.innerHTML = visible.map((task) => {
    const overdue = !task.done && task.date < todayKey;
    return `<article class="task-item ${task.done ? 'completed' : ''}">
      <input class="check" type="checkbox" aria-label="Отметить «${escapeHtml(task.title)}» выполненным" data-action="toggle" data-id="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''}>
      <div><div class="task-title">${escapeHtml(task.title)}</div><div class="task-meta"><span class="subject-tag">${escapeHtml(task.subject || 'Другое')}</span></div>${task.note ? `<div class="task-note">${escapeHtml(task.note)}</div>` : ''}</div>
      <div class="task-actions"><span class="task-date ${overdue ? 'overdue' : ''}">${overdue ? 'Просрочено' : prettyDate(task.date)}</span><button class="delete" type="button" title="Удалить задание" aria-label="Удалить задание «${escapeHtml(task.title)}»" data-action="delete" data-id="${escapeHtml(task.id)}">×</button></div>
    </article>`;
  }).join('');
}
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const title = String(data.get('title') || '').trim();
  if (!title) { titleInput.focus(); return; }
  tasks.push({ id: crypto.randomUUID(), title, subject: String(data.get('subject')), date: String(data.get('date')), note: String(data.get('note') || '').trim(), done: false, createdAt: Date.now() });
  saveTasks();
  form.reset();
  dateInput.value = todayKey;
  render();
  titleInput.focus();
});
list.addEventListener('change', (event) => {
  const control = event.target.closest('[data-action="toggle"]');
  if (!control) return;
  const task = tasks.find((item) => item.id === control.dataset.id);
  if (task) { task.done = control.checked; saveTasks(); render(); }
});
list.addEventListener('click', (event) => {
  const control = event.target.closest('[data-action="delete"]');
  if (!control) return;
  tasks = tasks.filter((task) => task.id !== control.dataset.id);
  saveTasks(); render();
});
filter.addEventListener('change', render);

let installPrompt;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!installPrompt) return;
  installButton.disabled = true;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
  installButton.disabled = false;
});
window.addEventListener('appinstalled', () => { installButton.hidden = true; });

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

render();

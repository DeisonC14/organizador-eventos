/* public/js/app.js */

// ----------------- Utilidades -----------------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const monthNames = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
];

function formatDateYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth()+1).padStart(2,'0');
  const d = String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}
function compareDateTime(dateStr, timeStr) {
  // true si el evento ya pasó
  const [y,m,d] = dateStr.split('-').map(Number);
  const [hh,mm] = timeStr.split(':').map(Number);
  const eventTime = new Date(y, m-1, d, hh, mm).getTime();
  return Date.now() > eventTime;
}
function priorityBadge(priority) {
  const map = {
    high: 'bg-red-100 text-red-800 border-red-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    low: 'bg-green-100 text-green-800 border-green-200'
  };
  return `inline-flex items-center gap-2 px-2 py-1 rounded-lg border ${map[priority] || ''}`;
}
function priorityDot(priority) {
  const map = { high:'bg-red-500', medium:'bg-yellow-400', low:'bg-green-500' };
  return `<span class="w-2.5 h-2.5 rounded-full ${map[priority]||''}"></span>`;
}

// ----------------- Estado -----------------
let viewYear, viewMonth; // month: 0..11
let selectedDate;        // YYYY-MM-DD
let monthEventsCache = []; // eventos del mes actual

// ----------------- Elementos -----------------
const monthSelect = $('#monthSelect');
const yearInput = $('#yearInput');
const prevBtn = $('#prevBtn');
const nextBtn = $('#nextBtn');
const todayBtn = $('#todayBtn');
const addEventBtn = $('#addEventBtn'); // ahora en el header
const calendarGrid = $('#calendarGrid');

// Diálogo crear/editar evento (existente)
const dialog = $('#eventDialog');
const eventForm = $('#eventForm');
const dialogTitle = $('#dialogTitle');
const eventId = $('#eventId');
const eventDate = $('#eventDate');
const eventTime = $('#eventTime');
const eventPriority = $('#eventPriority');
const eventTitle = $('#eventTitle');
const formError = $('#formError');
const cancelDialog = $('#cancelDialog');
const saveEvent = $('#saveEvent');

// Nuevo: diálogo de eventos del día
const dayDialog = $('#dayDialog');
const dayDialogDate = $('#dayDialogDate');
const dayDialogClose = $('#dayDialogClose');
const dayDialogAddBtn = $('#dayDialogAddBtn');
const dayEventsList = $('#dayEventsList');
const dayEmpty = $('#dayEmpty');

// ----------------- Init -----------------
function initControls() {
  // Pinta selectores iniciales
  monthSelect.innerHTML = monthNames.map((m, i) =>
    `<option value="${i}">${m}</option>`).join('');

  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
  selectedDate = formatDateYMD(now);

  monthSelect.value = viewMonth;
  yearInput.value = viewYear;

  // Navegación de mes/año
  prevBtn.addEventListener('click', () => changeMonth(-1));
  nextBtn.addEventListener('click', () => changeMonth(1));
  todayBtn.addEventListener('click', () => gotoToday());
  monthSelect.addEventListener('change', () => {
    viewMonth = parseInt(monthSelect.value, 10);
    renderMonth();
  });
  yearInput.addEventListener('change', () => {
    const y = parseInt(yearInput.value, 10);
    if (!Number.isInteger(y)) return;
    viewYear = y;
    renderMonth();
  });

  // Botón global “+ Nuevo evento” (usa la fecha seleccionada o la de hoy)
  addEventBtn.addEventListener('click', () => {
    if (!selectedDate) selectedDate = formatDateYMD(new Date());
    openDialogCreate(selectedDate);
  });

  // Modal del día: cerrar y crear
  dayDialogClose.addEventListener('click', () => dayDialog.close());
  dayDialogAddBtn.addEventListener('click', () => openDialogCreate(selectedDate));

  // Acciones del diálogo de crear/editar
  cancelDialog.addEventListener('click', () => dialog.close());
  eventForm.addEventListener('submit', onSubmitEvent);

  // Primera renderización del calendario
  renderMonth();
}

function gotoToday() {
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
  selectedDate = formatDateYMD(now);
  monthSelect.value = viewMonth;
  yearInput.value = viewYear;
  renderMonth();
}

function changeMonth(delta) {
  const d = new Date(viewYear, viewMonth + delta, 1);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  monthSelect.value = viewMonth;
  yearInput.value = viewYear;
  renderMonth();
}

// ----------------- Render calendario -----------------
function weekdayHeader() {
  const labels = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  const header = labels.map(lbl =>
    `<div class="bg-slate-50 font-semibold text-center py-2">${lbl}</div>`).join('');
  return header;
}

async function fetchMonth(year, month1to12) {
  const res = await fetch(`/api/events?year=${year}&month=${month1to12}`);
  if (!res.ok) throw new Error('Error al cargar eventos del mes');
  return await res.json();
}

async function renderMonth() {
  // Cargar eventos del mes (cache simple)
  monthEventsCache = await fetchMonth(viewYear, viewMonth+1);

  // Cabecera de días
  calendarGrid.innerHTML = weekdayHeader();

  // Calcular días
  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7; // 0 Lunes ... 6 Domingo
  const daysInMonth = new Date(viewYear, viewMonth+1, 0).getDate();

  // Huecos previos
  for (let i=0; i<startWeekday; i++) {
    calendarGrid.insertAdjacentHTML('beforeend', `<div class="bg-white h-24 md:h-28"></div>`);
  }

  // Días del mes
  for (let day=1; day<=daysInMonth; day++) {
    
    const dateStr = `${viewYear}-${String(viewMonth+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const events = monthEventsCache.filter(e => e.date === dateStr)
                                   .sort((a,b)=>a.time.localeCompare(b.time));

    const isSelected = selectedDate === dateStr;
    const isToday = dateStr === formatDateYMD(new Date());

    const liEvents = events.slice(0,3).map(e => {
      const passed = compareDateTime(e.date, e.time);
      const line = passed ? 'line-through opacity-60' : '';
      const color = e.priority === 'high' ? 'border-red-200 bg-red-50'
                  : e.priority === 'medium' ? 'border-yellow-200 bg-yellow-50'
                  : 'border-green-200 bg-green-50';
      return `<div class="text-[11px] md:text-xs px-2 py-1 border rounded-lg ${color} ${line} truncate" title="${e.time} · ${e.title}">
        ${e.time} ${e.title}
      </div>`;
    }).join('');

    const more = events.length > 3 ? `<div class="text-[11px] text-slate-500">+${events.length-3} más</div>` : '';

    const ring = isSelected ? 'ring-2 ring-blue-500' : '';
    const todayMark = isToday ? 'border-blue-400' : 'border-transparent';

    calendarGrid.insertAdjacentHTML('beforeend', `
      <button
        class="bg-white h-24 md:h-28 p-2 text-left hover:bg-slate-50 focus:bg-slate-50 border-l-4 ${todayMark} ${ring}"
        data-date="${dateStr}"
        aria-label="Día ${day} ${monthNames[viewMonth]} ${viewYear}">
        <div class="text-sm font-semibold">${day}</div>
        <div class="mt-1 space-y-1">${liEvents}${more}</div>
      </button>
    `);
  }
  // --- Rellena huecos posteriores para completar la última fila ---
const totalCells = startWeekday + daysInMonth;          // celdas previas + días pintados
const trailing = (7 - (totalCells % 7)) % 7;            // cuántas faltan para múltiplo de 7
for (let i = 0; i < trailing; i++) {
  calendarGrid.insertAdjacentHTML(
    'beforeend',
    `<div class="bg-white h-24 md:h-28"></div>`
  );
}


  // Click en día -> abre modal de eventos del día
  $$('#calendarGrid [data-date]').forEach(btn => {
    btn.addEventListener('click', async () => {
      selectedDate = btn.getAttribute('data-date');
      await renderMonth();   // repinta para resaltar selección
      openDayDialog();       // muestra modal del día
    });
  });
}

// ----------------- Datos por día -----------------
async function fetchDay(dateStr) {
  const res = await fetch(`/api/events/${dateStr}`);
  if (!res.ok) throw new Error('Error al cargar eventos del día');
  return await res.json();
}

// ----------------- Modal de eventos del día -----------------
async function openDayDialog() {
  dayDialogDate.textContent = selectedDate;
  await renderDayDialogList();
  dayDialog.showModal();
}

async function renderDayDialogList() {
  const events = await fetchDay(selectedDate);
  if (!events.length) {
    dayEventsList.innerHTML = '';
    dayEmpty.classList.remove('hidden');
    return;
  }
  dayEmpty.classList.add('hidden');
  dayEventsList.innerHTML = events.map(e => {
    const passed = compareDateTime(e.date, e.time);
    const line = passed ? 'line-through opacity-60' : '';
    const prClass = e.priority === 'high' ? 'text-red-700 bg-red-50 border-red-200'
                : e.priority === 'medium' ? 'text-yellow-700 bg-yellow-50 border-yellow-200'
                : 'text-green-700 bg-green-50 border-green-200';
    return `
      <li class="border rounded-xl bg-white p-3 flex items-center justify-between gap-3">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-2 px-2 py-1 rounded-lg border ${prClass}">
              ${priorityDot(e.priority)} ${e.priority === 'high' ? 'Alta' : e.priority === 'medium' ? 'Media' : 'Baja'}
            </span>
            <span class="text-sm text-slate-500">${e.time}</span>
          </div>
          <div class="mt-1 text-base font-medium truncate ${line}">${e.title}</div>
        </div>
        <div class="flex items-center gap-2">
          <button class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200" data-edit="${e.id}">Modificar</button>
          <button class="px-3 py-2 rounded-xl bg-rose-600 text-white hover:bg-rose-700" data-del="${e.id}">Eliminar</button>
        </div>
      </li>
    `;
  }).join('');

  // Acciones dentro del modal del día
  $$('[data-edit]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-edit');
      const events = await fetchDay(selectedDate);
      const ev = events.find(x => x.id === id);
      if (!ev) return;
      openDialogEdit(ev); // reusar el diálogo de crear/editar
    });
  });
  $$('[data-del]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-del');
      if (!confirm('¿Eliminar este evento?')) return;
      const res = await fetch(`/api/events/${id}`, { method: 'DELETE' });
      if (res.status === 204) {
        await renderMonth();
        await renderDayDialogList(); // refresca lista del modal
      } else {
        alert('No se pudo eliminar.');
      }
    });
  });
}

// ----------------- Diálogo Crear/Editar -----------------
function openDialogCreate(dateStr) {
  dialogTitle.textContent = 'Nuevo evento';
  eventId.value = '';
  eventDate.value = dateStr;
  eventTime.value = '';
  eventPriority.value = 'medium';
  eventTitle.value = '';
  formError.classList.add('hidden');
  dialog.showModal();
  eventTitle.focus();
}

function openDialogEdit(ev) {
  dialogTitle.textContent = 'Modificar evento';
  eventId.value = ev.id;
  eventDate.value = ev.date;
  eventTime.value = ev.time;
  eventPriority.value = ev.priority;
  eventTitle.value = ev.title;
  formError.classList.add('hidden');
  dialog.showModal();
  eventTitle.focus();
}

async function onSubmitEvent(e) {
  e.preventDefault();
  formError.classList.add('hidden');

  const payload = {
    date: eventDate.value,
    time: eventTime.value,
    title: eventTitle.value.trim(),
    priority: eventPriority.value
  };

  // ✅ Validar que no sea fecha pasada
  const today = formatDateYMD(new Date());
  if (payload.date < today) {
    showFormError('No se pueden registrar eventos en fechas pasadas.');
    return;
  }

  try {
    let res;
    if (eventId.value) {
      res = await fetch(`/api/events/${eventId.value}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    if (res.status === 409) {
      const { error } = await res.json();
      showFormError(error || 'Conflicto de horario.');
      return;
    }
    if (!res.ok) {
      const { error } = await res.json().catch(()=>({error:'Error'}));
      showFormError(error || 'Error al guardar.');
      return;
    }

    dialog.close();
    await renderMonth();
    if (dayDialog.hasAttribute('open')) {
      await renderDayDialogList();
    }
  } catch (err) {
    showFormError('No se pudo conectar con el servidor.');
  }
}


function showFormError(msg) {
  formError.textContent = msg;
  formError.classList.remove('hidden');
}

// ----------------- Soporte <dialog> y boot -----------------
// Polyfill básico para <dialog> en navegadores que no lo soportan:
(function ensureDialog() {
  if (typeof HTMLDialogElement === 'function') return; // soportado
  const dialogs = document.getElementsByTagName('dialog');
  for (const d of dialogs) {
    d.showModal = function () { this.setAttribute('open', ''); document.body.style.overflow = 'hidden'; };
    d.close = function () { this.removeAttribute('open'); document.body.style.overflow = ''; };
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  try {
    initControls();
  } catch (err) {
    console.error('Error inicializando UI:', err);
    const host = document.querySelector('main') || document.body;
    const warn = document.createElement('pre');
    warn.style.color = 'crimson';
    warn.textContent = 'Error inicializando la interfaz:\n' + (err && err.message ? err.message : err);
    host.prepend(warn);
  }
});

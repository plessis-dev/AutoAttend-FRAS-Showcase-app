/* AutoAttend console — browser-local prototype.
   Recognition outcomes are simulated. Face presence uses the browser's
   built-in FaceDetector (Shape Detection API) where it is available. */

const STORAGE_KEY = 'autoattend-state-v2';
const SESSION_DATE = '26 Nov 2026';
const COURSES = { 'Computer Networks': 'CSIT-301', 'Database Management': 'CSIT-305' };

const SEED_PEOPLE = [
  ['Aarav Mehta','CSIT-2026-001',96,'active'],['Aditi Rao','CSIT-2026-002',94,'active'],['Arjun Nair','CSIT-2026-003',91,'active'],['Diya Verma','CSIT-2026-004',89,'active'],['Ishaan Gupta','CSIT-2026-005',97,'active'],['Kavya Singh','CSIT-2026-006',93,'active'],['Meera Joshi','CSIT-2026-007',88,'active'],['Neel Shah','CSIT-2026-008',90,'active'],['Riya Malhotra','CSIT-2026-009',95,'active'],['Samar Khan','CSIT-2026-010',86,'active'],['Tanya Bose','CSIT-2026-011',92,'active'],['Vivaan Das','CSIT-2026-012',98,'active'],['Anaya Iyer','CSIT-2026-013',91,'active'],['Dev Patel','CSIT-2026-014',87,'active'],['Ira Kulkarni','CSIT-2026-015',94,'active'],['Kabir Roy','CSIT-2026-016',90,'active'],['Mahi Chawla','CSIT-2026-017',89,'active'],['Naman Jain','CSIT-2026-018',95,'active'],['Pari Sethi','CSIT-2026-019',88,'active'],['Reyansh Gill','CSIT-2026-020',92,'active'],['Saanvi Arora','CSIT-2026-021',96,'active'],['Shaurya Bhat','CSIT-2026-022',90,'active'],['Siya Menon','CSIT-2026-023',93,'active'],['Vihaan Reddy','CSIT-2026-024',87,'active'],['Zara Sheikh','CSIT-2026-025',95,'active'],['Advik Soni','CSIT-2026-026',91,'active'],['Myra Dutta','CSIT-2026-027',89,'active'],['Pranav Saxena','CSIT-2026-028',94,'active'],['Sara Thomas','CSIT-2026-029',92,'active'],['Yuvan Mishra','CSIT-2026-030',90,'active']
];

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const clockFrom = seconds => [3600, 60, 1].map((d, i) => String(Math.floor(seconds / d) % (i ? 60 : 24)).padStart(2, '0')).join(':');
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const SEED_PERSONS = SEED_PEOPLE.map((p, i) => ({ id: i + 1, name: p[0], roll: p[1], quality: p[2], status: p[3], course: 'B.Tech CSIT', consent: true }));

// Historical runs for 26 Nov. Rolls listed are the students present in that run.
function seedRun(runId, startSec, stepSec, rolls, reviewedRolls = []) {
  return rolls.map((n, i) => {
    const p = SEED_PERSONS[n - 1];
    return { id: `${runId}-${n}`, runId, name: p.name, roll: p.roll, time: clockFrom(startSec + i * stepSec),
      confidence: p.quality, decision: reviewedRolls.includes(n) ? 'reviewed' : 'confirmed', date: SESSION_DATE };
  });
}

const DEFAULT_DATA = {
  people: SEED_PERSONS,
  runs: [
    { id: 'run-cn-0926', name: 'Computer Networks', code: 'CSIT-301', date: SESSION_DATE, status: 'closed', started: '09:56:00', ended: '10:17:00' },
    { id: 'run-db-0926', name: 'Database Management', code: 'CSIT-305', date: SESSION_DATE, status: 'closed', started: '11:00:00', ended: '11:19:00' }
  ],
  // Computer Networks: 26 present, 2 pending review (Riya, Samar), 2 absent (Sara, Yuvan).
  // Database Management: 27 present, 3 absent.
  records: [
    ...seedRun('run-cn-0926', 9 * 3600 + 58 * 60, 45, range(1, 28).filter(n => n !== 9 && n !== 10), [4]),
    ...seedRun('run-db-0926', 11 * 3600 + 5 * 60, 40, range(1, 27), [7])
  ],
  reviews: [
    { id: 1, runId: 'run-cn-0926', name: 'Samar Khan', roll: 'CSIT-2026-010', confidence: 79, time: '10:06:42', reason: 'Pose variation · threshold not met' },
    { id: 2, runId: 'run-cn-0926', name: 'Riya Malhotra', roll: 'CSIT-2026-009', confidence: 81, time: '10:08:15', reason: 'Similar candidate score · manual check required' }
  ],
  audit: [
    { type: 'session', title: 'Session prepared', detail: 'Computer Networks · CSIT-301', actor: 'Dr. Ananya Kapoor', time: 'Today, 09:56' },
    { type: 'record', title: 'Attendance confirmed', detail: 'Aarav Mehta · 96% simulated confidence', actor: 'Recognition service', time: 'Today, 09:58' },
    { type: 'review', title: 'Observation sent for review', detail: 'Samar Khan · below decision threshold', actor: 'Recognition service', time: 'Today, 10:06' },
    { type: 'correction', title: 'Attendance record corrected', detail: 'Diya Verma · verified by class register', actor: 'Dr. Ananya Kapoor', time: 'Yesterday, 14:22' },
    { type: 'export', title: 'Session report exported', detail: 'Database Management · CSV', actor: 'Dr. Ananya Kapoor', time: 'Yesterday, 12:01' }
  ],
  attendanceWeek: [82, 88, 84, 91, 87, 93, 87]
};

let state = loadState();
let activeView = 'overview';
let session = { active: false, runId: null, start: null, timer: null, scanIndex: 0 };
let mediaStream = null;
let facingMode = 'user';
let faceKind = 'off';
let faceTimer = null;
let faceDetector = null;
let detecting = false;
let recognizing = false;

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const initials = name => name.split(' ').map(x => x[0]).slice(0, 2).join('');
const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const safe = value => String(value).replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.runs)) {
      // A run left "live" by a closed tab was never closed; mark it closed.
      saved.runs.forEach(r => { if (r.status === 'live') { r.status = 'closed'; r.ended = r.ended || '—'; } });
      return saved;
    }
  } catch { /* fall through to defaults */ }
  return structuredClone(DEFAULT_DATA);
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function toast(message) { const node = document.createElement('div'); node.className = 'toast'; node.textContent = message; $('#toastRegion').append(node); setTimeout(() => node.remove(), 3200); }
function addAudit(type, title, detail, actor = 'Dr. Ananya Kapoor') {
  state.audit.unshift({ type, title, detail, actor, time: `Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` });
  saveState(); renderAudit(); renderRecent();
}

/* ---------- Attendance model ---------- */
const runById = id => state.runs.find(r => r.id === id);
const isPresentRecord = r => r.decision === 'confirmed' || r.decision === 'reviewed';
const runRecords = runId => state.records.filter(r => r.runId === runId && isPresentRecord(r));
const runPending = runId => state.reviews.filter(r => r.runId === runId);
const STATUS_META = { present: ['Present', 'success'], pending: ['Pending review', 'warning'], absent: ['Absent', 'danger'] };
const STATUS_ORDER = { present: 0, pending: 1, absent: 2 };

// Every active student is present, pending review, or absent for a given run.
function rosterFor(runId) {
  const presentByRoll = new Map(runRecords(runId).map(r => [r.roll, r]));
  const pendingRolls = new Set(runPending(runId).map(r => r.roll));
  return state.people.filter(p => p.status === 'active').map(person => {
    const record = presentByRoll.get(person.roll) || null;
    const status = record ? 'present' : pendingRolls.has(person.roll) ? 'pending' : 'absent';
    return { person, record, status };
  });
}
function rosterCounts(runId) {
  const roster = rosterFor(runId);
  const count = s => roster.filter(x => x.status === s).length;
  return { total: roster.length, present: count('present'), pending: count('pending'), absent: count('absent') };
}
function statusBadge(status, decision) {
  const [label, tone] = STATUS_META[status];
  return `<span class="status-badge ${tone}">${label}</span>${decision === 'reviewed' ? ' <small class="muted">reviewed</small>' : ''}`;
}

/* ---------- Navigation and overview ---------- */
function switchView(view) {
  activeView = view;
  $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  $$('.nav-item[data-view]').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  $('#breadcrumb').textContent = ({ overview: 'Overview', live: 'Live session', people: 'People', review: 'Review queue', reports: 'Reports', audit: 'Audit log', privacy: 'Privacy & security' })[view];
  $('#sidebar').classList.remove('open');
  if (view === 'reports') renderReports();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderChart() {
  const labels = ['Fri', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Today'];
  $('#attendanceChart').innerHTML = state.attendanceWeek.map((v, i) => `<div class="bar-col" title="${v}%"><div class="bar" style="height:${v}%"></div><small>${labels[i]}</small></div>`).join('');
}
function renderRecent() {
  $('#recentActivity').innerHTML = state.audit.slice(0, 5).map(a => `<div class="activity-item"><div class="activity-avatar">${a.type === 'record' ? '✓' : a.type === 'review' ? '◇' : a.type === 'export' ? '⇩' : '◉'}</div><div><strong>${safe(a.title)}</strong><p>${safe(a.detail)}</p></div><time>${safe(a.time.replace('Today, ', ''))}</time></div>`).join('');
}
function updateCounts() {
  const active = state.people.filter(p => p.status === 'active').length;
  $('#peopleCount').textContent = state.people.length;
  $('#reviewCount').textContent = state.reviews.length;
  $('#metricReview').textContent = state.reviews.length;
  $('#metricStudents').textContent = active;
}

/* ---------- People ---------- */
function renderPeople() {
  const query = $('#peopleSearch').value.toLowerCase(), status = $('#peopleStatus').value;
  const rows = state.people.filter(p => (status === 'all' || p.status === status) && (`${p.name} ${p.roll}`.toLowerCase().includes(query)));
  $('#peopleTable').innerHTML = rows.map(p => `<tr><td><div class="person-cell"><div class="avatar">${initials(p.name)}</div><strong>${safe(p.name)}</strong></div></td><td>${safe(p.roll)}</td><td>${safe(p.course)}</td><td><div class="quality-bar"><span><i style="width:${p.quality}%"></i></span><b>${p.quality}%</b></div></td><td><span class="status-badge success">Recorded</span></td><td><span class="status-badge ${p.status === 'active' ? 'success' : 'danger'}">${p.status}</span></td><td><button class="row-menu" data-toggle-person="${p.id}" title="Toggle active status">···</button></td></tr>`).join('') || '<tr><td colspan="7">No matching people found.</td></tr>';
  $$('[data-toggle-person]').forEach(b => b.onclick = () => {
    const p = state.people.find(x => x.id === +b.dataset.togglePerson);
    p.status = p.status === 'active' ? 'inactive' : 'active';
    addAudit('identity', `Identity ${p.status}`, `${p.name} · ${p.roll}`);
    saveState(); renderPeople(); updateCounts(); updateSessionUI(); renderReports();
    toast(`${p.name} marked ${p.status}.`);
  });
}

/* ---------- Review queue ---------- */
function renderReviews() {
  $('#reviewGrid').innerHTML = state.reviews.length ? state.reviews.map(r => {
    const run = runById(r.runId);
    return `<article class="review-card"><div class="review-top"><div><p class="eyebrow">OBSERVATION ${String(r.id).slice(-3).padStart(3, '0')}</p><h3>${safe(r.time)} · ${safe(run ? run.code : 'Camera 01')}</h3></div><span class="status-badge warning">${r.confidence}% confidence</span></div><div class="review-visual"><div class="face-outline"><span></span></div></div><div class="candidate"><div class="avatar">${initials(r.name)}</div><div><strong>Suggested: ${safe(r.name)}</strong><small>${safe(r.roll)} · ${safe(r.reason)}</small></div></div><div class="review-actions"><button class="secondary" data-reject="${r.id}">Reject match</button><button class="primary" data-approve="${r.id}">Approve identity</button></div></article>`;
  }).join('') : '<article class="panel empty-state" style="grid-column:1/-1"><div>✓</div><p>Review queue is clear</p><small>Uncertain observations will appear here.</small></article>';
  $$('[data-approve]').forEach(b => b.onclick = () => resolveReview(+b.dataset.approve, true));
  $$('[data-reject]').forEach(b => b.onclick = () => resolveReview(+b.dataset.reject, false));
}
function resolveReview(id, approved) {
  const item = state.reviews.find(r => r.id === id);
  if (!item) return;
  const alreadyPresent = runRecords(item.runId).some(r => r.roll === item.roll);
  if (approved && !alreadyPresent) {
    state.records.unshift({ id: uid(), runId: item.runId, name: item.name, roll: item.roll, time: item.time, confidence: item.confidence, decision: 'reviewed', date: SESSION_DATE });
    addAudit('review', 'Uncertain match approved', `${item.name} · operator verified identity`);
  } else if (approved) {
    addAudit('review', 'Uncertain match approved', `${item.name} · already present, no duplicate created`);
  } else {
    addAudit('review', 'Uncertain match rejected', `${item.name} · no attendance record created`);
  }
  state.reviews = state.reviews.filter(r => r.id !== id);
  saveState(); renderReviews(); renderReports(); updateCounts(); updateSessionUI();
  toast(approved ? 'Attendance approved and recorded.' : 'Observation rejected. No record created.');
}

/* ---------- Reports ---------- */
function populateReportSessions() {
  const sel = $('#reportSession');
  // Keep the user's choice after the first build; the first build defaults to the latest run.
  const current = sel.dataset.populated ? sel.value : '';
  sel.dataset.populated = '1';
  sel.innerHTML = '<option value="all">All sessions</option>' + [...state.runs].reverse().map(r =>
    `<option value="${safe(r.id)}">${safe(r.name)} · ${safe(r.code)}${r.status === 'live' ? ' (live)' : ''}</option>`).join('');
  // Default to the most recent run; keep the user's choice when it still exists.
  sel.value = [...sel.options].some(o => o.value === current) ? current : (state.runs.at(-1)?.id || 'all');
}
function reportRows() {
  const q = $('#reportSearch').value.toLowerCase(), runId = $('#reportSession').value, status = $('#reportStatus').value;
  let rows;
  if (runId === 'all') {
    rows = state.records.filter(isPresentRecord).map(r => ({ name: r.name, roll: r.roll, run: runById(r.runId), date: r.date, time: r.time, confidence: r.confidence, status: 'present', record: r }));
    rows.sort((a, b) => (a.run?.date || '').localeCompare(b.run?.date || '') || a.time.localeCompare(b.time));
  } else {
    const run = runById(runId);
    rows = rosterFor(runId)
      .map(x => ({ name: x.person.name, roll: x.person.roll, run, date: run?.date || SESSION_DATE, time: x.record?.time || '—', confidence: x.record ? x.record.confidence : null, status: x.status, record: x.record }))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.roll.localeCompare(b.roll));
  }
  return rows.filter(r => (status === 'all' || r.status === status) && `${r.name} ${r.roll}`.toLowerCase().includes(q));
}
function renderReports() {
  populateReportSessions();
  const runId = $('#reportSession').value, status = $('#reportStatus').value;
  const rows = reportRows();
  const emptyText = runId === 'all' && status !== 'all' && status !== 'present'
    ? 'Select a session to see absent or pending students.'
    : 'No records match the filters.';
  $('#reportTable').innerHTML = rows.map(r => `<tr><td><div class="person-cell"><div class="avatar">${initials(r.name)}</div><strong>${safe(r.name)}</strong></div></td><td>${safe(r.roll)}</td><td>${safe(r.run?.name || '—')}</td><td>${safe(r.date)} · ${safe(r.time)}</td><td>${r.confidence == null ? '—' : `<b>${r.confidence}%</b>`}</td><td>${statusBadge(r.status, r.record?.decision)}</td><td>${r.record ? `<button class="row-menu" data-correct="${safe(r.record.id)}" title="Correct record">···</button>` : ''}</td></tr>`).join('')
    || `<tr><td colspan="7">${emptyText}</td></tr>`;
  $$('[data-correct]').forEach(b => b.onclick = () => correctRecord(b.dataset.correct));

  const counts = runId === 'all' ? null : rosterCounts(runId);
  $('#reportPresent').textContent = counts ? counts.present : state.records.filter(isPresentRecord).length;
  $('#reportAbsent').textContent = counts ? counts.absent : '—';
  const ratios = state.runs.map(run => { const c = rosterCounts(run.id); return c.total ? c.present / c.total : 0; });
  const average = ratios.length ? (ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100 : 0;
  $('#reportAverage').textContent = `${average.toFixed(1)}%`;
  $('#reportAverageSub').textContent = `Across ${state.runs.length} recorded sessions`;
  $('#reportCorrections').textContent = state.records.filter(r => r.decision === 'reviewed').length;
}
function correctRecord(id) {
  const r = state.records.find(x => x.id === id);
  if (!r) return;
  const reason = prompt(`Correction reason for ${r.name}:`);
  if (!reason?.trim()) return;
  r.decision = 'reviewed';
  addAudit('correction', 'Attendance record corrected', `${r.name} · ${reason.trim()}`);
  saveState(); renderReports(); updateCounts(); updateSessionUI();
  toast('Correction saved with audit reason.');
}

/* ---------- Audit ---------- */
function renderAudit() {
  const symbols = { session: '◉', record: '✓', review: '◇', correction: '✎', export: '⇩', identity: '♙' };
  $('#auditTimeline').innerHTML = state.audit.map(a => `<div class="audit-event"><div><div class="audit-symbol">${symbols[a.type] || '•'}</div><div><strong>${safe(a.title)}</strong><p>${safe(a.detail)}</p></div></div><span>${safe(a.actor)}</span><time>${safe(a.time)}</time></div>`).join('');
}

/* ---------- Live session ---------- */
function renderRoster() {
  const box = $('#miniRoster');
  if (!session.active) { box.innerHTML = '<p class="muted">Start a session to mark each student present, pending or absent.</p>'; return; }
  const roster = rosterFor(session.runId).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.person.roll.localeCompare(b.person.roll));
  box.innerHTML = roster.map(({ person, record, status }) => `<div class="roster-row ${status}"><div class="avatar">${initials(person.name)}</div><span><strong>${safe(person.name)}</strong><small>${safe(person.roll)}</small></span><span class="roster-state">${statusBadge(status)}<time>${record ? safe(record.time) : '—'}</time></span></div>`).join('');
}
function updateSessionUI() {
  const live = session.active, run = runById(session.runId);
  $('#sessionAction').textContent = live ? 'Session running' : 'Start session';
  $('#sessionAction').disabled = live;
  $('#sessionSelect').disabled = live;
  $('#closeSession').classList.toggle('hidden', !live);
  $('#navLiveDot').classList.toggle('hidden', !live);
  $('#sessionStatusTitle').textContent = live ? run.name : 'Not started';
  $('#sessionStatusBadge').textContent = live ? 'Live' : 'Idle';
  $('#sessionStatusBadge').className = `status-badge ${live ? 'success' : ''}`;
  const enrolled = state.people.filter(p => p.status === 'active').length;
  const c = live ? rosterCounts(session.runId) : { present: 0, absent: 0, pending: 0 };
  $('#sessionPresent').textContent = c.present;
  $('#sessionAbsent').textContent = live ? c.absent : '—';
  $('#sessionPending').textContent = c.pending;
  $('#sessionEnrolled').textContent = enrolled;
  $('#sessionProgress').style.width = `${enrolled ? Math.round((c.present / enrolled) * 100) : 0}%`;
  renderRoster();
  updateRecognizeGate();
}
function startSession() {
  if (session.active) return;
  const name = $('#sessionSelect').value, code = COURSES[name] || '';
  const run = { id: `run-${uid()}`, name, code, date: SESSION_DATE, status: 'live', started: nowTime(), ended: null };
  state.runs.push(run);
  session = { active: true, runId: run.id, start: Date.now(), timer: null, scanIndex: 0 };
  session.timer = setInterval(() => {
    const seconds = Math.floor((Date.now() - session.start) / 1000);
    $('#sessionTimer').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }, 1000);
  addAudit('session', 'Attendance session started', `${name} · ${code}`);
  saveState(); updateSessionUI(); renderReports();
  toast('Session is live. Students are marked absent until recognised.');
}
function closeSession() {
  if (!session.active) return;
  const run = runById(session.runId), c = rosterCounts(session.runId);
  run.status = 'closed';
  run.ended = nowTime();
  clearInterval(session.timer);
  session = { active: false, runId: null, start: null, timer: null, scanIndex: session.scanIndex };
  addAudit('session', 'Attendance session closed', `${run.name} · ${c.present} present · ${c.absent} absent · ${c.pending} pending review`);
  saveState(); updateSessionUI(); renderReports();
  toast(`Session closed: ${c.present} present, ${c.absent} absent.`);
}

const scanOutcomes = [
  { kind: 'confirmed', name: 'Aarav Mehta', roll: 'CSIT-2026-001', confidence: 96 },
  { kind: 'confirmed', name: 'Aditi Rao', roll: 'CSIT-2026-002', confidence: 94 },
  { kind: 'uncertain', name: 'Samar Khan', roll: 'CSIT-2026-010', confidence: 79 },
  { kind: 'unknown', name: 'Unknown visitor', roll: 'No enrolled identity', confidence: 46 },
  { kind: 'confirmed', name: 'Arjun Nair', roll: 'CSIT-2026-003', confidence: 91 },
  { kind: 'duplicate', name: 'Aarav Mehta', roll: 'CSIT-2026-001', confidence: 97 }
];
// Recognition is blocked only when a camera is on, the browser can detect faces,
// and the frame does not contain exactly one face.
const FACE_GATED = ['searching', 'none', 'many'];
function updateRecognizeGate() {
  if (recognizing) return;
  const button = $('#recognizeButton');
  const waitingForFace = session.active && FACE_GATED.includes(faceKind);
  button.disabled = !session.active || waitingForFace;
  button.title = !session.active ? 'Start a session first' : waitingForFace ? 'Waiting for exactly one face in frame' : '';
}
function recognize() {
  if (!session.active || recognizing) return;
  recognizing = true;
  const button = $('#recognizeButton');
  button.disabled = true;
  button.textContent = 'Processing…';
  $('#scanLine').classList.remove('hidden');
  $('#recognitionOverlay').classList.remove('hidden');
  $('#matchChip').textContent = 'Detecting and comparing…';
  setTimeout(() => {
    const o = scanOutcomes[session.scanIndex++ % scanOutcomes.length];
    recognizing = false;
    button.textContent = 'Recognize next';
    $('#scanLine').classList.add('hidden');
    handleOutcome(o);
  }, 1200);
}
function handleOutcome(o) {
  if (!session.active) return;
  const runId = session.runId, time = nowTime();
  const alreadyPresent = runRecords(runId).some(r => r.roll === o.roll);
  let kind = o.kind;
  if (kind === 'duplicate' && !alreadyPresent) kind = 'confirmed';   // first sighting this run
  if (kind === 'confirmed' && alreadyPresent) kind = 'duplicate';    // second sighting: keep one entry
  let badge = 'success', title = 'Attendance confirmed', note = 'Student marked present for this session.';
  if (kind === 'confirmed') {
    state.records.unshift({ id: uid(), runId, name: o.name, roll: o.roll, time, confidence: o.confidence, decision: 'confirmed', date: SESSION_DATE });
    addAudit('record', 'Attendance confirmed', `${o.name} · ${o.confidence}% simulated confidence`);
  } else if (kind === 'uncertain') {
    badge = 'warning'; title = 'Manual review required'; note = 'Pending review · not yet marked present.';
    if (!state.reviews.some(r => r.roll === o.roll && r.runId === runId)) state.reviews.unshift({ id: Date.now(), runId, name: o.name, roll: o.roll, confidence: o.confidence, time, reason: 'Below calibrated decision threshold' });
    addAudit('review', 'Observation sent for review', `${o.name} · ${o.confidence}% confidence`);
  } else if (kind === 'unknown') {
    badge = 'danger'; title = 'Unknown face'; note = 'No enrolled identity met the threshold.';
    addAudit('review', 'Unknown observation rejected', 'No attendance record created');
  } else {
    badge = 'warning'; title = 'Duplicate prevented'; note = 'Existing entry preserved; count unchanged.';
    addAudit('record', 'Duplicate attendance prevented', `${o.name} · existing session record retained`);
  }
  saveState();
  $('#matchChip').textContent = title;
  $('#latestResult').className = 'result-card';
  $('#latestResult').innerHTML = `<div class="result-avatar">${initials(o.name)}</div><h3>${safe(o.name)}</h3><p>${safe(o.roll)}</p><span class="status-badge ${badge}">${safe(title)}</span><p class="confidence">${o.confidence}% simulated confidence</p><small>${safe(note)}</small>`;
  renderReviews(); renderReports(); updateCounts(); updateSessionUI();
  setTimeout(() => $('#recognitionOverlay').classList.add('hidden'), 1200);
  toast(title);
}

/* ---------- Face detection status ---------- */
const FACE_STATES = {
  off: { title: 'Camera off', detail: 'Simulation mode · no face check', tone: 'muted' },
  unsupported: { title: 'Detection unavailable', detail: 'This browser has no face detector · simulation only', tone: 'warning' },
  searching: { title: 'Searching…', detail: 'Looking for a face in frame', tone: 'muted' },
  none: { title: 'No face detected', detail: 'Bring one person into frame', tone: 'warning' },
  one: { title: 'Face detected', detail: 'One face in frame · ready to recognise', tone: 'success' },
  many: { title: 'Multiple faces', detail: 'Keep one person in frame', tone: 'danger' },
  error: { title: 'Detection error', detail: 'Check camera access, then refresh', tone: 'danger' }
};
function setFace(kind) {
  faceKind = kind;
  const s = FACE_STATES[kind], el = $('#faceStatus');
  el.className = `face-status ${s.tone}`;
  el.querySelector('b').textContent = s.title;
  el.querySelector('small').textContent = s.detail;
  updateRecognizeGate();
}
function startFaceDetection() {
  clearInterval(faceTimer);
  faceTimer = null;
  if (!('FaceDetector' in window)) { setFace('unsupported'); return; }
  try {
    faceDetector = faceDetector || new window.FaceDetector({ fastMode: true, maxDetectedFaces: 5 });
  } catch {
    setFace('unsupported'); return;
  }
  setFace('searching');
  faceTimer = setInterval(detectFaces, 500);
}
function stopFaceDetection() {
  clearInterval(faceTimer);
  faceTimer = null;
  setFace('off');
}
async function detectFaces() {
  const video = $('#cameraVideo');
  if (detecting || !mediaStream || !faceDetector || video.readyState < 2) return;
  detecting = true;
  try {
    const count = (await faceDetector.detect(video)).length;
    const next = count === 0 ? 'none' : count === 1 ? 'one' : 'many';
    if (next !== faceKind) setFace(next);
  } catch {
    if (faceKind !== 'error') setFace('error');
  } finally {
    detecting = false;
  }
}

/* ---------- Camera ---------- */
async function toggleCamera() {
  if (mediaStream) { stopCamera(); return; }
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
    $('#cameraVideo').srcObject = mediaStream;
    $('#cameraVideo').classList.add('active');
    $('#cameraPlaceholder').classList.add('hidden');
    $('.camera-indicator').classList.add('active');
    $('#cameraState').textContent = 'Live preview · not recorded';
    $('#toggleCamera').textContent = 'Disable camera';
    toast('Camera preview enabled. No image is stored.');
    startFaceDetection();
  } catch {
    $('#cameraState').textContent = 'Camera unavailable · simulation ready';
    toast('Camera access was unavailable. Simulation remains fully usable.');
    setFace('off');
  }
}
function stopCamera() {
  mediaStream?.getTracks().forEach(t => t.stop());
  mediaStream = null;
  $('#cameraVideo').classList.remove('active');
  $('#cameraVideo').srcObject = null;
  $('#cameraPlaceholder').classList.remove('hidden');
  $('.camera-indicator').classList.remove('active');
  $('#cameraState').textContent = 'Preview not started';
  $('#toggleCamera').textContent = 'Enable camera';
  stopFaceDetection();
}
async function flipCamera() { facingMode = facingMode === 'user' ? 'environment' : 'user'; if (mediaStream) { stopCamera(); await toggleCamera(); } }

/* ---------- Export ---------- */
function csvDownload(filename, rows) {
  const csv = rows.map(row => row.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
function exportAttendance() {
  const runId = $('#reportSession').value, run = runById(runId);
  const slug = run ? `${run.name}-${run.date}`.toLowerCase().replace(/\s+/g, '-') : 'all-sessions';
  const rows = reportRows();
  const label = { present: 'Present', absent: 'Absent', pending: 'Pending review' };
  csvDownload(`autoattend-${slug}.csv`, [
    ['Name', 'Roll number', 'Session', 'Date', 'Time', 'Confidence', 'Status'],
    ...rows.map(r => [r.name, r.roll, r.run?.name || '', r.date, r.time, r.confidence == null ? '' : `${r.confidence}%`,
      r.status === 'present' && r.record?.decision === 'reviewed' ? 'Present (reviewed)' : label[r.status]])
  ]);
  addAudit('export', 'Attendance report exported', `${rows.length} rows · CSV`);
  toast('Attendance CSV downloaded.');
}
function exportPeople() {
  csvDownload('autoattend-directory.csv', [['Name', 'Roll number', 'Course', 'Quality', 'Consent', 'Status'], ...state.people.map(p => [p.name, p.roll, p.course, `${p.quality}%`, p.consent ? 'Recorded' : 'Missing', p.status])]);
  addAudit('export', 'Identity directory exported', `${state.people.length} directory records · CSV`);
  toast('Directory CSV downloaded.');
}

/* ---------- Wiring ---------- */
$$('.nav-item[data-view]').forEach(n => n.addEventListener('click', () => switchView(n.dataset.view)));
$$('[data-view-link]').forEach(n => n.addEventListener('click', () => switchView(n.dataset.viewLink)));
$$('[data-go-live]').forEach(n => n.addEventListener('click', () => switchView('live')));
$('#menuButton').onclick = () => $('#sidebar').classList.toggle('open');
$('#peopleSearch').oninput = renderPeople;
$('#peopleStatus').onchange = renderPeople;
$('#reportSearch').oninput = renderReports;
$('#reportSession').onchange = renderReports;
$('#reportStatus').onchange = renderReports;
$('#openEnroll').onclick = () => $('#enrollModal').classList.remove('hidden');
$$('[data-close-modal]').forEach(b => b.onclick = () => $('#enrollModal').classList.add('hidden'));
$('#enrollModal').onclick = e => { if (e.target.id === 'enrollModal') e.currentTarget.classList.add('hidden'); };
$('#enrollForm').onsubmit = e => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  const person = { id: Date.now(), name: f.get('name').trim(), roll: f.get('roll').trim(), course: f.get('course'), quality: +f.get('quality'), status: 'active', consent: true };
  if (state.people.some(p => p.roll.toLowerCase() === person.roll.toLowerCase())) return toast('That roll number is already enrolled.');
  state.people.unshift(person);
  saveState();
  addAudit('identity', 'Student enrolled', `${person.name} · ${person.roll}`);
  renderPeople(); updateCounts(); updateSessionUI(); renderReports();
  $('#enrollModal').classList.add('hidden');
  e.currentTarget.reset();
  toast('Enrolment created successfully.');
};
$('#sessionAction').onclick = startSession;
$('#closeSession').onclick = closeSession;
$('#recognizeButton').onclick = recognize;
$('#toggleCamera').onclick = toggleCamera;
$('#flipCamera').onclick = flipCamera;
$('#exportAttendance').onclick = exportAttendance;
$('#exportPeople').onclick = exportPeople;
$('#printReport').onclick = () => { addAudit('export', 'Attendance report opened for print', 'Print-ready report view'); window.print(); };
$('#resetDemo').onclick = () => {
  if (!confirm('Reset all browser-local demo data?')) return;
  clearInterval(session.timer);
  session = { active: false, runId: null, start: null, timer: null, scanIndex: 0 };
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(DEFAULT_DATA);
  saveState(); renderAll(); toast('Demo data reset.');
};
window.addEventListener('beforeunload', stopCamera);

function renderAll() {
  renderChart(); renderRecent(); renderPeople(); renderReviews(); renderReports(); renderAudit(); updateCounts(); updateSessionUI();
}
renderAll();

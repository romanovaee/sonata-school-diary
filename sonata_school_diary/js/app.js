const USERKEY = 'sonataSchoolUser';

function currentUser() { try { return JSON.parse(localStorage.getItem(USERKEY)); } catch (e) { return null; } }
function setUser(u) { localStorage.setItem(USERKEY, JSON.stringify(u)); }
function logout() { localStorage.removeItem(USERKEY); location.href = 'index.html'; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;','<': '&lt;','>': '&gt;','"': '&quot;',"'": '&#39;'}[c])); }

function initHeader() {
    const u = currentUser(), login = document.getElementById('headerLogin'), profile = document.getElementById('headerProfile');
    if (u && login) { login.textContent = 'Выйти'; login.href = '#'; login.onclick = e => { e.preventDefault(); logout(); }; }
    if (profile) profile.style.display = u ? '' : 'none';
}

document.addEventListener('DOMContentLoaded', () => {
    initHeader();

    const loginForm = document.getElementById('loginForm');
    if (loginForm) loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value.trim().toLowerCase();
        const password = document.getElementById('password').value;
        try {
            const response = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
            const data = await response.json();
            if (!response.ok) { alert(data.error || 'Ошибка входа'); return; }
            setUser(data);
            location.href = (data.role === 'admin' || data.role === 'teacher') ? 'admin.html' : 'profile.html';
        } catch (err) { alert('Сервер не отвечает.'); }
    });

    const regForm = document.getElementById('registerForm');
    if (regForm) regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('fullName').value.trim();
        const email = document.getElementById('regEmail').value.trim().toLowerCase();
        const password = document.getElementById('regPassword').value;
        const instrument = document.getElementById('instrument').value.trim();
        try {
            const response = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, instrument }) });
            const data = await response.json();
            if (!response.ok) { alert(data.error || 'Ошибка регистрации'); return; }
            alert('Аккаунт создан! Теперь войдите.');
            location.href = 'login.html';
        } catch (err) { alert('Сервер не отвечает.'); }
    });

    renderPage();
});

function renderPage() {
    const u = currentUser();

    // --- РАСПИСАНИЕ ---
    if (document.getElementById('scheduleRows')) {
        fetch('/api/schedule').then(r => r.json()).then(rows => {
            document.getElementById('scheduleRows').innerHTML = rows.map(x => `<tr><td>${esc(x.day)}</td><td>${esc(x.time)}</td><td>${esc(x.subject)}</td><td>${esc(x.teacher)}</td><td>${esc(x.room)}</td></tr>`).join('');
        });

        if (u) {
            document.getElementById('loginNotice').style.display = 'none';
            document.getElementById('addPlanContainer').style.display = 'block';
            
            document.getElementById('addPersonalScheduleForm').onsubmit = async (e) => {
                e.preventDefault();
                const day = document.getElementById('psDay').value, time = document.getElementById('psTime').value, title = document.getElementById('psTitle').value;
                await fetch('/api/user/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: u.id, day, time, title }) });
                e.target.reset();
                loadPersonalSchedule(u.id);
            };
            loadPersonalSchedule(u.id);
        } else {
            document.getElementById('loginNotice').style.display = 'block';
            document.getElementById('addPlanContainer').style.display = 'none';
            document.getElementById('personalScheduleRows').innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">Войдите, чтобы увидеть планы</td></tr>';
        }
    }

    // --- ЗАДАНИЯ ---
    if (document.getElementById('assignmentList')) {
        fetch('/api/assignments').then(r => r.json()).then(rows => {
            document.getElementById('assignmentList').innerHTML = rows.map(x => `
                <article class="panel panel-pad" style="display:flex; flex-direction:column; justify-content:space-between; height: 100%;">
                    <div>
                        <div class="eyebrow">${esc(x.subject)} · до ${esc(x.due)}</div>
                        <h3 class="panel-title" style="margin-top:9px; ${x.done ? 'text-decoration: line-through; color: #999;' : ''}">${esc(x.title)}</h3>
                        <p class="muted small">${esc(x.description)}</p>
                    </div>
                    <div style="margin-top: 20px;">
                        ${u ? 
                            `<button class="button" onclick="window.toggleAssignment(${x.id})" style="width: 100%; background: ${x.done ? '#4CAF50' : '#fff'}; color: ${x.done ? '#fff' : '#171717'}; border-color: ${x.done ? '#4CAF50' : '#171717'};">
                                ${x.done ? '✓ Выполнено' : 'Отметить выполненным'}
                             </button>` : 
                            `<div class="notice" style="margin:0; text-align:center;">Войдите, чтобы отметить</div>`
                        }
                    </div>
                </article>
            `).join('');
        });
    }

    // --- ПОСЕЩАЕМОСТЬ ---
    if (document.getElementById('attendanceRows')) {
        fetch('/api/attendance').then(r => r.json()).then(rows => {
            document.getElementById('attendanceRows').innerHTML = rows.map(x => `<tr><td>${esc(x.date)}</td><td>${esc(x.subject)}</td><td>${esc(x.teacher)}</td><td><span class="status ${x.status === 'Присутствовал' ? 'good' : x.status === 'Опоздал' ? 'warn' : 'bad'}">${esc(x.status)}</span></td><td>${esc(x.comment)}</td></tr>`).join('');
        });
    }

    // --- УСПЕВАЕМОСТЬ ---
    if (document.getElementById('gradeRows')) {
        fetch('/api/grades').then(r => r.json()).then(rows => {
            document.getElementById('gradeRows').innerHTML = rows.map(x => `<tr><td>${esc(x.date)}</td><td>${esc(x.subject)}</td><td>${esc(x.work)}</td><td><strong>${esc(x.grade)}</strong></td><td>${esc(x.comment)}</td></tr>`).join('');
        });
    }

    // --- ПРОФИЛЬ ---
    if (document.getElementById('profileContent')) {
        const el = document.getElementById('profileContent');
        if (!u) { el.innerHTML = '<div class="empty">Войдите в систему.</div>'; return; }
        el.innerHTML = `<div class="profile-grid"><aside class="profile-card"><div class="avatar">${esc(u.name.split(' ').map(x => x[0]).slice(0, 2).join(''))}</div><h2>${esc(u.name)}</h2><div class="profile-meta">${u.role === 'admin' ? 'Администратор' : 'Ученик'}</div></aside><section class="panel panel-pad"><h2 class="panel-title">Личные данные</h2><p>Почта: <strong>${esc(u.email)}</strong></p></section></div>`;
    }
}

// --- ЛИЧНОЕ РАСПИСАНИЕ ---
function loadPersonalSchedule(userId) {
    const tbody = document.getElementById('personalScheduleRows');
    if (!tbody) return;
    
    fetch(`/api/user/schedule/${userId}`).then(r => r.json()).then(items => {
        if (items.length === 0) { 
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">Нет личных планов</td></tr>'; 
            return; 
        }
        tbody.innerHTML = items.map(i => `
            <tr>
                <td>${esc(i.day)}</td>
                <td>${esc(i.time)}</td>
                <td>${esc(i.title)}</td>
                <td><button onclick="deletePersonalScheduleItem(${i.id})" style="background:none;border:none;color:#9a5147;cursor:pointer;font-weight:bold;font-size:18px;">✕</button></td>
            </tr>
        `).join('');
    });
}

window.deletePersonalScheduleItem = async (id) => {
    if (!confirm('Удалить этот план?')) return;
    await fetch(`/api/user/schedule/${id}`, { method: 'DELETE' });
    const u = currentUser();
    if (u) loadPersonalSchedule(u.id);
};

// --- КНОПКИ В ЗАДАНИЯХ ---
window.toggleAssignment = async (id) => {
    try {
        await fetch(`/api/assignments/${id}/toggle`, { method: 'PATCH' });
        renderPage(); 
    } catch (err) { alert('Ошибка'); }
};
// ==========================================
// --- ТРЕНАЖЕР ПО НОТАМ (ПИАНИНО) ---
// ==========================================
let pianoAudioCtx = null;
let currentNoteIndex = 0;
let currentMelody = [];

const melodiesData = [
    { title: "В траве сидел кузнечик", notes: ['C', 'C', 'C', 'E', 'E', 'C', 'C', 'E', 'G', 'G', 'E', 'C', 'C', 'D', 'D', 'C', 'C'] },
    { title: "Маленькой ёлочке холодно зимой", notes: ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'G', 'C', 'D', 'E', 'F', 'F', 'F', 'F', 'F', 'E', 'E', 'E', 'E', 'E', 'D', 'D', 'E', 'D', 'G'] },
    { title: "Jingle Bells", notes: ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'G', 'C', 'D', 'E', 'F', 'F', 'F', 'F', 'F', 'E', 'E', 'E', 'D', 'D', 'E', 'D', 'G'] }
];

const noteNames = { 'C': 'До', 'D': 'Ре', 'E': 'Ми', 'F': 'Фа', 'G': 'Соль', 'A': 'Ля', 'B': 'Си' };

function playPianoNote(freq) {
    if (!pianoAudioCtx) pianoAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (pianoAudioCtx.state === 'suspended') pianoAudioCtx.resume();
    const osc = pianoAudioCtx.createOscillator();
    const gainNode = pianoAudioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(gainNode);
    gainNode.connect(pianoAudioCtx.destination);
    const now = pianoAudioCtx.currentTime;
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.6, now + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.start(now);
    osc.stop(now + 1.2);
}

function renderMelody() {
    const display = document.getElementById('notesDisplay');
    if (!display) return;
    display.innerHTML = currentMelody.map((note, i) => {
        let cls = 'note-item';
        if (i === currentNoteIndex) cls += ' current';
        if (i < currentNoteIndex) cls += ' done';
        return `<span class="${cls}">${noteNames[note]}</span>`;
    }).join('');
    
    const container = document.getElementById('notesContainer');
    const currentNoteEl = document.querySelector('.note-item.current');
    if (container && currentNoteEl) {
        container.scrollTo({ left: currentNoteEl.offsetLeft - container.offsetWidth / 2 + currentNoteEl.offsetWidth / 2, behavior: 'smooth' });
    }
}

function handleKeyPress(note) {
    const currentExpected = currentMelody[currentNoteIndex];
    const keyEl = document.querySelector(`.key[data-note="${note}"]`);
    if (!keyEl) return;

    if (note === currentExpected) {
        keyEl.classList.add('correct');
        setTimeout(() => keyEl.classList.remove('correct'), 300);
        currentNoteIndex++;
        renderMelody();
        if (currentNoteIndex >= currentMelody.length) {
            setTimeout(() => { alert('🎉 Вы сыграли мелодию!'); resetTrainer(); }, 300);
        }
    } else {
        keyEl.classList.add('wrong');
        setTimeout(() => keyEl.classList.remove('wrong'), 300);
    }
}

function resetTrainer() {
    currentNoteIndex = 0;
    renderMelody();
}

function setupPiano() {
    const keys = document.querySelectorAll('.key');
    if (keys.length === 0) return;

    currentMelody = melodiesData[0].notes;
    renderMelody();

    keys.forEach(key => {
        key.addEventListener('mousedown', (e) => {
            e.preventDefault();
            playPianoNote(parseFloat(key.dataset.freq));
            handleKeyPress(key.dataset.note);
        });
    });

    const keyMap = { 'a': 'C', 's': 'D', 'd': 'E', 'f': 'F', 'g': 'G', 'h': 'A', 'j': 'B' };
    document.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        const note = keyMap[e.key.toLowerCase()];
        if (note) {
            const keyEl = document.querySelector(`.key[data-note="${note}"]`);
            if (keyEl) { playPianoNote(parseFloat(keyEl.dataset.freq)); handleKeyPress(note); }
        }
    });

    const resetBtn = document.getElementById('resetTrainer');
    if (resetBtn) resetBtn.addEventListener('click', resetTrainer);

    const select = document.getElementById('melodySelect');
    if (select) select.addEventListener('change', (e) => {
        currentMelody = melodiesData[e.target.value].notes;
        resetTrainer();
    });

    document.body.addEventListener('click', () => {
        if (pianoAudioCtx && pianoAudioCtx.state === 'suspended') pianoAudioCtx.resume();
    }, { once: true });
}

document.addEventListener('DOMContentLoaded', setupPiano);
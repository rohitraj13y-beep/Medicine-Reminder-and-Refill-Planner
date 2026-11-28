const $ = id => document.getElementById(id);

const STORAGE_KEY = 'medtrack_medicines_v1';

let medicines = JSON.parse(
    localStorage.getItem(STORAGE_KEY) || '[]'
);

let history = JSON.parse(
    localStorage.getItem('medtrack_history_v1') || '[]'
);

const today = new Date().toISOString().slice(0, 10);

$('startDate').value = today;

$('todayLabel').textContent = new Date().toLocaleDateString(
    undefined,
    {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    }
);

// Save data
function save() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(medicines)
    );

    localStorage.setItem(
        'medtrack_history_v1',
        JSON.stringify(history)
    );

    render();
}

// Calculate refill date
function refillDate(m) {

    const times = m.times.length;

    if (!times || !m.quantity || !m.dose) {
        return null;
    }

    const days = Math.floor(
        m.quantity / (m.dose * times)
    );

    const d = new Date(m.startDate + 'T00:00:00');

    d.setDate(d.getDate() + days);

    return d.toLocaleDateString(
        undefined,
        {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        }
    );
}

// Display data
function render() {

    $('totalCount').textContent = medicines.length;

    $('takenCount').textContent = history.filter(
        h => h.date === today
    ).length;

    $('refillCount').textContent = medicines.filter(
        m => m.quantity <= m.threshold
    ).length;

    $('listCount').textContent =
        `${medicines.length} medicine` +
        `${medicines.length === 1 ? '' : 's'}`;

    $('emptyState').classList.toggle(
        'hidden',
        medicines.length > 0
    );

    $('medicineList').innerHTML = medicines.map(m => {

        const due = refillDate(m);

        const low = m.quantity <= m.threshold;

        return `
            <article class="medicine-card">

                <div class="med-top">

                    <div>
                        <div class="med-name">
                            ${escapeHtml(m.name)}
                        </div>

                        <div class="med-meta">
                            ${m.dose} unit(s) per dose · ${m.frequencyLabel}
                            <br>
                            Reminder: ${m.times.join(', ')}
                        </div>
                    </div>

                    <div class="med-actions">

                        <button
                            class="tiny-btn"
                            onclick="editMedicine('${m.id}')"
                        >
                            Edit
                        </button>

                        <button
                            class="tiny-btn"
                            onclick="deleteMedicine('${m.id}')"
                        >
                            Delete
                        </button>

                    </div>

                </div>

                <div class="quantity-row">

                    <span class="quantity">
                        Remaining: ${m.quantity} units
                    </span>

                    <span class="refill ${low ? '' : 'ok'}">
                        ${
                            low
                            ? 'Refill soon'
                            : 'Refill estimate: ' + (due || '—')
                        }
                    </span>

                </div>

                <div class="med-bottom">

                    <button
                        class="taken-btn"
                        onclick="markTaken('${m.id}')"
                    >
                        ✓ Mark dose taken
                    </button>

                </div>

            </article>
        `;
    }).join('');

    // Today's history
    const todays = history
        .filter(h => h.date === today)
        .slice()
        .reverse();

    $('historyList').innerHTML = todays.length
        ? todays.map(h => `
            <div class="history-item">
                <span>${escapeHtml(h.name)} · ${h.time}</span>
                <span>✓ Taken</span>
            </div>
        `).join('')
        : '<p class="med-meta">No doses marked taken today yet.</p>';
}

// Protect text from HTML injection
function escapeHtml(s) {

    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

// Add medicine
$('medicineForm').addEventListener('submit', e => {

    e.preventDefault();

    const id = $('medicineId').value;

    const freq = $('frequency').value;

    const times = $('times').value
        .split(',')
        .map(x => x.trim())
        .filter(Boolean);

    if (!times.length) {
        alert('Please enter at least one reminder time.');
        return;
    }

    const entry = {

        id: id || Date.now().toString(),

        name: $('name').value.trim(),

        dose: Number($('dose').value),

        frequency: freq,

        frequencyLabel:
            freq === 'daily'
                ? 'Daily'
                : freq === 'twice'
                    ? 'Twice a day'
                    : 'Custom',

        times: times,

        quantity: Number($('quantity').value),

        threshold: Number($('threshold').value),

        startDate: $('startDate').value
    };

    if (id) {

        medicines = medicines.map(m =>
            m.id === id ? entry : m
        );

    } else {

        medicines.push(entry);

    }

    resetForm();

    save();
});

// Reset form
function resetForm() {

    $('medicineForm').reset();

    $('medicineId').value = '';

    $('dose').value = 1;

    $('threshold').value = 5;

    $('startDate').value = today;

    $('formTitle').textContent = 'Add a medicine';

    $('saveBtn').textContent = '＋ Add medicine';

    $('cancelEdit').classList.add('hidden');
}

// Cancel edit
$('cancelEdit').onclick = resetForm;

// Edit medicine
window.editMedicine = id => {

    const m = medicines.find(x => x.id === id);

    if (!m) return;

    $('medicineId').value = m.id;

    $('name').value = m.name;

    $('dose').value = m.dose;

    $('frequency').value = m.frequency;

    $('times').value = m.times.join(', ');

    $('quantity').value = m.quantity;

    $('threshold').value = m.threshold;

    $('startDate').value = m.startDate;

    $('formTitle').textContent = 'Edit medicine';

    $('saveBtn').textContent = 'Save changes';

    $('cancelEdit').classList.remove('hidden');

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
};

// Delete medicine
window.deleteMedicine = id => {

    if (confirm('Delete this medicine entry?')) {

        medicines = medicines.filter(
            m => m.id !== id
        );

        save();
    }
};

// Mark dose as taken
window.markTaken = id => {

    const m = medicines.find(x => x.id === id);

    if (!m) return;

    if (m.quantity < m.dose) {

        alert(
            'Quantity is too low to mark a dose. ' +
            'Update the remaining quantity first.'
        );

        return;
    }

    // Reduce medicine quantity
    m.quantity -= m.dose;

    // Add history
    history.push({

        id: Date.now().toString(),

        medicineId: id,

        name: m.name,

        date: today,

        time: new Date().toLocaleTimeString(
            [],
            {
                hour: '2-digit',
                minute: '2-digit'
            }
        )
    });

    save();
};

// Enable notifications
$('notifyBtn').onclick = async () => {

    if (!('Notification' in window)) {

        alert('Notifications are not supported by this browser.');

        return;
    }

    const p = await Notification.requestPermission();

    alert(
        p === 'granted'
            ? 'Notifications enabled. Keep this page open for reminder checks.'
            : 'Notification permission was not granted.'
    );
};

// Check medicine reminders
function checkReminders() {

    if (
        !('Notification' in window) ||
        Notification.permission !== 'granted'
    ) {
        return;
    }

    const now = new Date();

    const time = now.toTimeString().slice(0, 5);

    const key = `medtrack_notified_${today}_${time}`;

    if (sessionStorage.getItem(key)) {
        return;
    }

    const due = medicines.filter(
        m => m.times.includes(time)
    );

    due.forEach(m => {

        new Notification('Medicine reminder', {

            body: `Reminder: ${m.name} · ${m.dose} unit(s) per dose`

        });

    });

    if (due.length) {
        sessionStorage.setItem(key, '1');
    }
}

// Check every 30 seconds
setInterval(checkReminders, 30000);

// Show everything on page load
render();

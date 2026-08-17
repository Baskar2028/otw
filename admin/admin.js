document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const loginSection = document.getElementById('loginSection');
    const dashboardSection = document.getElementById('dashboardSection');
    const loginForm = document.getElementById('adminLoginForm');
    const loginError = document.getElementById('loginError');

    const elements = {
        statTotal: document.getElementById('statTotal'),
        statActive: document.getElementById('statActive'),
        statCompleted: document.getElementById('statCompleted'),
        statHigh: document.getElementById('statHigh'),
        statAvg: document.getElementById('statAvg'),
        leaderboardBody: document.getElementById('leaderboardBody'),
        compStatusIndicator: document.getElementById('compStatusIndicator'),
        
        btnStart: document.getElementById('btnStart'),
        btnPause: document.getElementById('btnPause'),
        btnReset: document.getElementById('btnReset'),
        btnExport: document.getElementById('btnExport')
    };

    // Modal Elements
    const modal = {
        overlay: document.getElementById('playerModal'),
        closeBtn: document.getElementById('closeModal'),
        name: document.getElementById('modalPlayerName'),
        id: document.getElementById('modId'),
        college: document.getElementById('modCollege'),
        score: document.getElementById('modScore'),
        mission: document.getElementById('modMission'),
        hints: document.getElementById('modHints'),
        status: document.getElementById('modStatus'),
        start: document.getElementById('modStart'),
        end: document.getElementById('modEnd')
    };

    let pollingInterval = null;
    let currentLeaderboardData = [];

    // --- Authentication ---
    
    // Check initial auth state
    // Always require admin login when the admin page is opened/refreshed
    loginSection.style.display = 'flex';
    dashboardSection.style.display = 'none';

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('adminUsername').value.trim();
        const password = document.getElementById('adminPassword').value.trim();
        const submitBtn = loginForm.querySelector('.btn-submit');

        submitBtn.textContent = '> AUTHENTICATING...';
        submitBtn.disabled = true;

        try {
            const response = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (response.ok) {
                showDashboard();
            } else {
                loginError.textContent = data.error || 'Authentication failed.';
            }
        } catch (err) {
            loginError.textContent = 'Server communication error.';
        } finally {
            submitBtn.textContent = '> AUTHENTICATE';
            submitBtn.disabled = false;
        }
    });

    async function checkAuth() {
        try {
            const response = await fetch('/api/admin/stats');
            if (response.ok) {
                showDashboard();
            } else {
                loginSection.style.display = 'flex';
                dashboardSection.style.display = 'none';
            }
        } catch (err) {
            console.error('Auth check failed:', err);
        }
    }

    function showDashboard() {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'flex';
        fetchDashboardData();
        if (pollingInterval) clearInterval(pollingInterval);
        pollingInterval = setInterval(fetchDashboardData, 5000);
    }

    // --- Dashboard Data & UI ---

    async function fetchDashboardData() {
        try {
            const response = await fetch('/api/admin/stats');
            
            if (response.status === 401) {
                // Session expired
                clearInterval(pollingInterval);
                loginSection.style.display = 'flex';
                dashboardSection.style.display = 'none';
                return;
            }

            if (!response.ok) throw new Error('Failed to fetch data');

            const data = await response.json();
            updateDashboardUI(data);
        } catch (err) {
            console.error('Error fetching dashboard data:', err);
        }
    }

    function updateDashboardUI(data) {
        // Update Stats
        elements.statTotal.textContent = data.stats.totalParticipants;
        elements.statActive.textContent = data.stats.activeParticipants;
        elements.statCompleted.textContent = data.stats.completedParticipants;
        elements.statHigh.textContent = data.stats.highestScore;
        elements.statAvg.textContent = data.stats.averageScore;

        // Update Status Indicator
        const status = data.settings.status;
        elements.compStatusIndicator.textContent = `STATUS: ${status.toUpperCase()}`;
        elements.compStatusIndicator.className = `status-indicator ${status}`;

        // ---------------------------------------------------------
        // Pause / Resume Button
        // START COMPETITION remains unchanged.
        // Only the PAUSE button changes to RESUME when paused.
        // ---------------------------------------------------------

        if (status === 'paused') {
            elements.btnPause.textContent = 'RESUME COMPETITION';
        } else {
            elements.btnPause.textContent = 'PAUSE COMPETITION';
        }

        // Keep START COMPETITION exactly as it is.
        elements.btnStart.textContent = 'START COMPETITION';

        // Update Leaderboard Table
        currentLeaderboardData = data.leaderboard;
        elements.leaderboardBody.innerHTML = '';

        data.leaderboard.forEach((player, index) => {
            const tr = document.createElement('tr');
            
            const statusClass = player.status === 'active' ? 'active' : 'completed';

            tr.innerHTML = `
                <td>#${index + 1}</td>
                <td><strong>${escapeHTML(player.name)}</strong></td>
                <td>${escapeHTML(player.college || '---')}</td>
                <td>${Math.min(player.current_mission, 10)} / 10</td>
                <td style="color: var(--term-bright); font-weight: bold;">${player.score}</td>
                <td><span class="badge ${statusClass}">${player.status}</span></td>
                <td><button class="btn-view" data-index="${index}">View</button></td>
            `;

            elements.leaderboardBody.appendChild(tr);
        });

        // Attach event listeners to new View buttons
        document.querySelectorAll('.btn-view').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = e.target.getAttribute('data-index');
                openPlayerModal(data.leaderboard[idx]);
            });
        });
    }

    // --- Controls ---

    async function sendControlAction(action) {
        const confirmMsg = action === 'reset' 
            ? "WARNING: This will delete ALL player data and reset the competition. Are you absolutely sure?" 
            : `Are you sure you want to ${action} the competition?`;
            
        if (!confirm(confirmMsg)) return;

        try {
            const response = await fetch('/api/admin/control', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });

            const result = await response.json();
            if (response.ok) {
                fetchDashboardData();
            } else {
                alert(`Error: ${result.error}`);
            }
        } catch (err) {
            alert('Failed to send control command.');
        }
    }

    elements.btnStart.addEventListener('click', () => sendControlAction('start'));

    // IMPORTANT:
    // If currently paused, clicking the same button sends "start"
    // so the server can treat it as RESUME.
    elements.btnPause.addEventListener('click', () => {
        const currentStatus = elements.compStatusIndicator.textContent
            .replace('STATUS: ', '')
            .trim()
            .toLowerCase();

        if (currentStatus === 'paused') {
            sendControlAction('start');
        } else {
            sendControlAction('pause');
        }
    });

    elements.btnReset.addEventListener('click', () => sendControlAction('reset'));

    // --- CSV Export ---
    elements.btnExport.addEventListener('click', () => {
        if (!currentLeaderboardData || currentLeaderboardData.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = ['Rank', 'Name', 'College', 'Participant ID', 'Score', 'Mission Progress', 'Hints Used', 'Status', 'Start Time', 'End Time'];
        
        const rows = currentLeaderboardData.map((p, i) => [
            i + 1,
            `"${p.name.replace(/"/g, '""')}"`,
            `"${(p.college || '').replace(/"/g, '""')}"`,
            `"${p.participant_id}"`,
            p.score,
            p.current_mission,
            p.hints_used,
            p.status,
            p.start_time,
            p.end_time || 'N/A'
        ]);

        const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('script'); // Using dummy element
        const url = URL.createObjectURL(blob);
        
        const downloadLink = document.createElement('a');
        downloadLink.setAttribute('href', url);
        downloadLink.setAttribute('download', `sempo_results_${new Date().getTime()}.csv`);
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    });

    // --- Modal Logic ---

    function openPlayerModal(player) {
        modal.name.textContent = player.name;
        modal.id.textContent = player.participant_id;
        modal.college.textContent = player.college || '---';
        modal.score.textContent = player.score;
        modal.mission.textContent = `${Math.min(player.current_mission, 10)} / 10`;
        modal.hints.textContent = player.hints_used;
        modal.status.textContent = player.status.toUpperCase();
        
        // Format dates
        modal.start.textContent = new Date(player.start_time).toLocaleString();
        modal.end.textContent = player.end_time ? new Date(player.end_time).toLocaleString() : 'In Progress';

        modal.overlay.classList.add('active');
    }

    modal.closeBtn.addEventListener('click', () => {
        modal.overlay.classList.remove('active');
    });

    modal.overlay.addEventListener('click', (e) => {
        if (e.target === modal.overlay) {
            modal.overlay.classList.remove('active');
        }
    });

    // Utility: Prevent XSS in table
    function escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag])
        );
    }
});
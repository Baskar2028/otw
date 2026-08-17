document.addEventListener('DOMContentLoaded', () => {

    // ---------------------------------------------------------
    // DOM Elements
    // ---------------------------------------------------------

    const elements = {

        appContainer:
            document.getElementById('appContainer'),

        playerName:
            document.getElementById('playerName'),

        playerProgress:
            document.getElementById('playerProgress'),

        playerScore:
            document.getElementById('playerScore'),

        timerDisplay:
            document.getElementById('timerDisplay'),

        missionId:
            document.getElementById('missionId'),

        missionTitle:
            document.getElementById('missionTitle'),

        missionDifficulty:
            document.getElementById('missionDifficulty'),

        missionPoints:
            document.getElementById('missionPoints'),

        missionObjective:
            document.getElementById('missionObjective'),

        missionStory:
            document.getElementById('missionStory'),

        hintBtn:
            document.getElementById('hintBtn'),

        hintDisplay:
            document.getElementById('hintDisplay'),

        flagInput:
            document.getElementById('flagInput'),

        submitFlagBtn:
            document.getElementById('submitFlagBtn'),

        submissionMsg:
            document.getElementById('submissionMsg'),

        endScreen:
            document.getElementById('endScreen'),

        endTitle:
            document.getElementById('endTitle'),

        endPlayerName:
            document.getElementById('endPlayerName'),

        endScore:
            document.getElementById('endScore'),

        endMissions:
            document.getElementById('endMissions'),

        endHints:
            document.getElementById('endHints')
    };

    // ---------------------------------------------------------
    // State
    // ---------------------------------------------------------

    let timerInterval = null;

    let currentGameState = null;

    // ---------------------------------------------------------
    // Initialize
    // ---------------------------------------------------------

    async function init() {

        try {

            const response =
                await fetch(
                    '/api/player/state'
                );

            if (
                response.status === 401
            ) {

                window.location.href = '/';

                return;
            }

            if (!response.ok) {

                throw new Error(
                    'Failed to fetch state'
                );
            }

            const data =
                await response.json();

            currentGameState =
                data;

            elements.appContainer.style.display =
                'flex';

            // -------------------------------------------------
            // Completed
            // -------------------------------------------------

            if (
                data.status === 'completed' ||
                data.timeLeftMs <= 0
            ) {

                showEndScreen(data);

                return;
            }

            // -------------------------------------------------
            // Competition Paused
            // -------------------------------------------------

            if (
                data.competitionStatus !== 'active'
            ) {

                updateUI(data);

                stopTimer();

                showPausedState();

                return;
            }

            // -------------------------------------------------
            // Competition Active
            // -------------------------------------------------

            updateUI(data);

            startTimer(
                data.timeLeftMs
            );

        } catch (err) {

            console.error(
                'Initialization error:',
                err
            );

            elements.missionStory.textContent =
                'Connection error. Please refresh the page.';
        }
    }

    // ---------------------------------------------------------
    // Update UI
    // ---------------------------------------------------------

    function updateUI(data) {

        elements.playerName.textContent =
            data.name;

        elements.playerProgress.textContent =
            `${Math.min(
                data.currentMission,
                10
            )} / 10`;

        elements.playerScore.textContent =
            data.score
                .toString()
                .padStart(4, '0');

        if (data.challenge) {

            const ch =
                data.challenge;

            elements.missionId.textContent =
                `MISSION ${ch.id
                    .toString()
                    .padStart(2, '0')}`;

            elements.missionTitle.textContent =
                ch.title;

            elements.missionDifficulty.textContent =
                ch.difficulty;

            elements.missionPoints.textContent =
                `${ch.points} pts`;

            elements.missionObjective.textContent =
                ch.objective;

            elements.missionStory.textContent =
                ch.story;

            // Reset hint UI
            elements.hintDisplay.style.display =
                'none';

            elements.hintDisplay.textContent =
                '';

            if (ch.hintsUsed > 0) {

                elements.hintBtn.textContent =
                    'Request Additional Intel';

            } else {

                elements.hintBtn.textContent =
                    'Request Intel (Cost: Points)';
            }
        }

        // Don't clear the flag input while paused.
        if (
            data.competitionStatus === 'active'
        ) {

            elements.flagInput.value =
                '';

            elements.submissionMsg.textContent =
                '';

            elements.submissionMsg.className =
                'submission-message';

            elements.flagInput.focus();
        }
    }

    // ---------------------------------------------------------
    // Pause State
    // ---------------------------------------------------------

    function showPausedState() {

        elements.timerDisplay.textContent =
            'PAUSED';

        elements.timerDisplay.className =
            'stat-value timer warning';

        elements.flagInput.disabled =
            true;

        elements.submitFlagBtn.disabled =
            true;

        elements.hintBtn.disabled =
            true;

        elements.submissionMsg.textContent =
            'Competition is currently paused.';

        elements.submissionMsg.className =
            'submission-message msg-error';
    }

    // ---------------------------------------------------------
    // Active State
    // ---------------------------------------------------------

    function showActiveState() {

        elements.flagInput.disabled =
            false;

        elements.submitFlagBtn.disabled =
            false;

        elements.hintBtn.disabled =
            false;

        elements.submissionMsg.textContent =
            '';

        elements.submissionMsg.className =
            'submission-message';

        elements.flagInput.focus();
    }

    // ---------------------------------------------------------
    // Timer
    // ---------------------------------------------------------

    function startTimer(timeLeftMs) {

        stopTimer();

        showActiveState();

        let endTime =
            Date.now() + timeLeftMs;

        const updateTimer = () => {

            // If the competition was paused,
            // stop immediately.
            if (
                currentGameState &&
                currentGameState.competitionStatus !== 'active'
            ) {

                stopTimer();

                showPausedState();

                return;
            }

            const remaining =
                endTime -
                Date.now();

            if (remaining <= 0) {

                stopTimer();

                elements.timerDisplay.textContent =
                    '00:00';

                elements.timerDisplay.className =
                    'stat-value timer danger';

                fetchGameStateAndCheckEnd();

                return;
            }

            const minutes =
                Math.floor(
                    remaining / 60000
                );

            const seconds =
                Math.floor(
                    (remaining % 60000) / 1000
                );

            elements.timerDisplay.textContent =
                `${minutes
                    .toString()
                    .padStart(2, '0')}:${seconds
                    .toString()
                    .padStart(2, '0')}`;

            // Visual warnings
            if (
                remaining < 300000
            ) {

                elements.timerDisplay.className =
                    'stat-value timer danger';

            } else if (
                remaining < 600000
            ) {

                elements.timerDisplay.className =
                    'stat-value timer warning';

            } else {

                elements.timerDisplay.className =
                    'stat-value timer';
            }
        };

        updateTimer();

        timerInterval =
            setInterval(
                updateTimer,
                1000
            );
    }

    // ---------------------------------------------------------
    // Stop Timer
    // ---------------------------------------------------------

    function stopTimer() {

        if (timerInterval) {

            clearInterval(
                timerInterval
            );

            timerInterval =
                null;
        }
    }

    // ---------------------------------------------------------
    // Check End
    // ---------------------------------------------------------

    async function fetchGameStateAndCheckEnd() {

        try {

            const res =
                await fetch(
                    '/api/player/state'
                );

            if (res.ok) {

                const data =
                    await res.json();

                currentGameState =
                    data;

                if (
                    data.status === 'completed' ||
                    data.timeLeftMs <= 0
                ) {

                    showEndScreen(data);

                } else if (
                    data.competitionStatus !== 'active'
                ) {

                    showPausedState();

                } else {

                    startTimer(
                        data.timeLeftMs
                    );
                }
            }

        } catch (e) {

            console.error(e);
        }
    }

    // ---------------------------------------------------------
    // End Screen
    // ---------------------------------------------------------

    function showEndScreen(data) {

        stopTimer();

        elements.timerDisplay.textContent =
            '00:00';

        elements.endTitle.textContent =
            data.timeLeftMs <= 0
                ? 'TIME EXPIRED'
                : 'ALL MISSIONS COMPLETE';

        elements.endPlayerName.textContent =
            data.name;

        elements.endScore.textContent =
            data.score;

        elements.endMissions.textContent =
            `${Math.min(
                data.currentMission - 1,
                10
            )} / 10`;

        elements.endHints.textContent =
            'Registered in final scoring';

        elements.endScreen.classList.add(
            'active'
        );

        elements.flagInput.disabled =
            true;

        elements.submitFlagBtn.disabled =
            true;

        elements.hintBtn.disabled =
            true;
    }

    // =========================================================
    // Submit Flag
    // =========================================================

    async function submitFlag() {

        if (
            !currentGameState ||
            currentGameState.competitionStatus !== 'active'
        ) {

            showPausedState();

            return;
        }

        const flag =
            elements.flagInput.value.trim();

        if (!flag) return;

        elements.submitFlagBtn.disabled =
            true;

        elements.submitFlagBtn.textContent =
            '...';

        try {

            const response =
                await fetch(
                    '/api/player/submit-flag',
                    {
                        method: 'POST',

                        headers: {
                            'Content-Type':
                                'application/json'
                        },

                        body: JSON.stringify({
                            flag
                        })
                    }
                );

            const result =
                await response.json();

            if (
                response.status === 403
            ) {

                elements.submissionMsg.textContent =
                    result.error;

                elements.submissionMsg.className =
                    'submission-message msg-error';

                fetchGameStateAndCheckEnd();

                return;
            }

            if (result.success) {

                elements.submissionMsg.textContent =
                    result.message +
                    ` (+${result.points} pts)`;

                elements.submissionMsg.className =
                    'submission-message msg-success';

                setTimeout(
                    () => {

                        init();

                        const termOutput =
                            document.getElementById(
                                'terminalOutput'
                            );

                        if (termOutput) {

                            termOutput.innerHTML =
                                `<div class="term-line term-result">
                                    Mission updated. Filesystem environment refreshed.
                                </div>`;
                        }

                    },
                    1500
                );

            } else {

                elements.submissionMsg.textContent =
                    result.message;

                elements.submissionMsg.className =
                    'submission-message msg-error';

                elements.flagInput.value =
                    '';

                elements.flagInput.focus();
            }

        } catch (err) {

            elements.submissionMsg.textContent =
                'Server communication error.';

            elements.submissionMsg.className =
                'submission-message msg-error';

        } finally {

            // Only enable if competition is active.
            if (
                currentGameState &&
                currentGameState.competitionStatus === 'active'
            ) {

                elements.submitFlagBtn.disabled =
                    false;
            }

            elements.submitFlagBtn.textContent =
                'SUBMIT';
        }
    }

    // =========================================================
    // Hint
    // =========================================================

    async function requestHint() {

        if (
            !currentGameState ||
            currentGameState.competitionStatus !== 'active'
        ) {

            showPausedState();

            return;
        }

        try {

            const response =
                await fetch(
                    '/api/player/hint',
                    {
                        method: 'POST'
                    }
                );

            const result =
                await response.json();

            if (response.ok) {

                elements.hintDisplay.style.display =
                    'block';

                elements.hintDisplay.textContent =
                    result.hint;

                if (result.cost > 0) {

                    await init();
                }

            } else {

                elements.hintDisplay.style.display =
                    'block';

                elements.hintDisplay.textContent =
                    result.error ||
                    'Hint unavailable.';
            }

        } catch (err) {

            console.error(err);
        }
    }

    // =========================================================
    // Event Listeners
    // =========================================================

    elements.submitFlagBtn.addEventListener(
        'click',
        submitFlag
    );

    elements.flagInput.addEventListener(
        'keypress',
        (e) => {

            if (e.key === 'Enter') {

                submitFlag();
            }
        }
    );

    elements.hintBtn.addEventListener(
        'click',
        () => {

            if (
                !currentGameState ||
                currentGameState.competitionStatus !== 'active'
            ) {

                showPausedState();

                return;
            }

            if (
                confirm(
                    'Requesting a hint will deduct points from your score. Proceed?'
                )
            ) {

                requestHint();
            }
        }
    );

    // =========================================================
    // Boot
    // =========================================================

    init();
});
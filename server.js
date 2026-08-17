require('dotenv').config();

const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();

const PORT = process.env.PORT || 3000;

const JWT_SECRET =
    process.env.JWT_SECRET ||
    'sempo-super-secret-key-change-in-prod';

const ADMIN_PASSWORD = 'admin123';

const COMPETITION_DURATION_MS =
    60 * 60 * 1000; // 60 minutes

// ---------------------------------------------------------
// Time Calculation
// ---------------------------------------------------------

function getElapsedTime(
    startTime,
    pausedAt = null,
    status = 'active'
) {

    // Player has not started yet.
    if (!startTime) {
        return 0;
    }

    const start =
        new Date(startTime + 'Z').getTime();

    // Competition is paused.
    // Freeze elapsed time exactly at paused_at.
    if (status === 'paused' && pausedAt) {

        const pauseTime =
            new Date(pausedAt).getTime();

        return Math.max(
            0,
            pauseTime - start
        );
    }

    // Competition is active.
    return Math.max(
        0,
        Date.now() - start
    );
}

// ---------------------------------------------------------
// Load Challenges
// ---------------------------------------------------------

const challenges = {};

for (let i = 1; i <= 10; i++) {

    const padded =
        i.toString().padStart(2, '0');

    try {

        challenges[i] =
            require(
                `./challenges/challenge${padded}.js`
            );

    } catch (e) {

        console.error(
            `[ERROR] Failed to load Challenge ${padded}:`,
            e
        );
    }
}

// ---------------------------------------------------------
// Middleware
// ---------------------------------------------------------

app.use(express.json());

app.use(cookieParser());

app.use(
    express.static(
        path.join(__dirname, 'public')
    )
);

app.use(
    '/admin',
    express.static(
        path.join(__dirname, 'admin')
    )
);

// =========================================================
// Authentication
// =========================================================

const authenticatePlayer = (
    req,
    res,
    next
) => {

    const token =
        req.cookies.playerToken;

    if (!token) {

        return res.status(401).json({
            error:
                'Unauthorized. Please register.'
        });
    }

    try {

        const decoded =
            jwt.verify(
                token,
                JWT_SECRET
            );

        req.player = decoded;

        next();

    } catch (err) {

        res.status(401).json({
            error:
                'Invalid or expired session.'
        });
    }
};

const authenticateAdmin = (
    req,
    res,
    next
) => {

    const token =
        req.cookies.adminToken;

    if (!token) {

        return res.status(401).json({
            error:
                'Admin access required.'
        });
    }

    try {

        jwt.verify(
            token,
            JWT_SECRET
        );

        next();

    } catch (err) {

        res.status(401).json({
            error:
                'Invalid admin session.'
        });
    }
};

// =========================================================
// PLAYER APIs
// =========================================================

// ---------------------------------------------------------
// Register / Login
// ---------------------------------------------------------

app.post(
    '/api/register',
    async (req, res) => {

        const {
            name,
            college,
            participantId
        } = req.body;

        // College is mandatory.
        if (
            !name ||
            !college ||
            !participantId
        ) {

            return res.status(400).json({
                error:
                    'Name, College/Department, and Participant ID are required.'
            });
        }

        try {

            // -------------------------------------------------
            // IMPORTANT:
            //
            // Registration is allowed BEFORE competition start.
            //
            // DO NOT check competition status here.
            //
            // The player is only allowed to ENTER THE GAME
            // after the admin has clicked START.
            // -------------------------------------------------

            let player =
                await db.getPlayerByParticipantId(
                    participantId
                );

            if (!player) {

                player =
                    await db.createPlayer(
                        name,
                        college,
                        participantId
                    );
            }

            // -------------------------------------------------
            // IMPORTANT:
            //
            // DO NOT start timer here.
            //
            // start_time remains NULL until admin clicks START.
            // -------------------------------------------------

            const freshPlayer =
                await db.getPlayerById(
                    player.id
                );

            // -------------------------------------------------
            // Player JWT
            //
            // This allows the registered player to remain
            // associated with their registration, but actual
            // game access is checked separately below.
            // -------------------------------------------------

            const token =
                jwt.sign(
                    {
                        id: freshPlayer.id,
                        participantId:
                            freshPlayer.participant_id
                    },
                    JWT_SECRET,
                    {
                        expiresIn: '2h'
                    }
                );

            res.cookie(
                'playerToken',
                token,
                {
                    httpOnly: true,
                    sameSite: 'strict'
                }
            );

            // -------------------------------------------------
            // IMPORTANT:
            //
            // Check competition status AFTER registration.
            //
            // Before START:
            // registration succeeds, but player does NOT enter.
            //
            // After START:
            // ACCESS GRANTED and player enters the game.
            // -------------------------------------------------

            const settings =
                await db.getSettings();

            if (
                !settings ||
                settings.status !== 'active'
            ) {

                return res.status(403).json({

                    success: false,

                    error:
                        'Competition has not started yet. Please wait for the admin to start the competition.',

                    competitionStatus:
                        settings
                            ? settings.status
                            : 'paused'
                });
            }

            // -------------------------------------------------
            // Competition is active.
            //
            // Start this player's timer NOW if it has not
            // already started.
            // -------------------------------------------------

            if (!freshPlayer.start_time) {

                const formattedStart =
                    new Date()
                        .toISOString()
                        .replace('T', ' ')
                        .replace('Z', '');

                await db.updatePlayerStartTime(
                    freshPlayer.id,
                    formattedStart
                );
            }

            return res.json({

                success:
                    true,

                message:
                    'ACCESS GRANTED',

                redirect:
                    '/player.html'
            });

        } catch (err) {

            console.error(err);

            res.status(500).json({
                error:
                    'Server error during registration.'
            });
        }
    }
);

// ---------------------------------------------------------
// Player State
// ---------------------------------------------------------

app.get(
    '/api/player/state',
    authenticatePlayer,
    async (req, res) => {

        try {

            const player =
                await db.getPlayerById(
                    req.player.id
                );

            if (!player) {

                return res.status(404).json({
                    error:
                        'Player not found.'
                });
            }

            const settings =
                await db.getSettings();

            // -------------------------------------------------
            // IMPORTANT:
            //
            // Even if the player has a valid cookie,
            // they cannot access the game before START.
            // -------------------------------------------------

            if (
                !settings ||
                settings.status !== 'active'
            ) {

                return res.status(403).json({

                    error:
                        'Competition has not started yet.',

                    competitionStatus:
                        settings
                            ? settings.status
                            : 'paused'
                });
            }

            const timeElapsed =
                getElapsedTime(
                    player.start_time,
                    settings.paused_at,
                    settings.status
                );

            const timeLeftMs =
                Math.max(
                    0,
                    COMPETITION_DURATION_MS -
                    timeElapsed
                );

            // -------------------------------------------------
            // Time expired
            // -------------------------------------------------

            if (
                timeLeftMs === 0 &&
                player.status === 'active' &&
                settings.status === 'active'
            ) {

                await db.updatePlayerStatus(
                    player.id,
                    'completed'
                );

                player.status =
                    'completed';
            }

            // -------------------------------------------------
            // Challenge
            // -------------------------------------------------

            let challengeData = null;

            if (
                player.current_mission <= 10 &&
                player.status !== 'completed'
            ) {

                const ch =
                    challenges[
                        player.current_mission
                    ];

                if (ch) {

                    challengeData = {

                        id: ch.id,

                        title:
                            ch.title,

                        difficulty:
                            ch.difficulty,

                        objective:
                            ch.objective,

                        story:
                            ch.story,

                        points:
                            ch.points,

                        hintsUsed:
                            player.hints_used || 0
                    };
                }
            }

            res.json({

                name:
                    player.name,

                score:
                    player.score,

                currentMission:
                    player.current_mission,

                status:
                    player.status,

                timeLeftMs:
                    timeLeftMs,

                competitionStatus:
                    settings.status,

                challenge:
                    challengeData
            });

        } catch (err) {

            console.error(err);

            res.status(500).json({
                error:
                    'Failed to fetch player state.'
            });
        }
    }
);

// =========================================================
// TERMINAL
// =========================================================

app.post(
    '/api/terminal/execute',
    authenticatePlayer,
    async (req, res) => {

        const {
            command,
            args,
            cwd
        } = req.body;

        try {

            const player =
                await db.getPlayerById(
                    req.player.id
                );

            const settings =
                await db.getSettings();

            // -------------------------------------------------
            // BLOCK TERMINAL BEFORE START / WHILE PAUSED
            // -------------------------------------------------

            if (settings.status !== 'active') {

                return res.status(403).json({

                    error:
                        'Competition is currently paused.',

                    output:
                        'Competition has not started yet. Terminal access is disabled.',

                    cwd:
                        cwd || '~',

                    competitionStatus:
                        settings.status
                });
            }

            // -------------------------------------------------
            // Time check
            // -------------------------------------------------

            const timeElapsed =
                getElapsedTime(
                    player.start_time
                );

            if (
                timeElapsed >=
                    COMPETITION_DURATION_MS ||
                player.status === 'completed'
            ) {

                return res.json({

                    output:
                        'Error: Time is up or competition finished.',

                    cwd:
                        cwd || '~'
                });
            }

            const currentMission =
                player.current_mission;

            const challenge =
                challenges[currentMission];

            if (!challenge) {

                return res.json({

                    output:
                        'System Error: Challenge data not loaded.',

                    cwd:
                        cwd || '~'
                });
            }

            const result =
                challenge.handleCommand(
                    command,
                    args,
                    cwd || '~'
                );

            res.json(result);

        } catch (err) {

            console.error(err);

            res.status(500).json({

                output:
                    'Internal server error processing command.',

                cwd:
                    req.body.cwd
            });
        }
    }
);

// =========================================================
// SUBMIT FLAG
// =========================================================

app.post(
    '/api/player/submit-flag',
    authenticatePlayer,
    async (req, res) => {

        const { flag } = req.body;

        try {

            const player =
                await db.getPlayerById(
                    req.player.id
                );

            const settings =
                await db.getSettings();

            // -------------------------------------------------
            // BLOCK WHILE NOT ACTIVE
            // -------------------------------------------------

            if (settings.status !== 'active') {

                return res.status(403).json({
                    error:
                        'Competition has not started yet.'
                });
            }

            // -------------------------------------------------
            // Time check
            // -------------------------------------------------

            const timeElapsed =
                getElapsedTime(
                    player.start_time
                );

            if (
                timeElapsed >=
                    COMPETITION_DURATION_MS ||
                player.status === 'completed'
            ) {

                return res.status(403).json({
                    error:
                        'Time is up. Cannot submit flags.'
                });
            }

            const currentMission =
                player.current_mission;

            const challenge =
                challenges[currentMission];

            if (!challenge) {

                return res.status(500).json({
                    error:
                        'Challenge configuration missing.'
                });
            }

            // -------------------------------------------------
            // Validate flag
            // -------------------------------------------------

            if (
                challenge.validateFlag(flag)
            ) {

                const newMission =
                    currentMission + 1;

                const pointsEarned =
                    challenge.points;

                let newStatus =
                    'active';

                if (newMission > 10) {
                    newStatus =
                        'completed';
                }

                await db.advancePlayer(
                    player.id,
                    newMission,
                    pointsEarned,
                    newStatus
                );

                return res.json({

                    success:
                        true,

                    message:
                        '✓ Mission completed!',

                    points:
                        pointsEarned,

                    completed:
                        newMission > 10
                });

            } else {

                return res.json({

                    success:
                        false,

                    message:
                        'Incorrect flag. Keep investigating.'
                });
            }

        } catch (err) {

            console.error(err);

            res.status(500).json({
                error:
                    'Error validating flag.'
            });
        }
    }
);

// =========================================================
// HINT
// =========================================================

app.post(
    '/api/player/hint',
    authenticatePlayer,
    async (req, res) => {

        try {

            const player =
                await db.getPlayerById(
                    req.player.id
                );

            const settings =
                await db.getSettings();

            // -------------------------------------------------
            // BLOCK WHILE NOT ACTIVE
            // -------------------------------------------------

            if (settings.status !== 'active') {

                return res.status(403).json({
                    error:
                        'Competition has not started yet.'
                });
            }

            const challenge =
                challenges[
                    player.current_mission
                ];

            if (!challenge) {

                return res.status(500).json({
                    error:
                        'Challenge not found.'
                });
            }

            const hintsArray =
                challenge.hints || [];

            const currentHintIndex =
                player.hints_used;

            if (
                currentHintIndex >=
                hintsArray.length
            ) {

                return res.json({

                    hint:
                        'No more hints available for this mission.',

                    cost:
                        0
                });
            }

            const hint =
                hintsArray[
                    currentHintIndex
                ];

            const cost =
                hint.cost || 50;

            await db.recordHintUsage(
                player.id,
                cost
            );

            res.json({

                hint:
                    hint.text,

                cost:
                    cost
            });

        } catch (err) {

            console.error(err);

            res.status(500).json({
                error:
                    'Error fetching hint.'
            });
        }
    }
);

// =========================================================
// ADMIN
// =========================================================

// ---------------------------------------------------------
// Admin Login
// ---------------------------------------------------------

app.post(
    '/api/admin/login',
    (req, res) => {

        const {
            username,
            password
        } = req.body;

        if (
            username === 'admin' &&
            password === ADMIN_PASSWORD
        ) {

            const token =
                jwt.sign(
                    {
                        role:
                            'admin'
                    },
                    JWT_SECRET,
                    {
                        expiresIn:
                            '12h'
                    }
                );

            res.cookie(
                'adminToken',
                token,
                {
                    httpOnly:
                        true,

                    sameSite:
                        'strict'
                }
            );

            res.json({

                success:
                    true,

                redirect:
                    '/admin/admin.html'
            });

        } else {

            res.status(401).json({
                error:
                    'Invalid credentials.'
            });
        }
    }
);

// ---------------------------------------------------------
// Admin Stats
// ---------------------------------------------------------

app.get(
    '/api/admin/stats',
    authenticateAdmin,
    async (req, res) => {

        try {

            const stats =
                await db.getAdminStats();

            const leaderboard =
                await db.getLeaderboard();

            const settings =
                await db.getSettings();

            res.json({

                stats,

                leaderboard,

                settings
            });

        } catch (err) {

            console.error(err);

            res.status(500).json({
                error:
                    'Failed to retrieve admin stats.'
            });
        }
    }
);

// =========================================================
// ADMIN CONTROL
// =========================================================

app.post(
    '/api/admin/control',
    authenticateAdmin,
    async (req, res) => {

        const { action } = req.body;

        try {

            const settings =
                await db.getSettings();

            // =================================================
            // PAUSE
            // =================================================

            if (action === 'pause') {

                if (
                    settings.status === 'active'
                ) {

                    await db.updateSettings({

                        status:
                            'paused',

                        paused_at:
                            new Date().toISOString()
                    });
                }

            }

            // =================================================
            // START / RESUME
            // =================================================

            else if (action === 'start') {

                // -------------------------------------------------
                // RESUME FROM PAUSE
                // -------------------------------------------------

                if (
                    settings.status === 'paused' &&
                    settings.paused_at
                ) {

                    const pausedDuration =
                        Date.now() -
                        new Date(
                            settings.paused_at
                        ).getTime();

                    const players =
                        await db.getAllPlayers();

                    for (
                        const player
                        of players
                    ) {

                        if (
                            player.status === 'active'
                        ) {

                            // -----------------------------------------
                            // Existing player
                            // -----------------------------------------

                            if (
                                player.start_time
                            ) {

                                const oldStart =
                                    new Date(
                                        player.start_time + 'Z'
                                    ).getTime();

                                const newStart =
                                    new Date(
                                        oldStart +
                                        pausedDuration
                                    );

                                const formattedStart =
                                    newStart
                                        .toISOString()
                                        .replace(
                                            'T',
                                            ' '
                                        )
                                        .replace(
                                            'Z',
                                            ''
                                        );

                                await db.updatePlayerStartTime(
                                    player.id,
                                    formattedStart
                                );

                            }

                            // -----------------------------------------
                            // Player registered before START
                            // -----------------------------------------

                            else {

                                const formattedStart =
                                    new Date()
                                        .toISOString()
                                        .replace(
                                            'T',
                                            ' '
                                        )
                                        .replace(
                                            'Z',
                                            ''
                                        );

                                await db.updatePlayerStartTime(
                                    player.id,
                                    formattedStart
                                );
                            }
                        }
                    }

                    await db.updateSettings({

                        status:
                            'active',

                        paused_at:
                            ''
                    });

                }

                // -------------------------------------------------
                // START FROM INITIAL PAUSED STATE
                // -------------------------------------------------

                else if (
                    settings.status !== 'active'
                ) {

                    const players =
                        await db.getAllPlayers();

                    const now =
                        new Date();

                    const formattedNow =
                        now
                            .toISOString()
                            .replace(
                                'T',
                                ' '
                            )
                            .replace(
                                'Z',
                                ''
                            );

                    for (
                        const player
                        of players
                    ) {

                        if (
                            player.status === 'active' &&
                            !player.start_time
                        ) {

                            await db.updatePlayerStartTime(
                                player.id,
                                formattedNow
                            );
                        }
                    }

                    await db.updateSettings({

                        status:
                            'active',

                        paused_at:
                            ''
                    });
                }
            }

            // =================================================
            // RESET
            // =================================================

            else if (action === 'reset') {

                await db.resetCompetition();

                // -------------------------------------------------
                // IMPORTANT:
                //
                // Your existing database.js resetCompetition()
                // currently sets status to active.
                //
                // Override it here so reset returns the
                // competition to "not started".
                // -------------------------------------------------

                await db.updateSettings({

                    status:
                        'paused',

                    paused_at:
                        ''
                });
            }

            // =================================================
            // INVALID
            // =================================================

            else {

                return res.status(400).json({
                    error:
                        'Invalid action'
                });
            }

            res.json({

                success:
                    true,

                message:
                    action === 'start'
                        ? 'Competition started/resumed.'
                        : action === 'pause'
                            ? 'Competition paused.'
                            : 'Competition reset.'
            });

        } catch (err) {

            console.error(err);

            res.status(500).json({
                error:
                    'Failed to perform control action.'
            });
        }
    }
);

// =========================================================
// START SERVER
// =========================================================

app.listen(
    PORT,
    () => {

        console.log(
            `[+] OverTheWire Sympo Server running on port ${PORT}`
        );

        db.initDb()
            .then(() => {

                console.log(
                    `[+] Database initialized.`
                );

            })
            .catch((err) => {

                console.error(
                    '[ERROR] Database initialization failed:',
                    err
                );
            });
    }
);
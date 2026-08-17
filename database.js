const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'sempo.db');
const db = new sqlite3.Database(dbPath);

// ---------------------------------------------------------
// Database Helpers
// ---------------------------------------------------------

const run = (query, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(query, params, function (err) {
            if (err) {
                console.error('Database run error:', err.message);
                reject(err);
            } else {
                resolve({
                    id: this.lastID,
                    changes: this.changes
                });
            }
        });
    });
};

const get = (query, params = []) => {
    return new Promise((resolve, reject) => {
        db.get(query, params, (err, row) => {
            if (err) {
                console.error('Database get error:', err.message);
                reject(err);
            } else {
                resolve(row);
            }
        });
    });
};

const all = (query, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(query, params, (err, rows) => {
            if (err) {
                console.error('Database all error:', err.message);
                reject(err);
            } else {
                resolve(rows);
            }
        });
    });
};

// ---------------------------------------------------------
// Initialize Database
// ---------------------------------------------------------

const initDb = async () => {

    await run(`
        CREATE TABLE IF NOT EXISTS players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            college TEXT,
            participant_id TEXT UNIQUE NOT NULL,
            start_time DATETIME DEFAULT NULL,
            end_time DATETIME,
            current_mission INTEGER DEFAULT 1,
            score INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            hints_used INTEGER DEFAULT 0
        )
    `);

    await run(`
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    `);

    // -----------------------------------------------------
    // Competition status
    // -----------------------------------------------------

    const statusRow = await get(
        `SELECT value FROM settings WHERE key = 'status'`
    );

    if (!statusRow) {
        // IMPORTANT:
        // Competition must NOT automatically start.
        await run(
            `INSERT INTO settings (key, value)
             VALUES ('status', 'paused')`
        );
    }

    // -----------------------------------------------------
    // Pause timestamp
    // -----------------------------------------------------

    const pausedAtRow = await get(
        `SELECT value FROM settings WHERE key = 'paused_at'`
    );

    if (!pausedAtRow) {
        await run(
            `INSERT INTO settings (key, value)
             VALUES ('paused_at', '')`
        );
    }
};

// ---------------------------------------------------------
// Settings
// ---------------------------------------------------------

const getSettings = async () => {

    const statusRow = await get(
        `SELECT value FROM settings WHERE key = 'status'`
    );

    const pausedAtRow = await get(
        `SELECT value FROM settings WHERE key = 'paused_at'`
    );

    return {
        status: statusRow ? statusRow.value : 'paused',
        paused_at: pausedAtRow ? pausedAtRow.value : ''
    };
};

const updateSettings = async (settings) => {

    if (settings.status !== undefined) {
        await run(
            `UPDATE settings
             SET value = ?
             WHERE key = 'status'`,
            [settings.status]
        );
    }

    if (settings.paused_at !== undefined) {
        await run(
            `UPDATE settings
             SET value = ?
             WHERE key = 'paused_at'`,
            [settings.paused_at]
        );
    }
};

// ---------------------------------------------------------
// Players
// ---------------------------------------------------------

const getPlayerByParticipantId = async (participantId) => {
    return await get(
        `SELECT * FROM players
         WHERE participant_id = ?`,
        [participantId]
    );
};

const getPlayerById = async (id) => {
    return await get(
        `SELECT * FROM players
         WHERE id = ?`,
        [id]
    );
};

const getAllPlayers = async () => {
    return await all(
        `SELECT * FROM players`
    );
};

// ---------------------------------------------------------
// Player Timer
// ---------------------------------------------------------

const updatePlayerStartTime = async (id, startTime) => {

    await run(
        `UPDATE players
         SET start_time = ?
         WHERE id = ?`,
        [startTime, id]
    );
};

// ---------------------------------------------------------
// Create Player
// ---------------------------------------------------------

const createPlayer = async (
    name,
    college,
    participantId
) => {

    // IMPORTANT:
    // Player registration does NOT start the timer.
    // The timer starts only when the competition is active.

    const result = await run(
        `INSERT INTO players
        (
            name,
            college,
            participant_id,
            start_time,
            current_mission,
            score,
            status,
            hints_used
        )
        VALUES (?, ?, ?, NULL, 1, 0, 'active', 0)`,
        [
            name,
            college,
            participantId
        ]
    );

    return await getPlayerById(result.id);
};

// ---------------------------------------------------------
// Player Status
// ---------------------------------------------------------

const updatePlayerStatus = async (id, status) => {

    let query = `
        UPDATE players
        SET status = ?
    `;

    if (status === 'completed') {
        query += `,
            end_time = CURRENT_TIMESTAMP
        `;
    }

    query += `
        WHERE id = ?
    `;

    await run(query, [
        status,
        id
    ]);
};

// ---------------------------------------------------------
// Advance Player
// ---------------------------------------------------------

const advancePlayer = async (
    id,
    newMission,
    pointsEarned,
    newStatus
) => {

    let query = `
        UPDATE players
        SET
            current_mission = ?,
            score = score + ?,
            status = ?
    `;

    if (newStatus === 'completed') {
        query += `,
            end_time = CURRENT_TIMESTAMP
        `;
    }

    query += `
        WHERE id = ?
    `;

    await run(query, [
        newMission,
        pointsEarned,
        newStatus,
        id
    ]);
};

// ---------------------------------------------------------
// Hints
// ---------------------------------------------------------

const recordHintUsage = async (id, cost) => {

    await run(
        `UPDATE players
         SET
            hints_used = hints_used + 1,
            score = score - ?
         WHERE id = ?`,
        [
            cost,
            id
        ]
    );
};

// ---------------------------------------------------------
// Admin Statistics
// ---------------------------------------------------------

const getAdminStats = async () => {

    const total = await get(
        `SELECT COUNT(*) as count
         FROM players`
    );

    const active = await get(
        `SELECT COUNT(*) as count
         FROM players
         WHERE status = 'active'`
    );

    const completed = await get(
        `SELECT COUNT(*) as count
         FROM players
         WHERE status = 'completed'`
    );

    const scores = await get(
        `SELECT
            MAX(score) as maxScore,
            AVG(score) as avgScore
         FROM players`
    );

    return {
        totalParticipants: total.count,
        activeParticipants: active.count,
        completedParticipants: completed.count,
        highestScore: scores.maxScore || 0,
        averageScore: Math.round(scores.avgScore || 0)
    };
};

// ---------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------

const getLeaderboard = async () => {

    return await all(`
        SELECT
            name,
            college,
            participant_id,
            score,
            current_mission,
            status,
            hints_used,
            start_time,
            end_time
        FROM players
        ORDER BY
            score DESC,
            current_mission DESC,
            hints_used ASC,
            start_time ASC
    `);
};

// ---------------------------------------------------------
// Reset Competition
// ---------------------------------------------------------

const resetCompetition = async () => {

    await run(
        `DELETE FROM players`
    );

    await run(
        `DELETE FROM sqlite_sequence
         WHERE name = 'players'`
    );

    // IMPORTANT:
    // Reset must NOT automatically start competition.
    await updateSettings({
        status: 'paused',
        paused_at: ''
    });
};

// ---------------------------------------------------------
// Exports
// ---------------------------------------------------------

module.exports = {
    initDb,
    getSettings,
    updateSettings,
    getPlayerByParticipantId,
    getPlayerById,
    getAllPlayers,
    updatePlayerStartTime,
    createPlayer,
    updatePlayerStatus,
    advancePlayer,
    recordHintUsage,
    getAdminStats,
    getLeaderboard,
    resetCompetition
};
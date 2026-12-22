
const Database = require('better-sqlite3');

// Connect to the SQLite database
const path = require('path');

const db = new Database(
    path.join(__dirname, '..', 'patient_tracker.db')
);

// Enable foreign key constraints
db.pragma('foreign_keys = ON');

// Create database tables
db.exec(`
    CREATE TABLE IF NOT EXISTS clinicians (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        specialty TEXT
    );

    CREATE TABLE IF NOT EXISTS patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        date_of_birth TEXT,
        gender TEXT
    );

    CREATE TABLE IF NOT EXISTS visits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        clinician_id INTEGER NOT NULL,
        patient_id INTEGER NOT NULL,
        visit_date TEXT DEFAULT CURRENT_TIMESTAMP,
        notes TEXT,
        FOREIGN KEY (clinician_id) REFERENCES clinicians(id),
        FOREIGN KEY (patient_id) REFERENCES patients(id)
    );
`);

console.log('SQLite database connected and tables created!');

module.exports = db;

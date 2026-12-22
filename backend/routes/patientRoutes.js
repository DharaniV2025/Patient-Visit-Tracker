
const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET - Fetch all patients
router.get('/', (req, res) => {
    try {
        const patients = db.prepare(
            'SELECT * FROM patients'
        ).all();

        res.status(200).json(patients);

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


// POST - Add a new patient
// POST - Create a new patient
router.post('/', (req, res) => {
    try {
        const { name, date_of_birth, gender } = req.body;

        if (!name) {
            return res.status(400).json({
                error: 'Patient name is required'
            });
        }

        const stmt = db.prepare(`
            INSERT INTO patients (name, date_of_birth, gender)
            VALUES (?, ?, ?)
        `);

        const result = stmt.run(name, date_of_birth, gender);

        res.status(201).json({
            message: 'Patient created successfully',
            id: result.lastInsertRowid
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


// PUT - Update patient
router.put('/:id', (req, res) => {
    try {
        const { name, date_of_birth, gender } = req.body;
        const { id } = req.params;

        const stmt = db.prepare(`
            UPDATE patients
            SET name = ?, date_of_birth = ?, gender = ?
            WHERE id = ?
        `);

        const result = stmt.run(name, date_of_birth, gender, id);

        if (result.changes === 0) {
            return res.status(404).json({
                error: 'Patient not found'
            });
        }

        res.status(200).json({
            message: 'Patient updated successfully'
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


// DELETE - Delete patient
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;

        const stmt = db.prepare(`
            DELETE FROM patients
            WHERE id = ?
        `);

        const result = stmt.run(id);

        if (result.changes === 0) {
            return res.status(404).json({
                error: 'Patient not found'
            });
        }

        res.status(200).json({
            message: 'Patient deleted successfully'
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// Export router
module.exports = router;

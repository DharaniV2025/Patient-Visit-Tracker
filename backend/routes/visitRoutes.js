
const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET - Retrieve all visits in reverse chronological order
router.get('/', (req, res) => {
    try {
        const visits = db.prepare(`
            SELECT
                visits.id,
                visits.clinician_id,
                clinicians.name AS clinician_name,
                clinicians.specialty AS clinician_specialty,
                visits.patient_id,
                patients.name AS patient_name,
                visits.visit_date,
                visits.notes
            FROM visits
            JOIN clinicians
                ON visits.clinician_id = clinicians.id
            JOIN patients
                ON visits.patient_id = patients.id
            ORDER BY visits.visit_date DESC
        `).all();

        res.status(200).json(visits);

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// POST - Record a new visit
router.post('/', (req, res) => {
    try {
        const { clinician_id, patient_id, notes } = req.body;

        if (!clinician_id || !patient_id) {
            return res.status(400).json({
                error: 'Clinician ID and Patient ID are required'
            });
        }

        const stmt = db.prepare(`
            INSERT INTO visits (clinician_id, patient_id, visit_date, notes)
            VALUES (?, ?, CURRENT_TIMESTAMP, ?)
        `);

        const result = stmt.run(
            clinician_id,
            patient_id,
            notes || null
        );

        res.status(201).json({
            message: 'Visit recorded successfully',
            id: result.lastInsertRowid
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


 // PUT - Update an existing visit
router.put('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { clinician_id, patient_id, notes } = req.body;

        if (!clinician_id || !patient_id) {
            return res.status(400).json({
                error: 'Clinician ID and Patient ID are required'
            });
        }

        const stmt = db.prepare(`
            UPDATE visits
            SET clinician_id = ?, patient_id = ?, notes = ?
            WHERE id = ?
        `);

        const result = stmt.run(
            clinician_id,
            patient_id,
            notes || null,
            id
        );

        if (result.changes === 0) {
            return res.status(404).json({
                error: 'Visit not found'
            });
        }

        res.status(200).json({
            message: 'Visit updated successfully'
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


 // DELETE - Delete an existing visit
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;

        const stmt = db.prepare(`
            DELETE FROM visits
            WHERE id = ?
        `);

        const result = stmt.run(id);

        if (result.changes === 0) {
            return res.status(404).json({
                error: 'Visit not found'
            });
        }

        res.status(200).json({
            message: 'Visit deleted successfully'
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


module.exports = router;


const express = require('express');
const router = express.Router();

const db = require('../config/database');

// GET all clinicians
router.get('/', (req, res) => {
    try {
        const clinicians = db.prepare(
            'SELECT * FROM clinicians'
        ).all();

        res.status(200).json(clinicians);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Add a new clinician
router.post('/', (req, res) => {
    try {
        const { name, specialty } = req.body;

        if (!name) {
            return res.status(400).json({
                message: 'Clinician name is required'
            });
        }

        const result = db.prepare(
            'INSERT INTO clinicians (name, specialty) VALUES (?, ?)'
        ).run(name, specialty || null);

        res.status(201).json({
            message: 'Clinician added successfully',
            clinicianId: result.lastInsertRowid
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PUT - Update an existing clinician
router.put('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { name, specialty } = req.body;

        if (!name) {
            return res.status(400).json({
                message: 'Clinician name is required'
            });
        }

        const result = db.prepare(
            'UPDATE clinicians SET name = ?, specialty = ? WHERE id = ?'
        ).run(name, specialty || null, id);

        if (result.changes === 0) {
            return res.status(404).json({
                message: 'Clinician not found'
            });
        }

        res.status(200).json({
            message: 'Clinician updated successfully'
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


// DELETE - Delete a clinician
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;

        const result = db.prepare(
            'DELETE FROM clinicians WHERE id = ?'
        ).run(id);

        if (result.changes === 0) {
            return res.status(404).json({
                message: 'Clinician not found'
            });
        }

        res.status(200).json({
            message: 'Clinician deleted successfully'
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

module.exports = router;

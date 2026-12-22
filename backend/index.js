
const express = require('express');
const cors = require('cors');

const db = require('./config/database');
const clinicianRoutes = require('./routes/clinicianRoutes');
const patientRoutes = require('./routes/patientRoutes');
const visitRoutes = require('./routes/visitRoutes');


const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/clinicians', clinicianRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/visits', visitRoutes);

const PORT = 5000;

app.get('/', (req, res) => {
    res.send('Patient Visit Tracker Backend is running!');
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

const express = require("express");
const router = express.Router();

const db = require("../config/database");

const {
  normalizeInternationalMobile,
  normalizePatientFields,
  findDuplicatePerson,
  getValidationField,
  validatePatientFields,
} = require("../utils/validation");

const PATIENT_COLUMNS = `
  id,
  name,
  date_of_birth,
  gender,
  aadhar_number,
  mobile_number,
  email,
  patient_type,
  nationality,
  id_type,
  id_number,
  issuing_country,
  mobile_country_code,
  mobile_country
`;

function sendWriteError(res, error) {
  if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
    const message = String(error.message);
    const field = message.includes("email")
      ? "email"
      : message.includes("mobile")
        ? "mobile_number"
        : "id_number";
    const validationMessage = field === "email"
      ? "This email address is already registered."
      : field === "mobile_number"
        ? "This mobile number is already registered."
        : "This ID number is already registered.";

    return res.status(409).json({
      field,
      error: validationMessage,
      message: validationMessage,
    });
  }

  if (String(error.code || "").startsWith("SQLITE_CONSTRAINT")) {
    return res.status(409).json({
      message: "This record conflicts with an existing record.",
    });
  }

  return res.status(500).json({
    message: "Failed to save patient.",
  });
}

// GET all patients
router.get("/", (req, res) => {
  try {
    const patients = db.prepare(`
      SELECT ${PATIENT_COLUMNS}
      FROM patients
      ORDER BY id DESC
    `).all();

    res.json(patients);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch patients.",
    });
  }
});

// CREATE patient
router.post("/", (req, res) => {
  const patientData = normalizePatientFields(req.body);
  const validationError = validatePatientFields(patientData);

  if (validationError) {
    return res.status(400).json({
      field: getValidationField(validationError),
      error: validationError,
      message: validationError,
    });
  }

  const duplicate = findDuplicatePerson(db, "patients", patientData);
  if (duplicate) {
    return res.status(409).json({
      field: duplicate.field,
      error: duplicate.message,
      message: duplicate.message,
    });
  }

  try {
    const result = db.prepare(`
      INSERT INTO patients (
        name,
        date_of_birth,
        gender,
        aadhar_number,
        mobile_number,
        email,
        patient_type,
        nationality,
        id_type,
        id_number,
        issuing_country,
        mobile_country_code,
        mobile_country
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      patientData.name.trim(),
      patientData.date_of_birth,
      patientData.gender.trim(),
      patientData.id_type === "Aadhaar"
        ? String(patientData.id_number).replace(/\s/g, "")
        : null,
      normalizeInternationalMobile(
        patientData.mobile_number,
        patientData.mobile_country_code,
        patientData.mobile_country
      ),
      patientData.email.trim().toLowerCase(),
      patientData.patient_type,
      patientData.nationality,
      patientData.id_type,
      patientData.id_type === "Aadhaar"
        ? String(patientData.id_number).replace(/\s/g, "")
        : String(patientData.id_number).trim(),
      patientData.id_type === "Aadhaar" ? "IN" : patientData.issuing_country,
      patientData.mobile_country_code,
      patientData.mobile_country || null
    );

    const patient = db.prepare(`
      SELECT ${PATIENT_COLUMNS} FROM patients WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(patient);
  } catch (error) {
    return sendWriteError(res, error);
  }
});

// UPDATE patient
router.put("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid patient ID.",
    });
  }
  if (!db.prepare("SELECT id FROM patients WHERE id = ?").get(id)) {
    return res.status(404).json({
      message: "Patient not found.",
    });
  }

  const patientData = normalizePatientFields(req.body);
  const validationError = validatePatientFields(patientData);

  if (validationError) {
    return res.status(400).json({
      field: getValidationField(validationError),
      error: validationError,
      message: validationError,
    });
  }

  const duplicate = findDuplicatePerson(
    db,
    "patients",
    patientData,
    id
  );
  if (duplicate) {
    return res.status(409).json({
      field: duplicate.field,
      error: duplicate.message,
      message: duplicate.message,
    });
  }

  try {
    const result = db.prepare(`
      UPDATE patients
      SET
        name = ?,
        date_of_birth = ?,
        gender = ?,
        aadhar_number = ?,
        mobile_number = ?,
        email = ?,
        patient_type = ?,
        nationality = ?,
        id_type = ?,
        id_number = ?,
        issuing_country = ?,
        mobile_country_code = ?,
        mobile_country = ?
      WHERE id = ?
    `).run(
      patientData.name.trim(),
      patientData.date_of_birth,
      patientData.gender.trim(),
      patientData.id_type === "Aadhaar"
        ? String(patientData.id_number).replace(/\s/g, "")
        : null,
      normalizeInternationalMobile(
        patientData.mobile_number,
        patientData.mobile_country_code,
        patientData.mobile_country
      ),
      patientData.email.trim().toLowerCase(),
      patientData.patient_type,
      patientData.nationality,
      patientData.id_type,
      patientData.id_type === "Aadhaar"
        ? String(patientData.id_number).replace(/\s/g, "")
        : String(patientData.id_number).trim(),
      patientData.id_type === "Aadhaar" ? "IN" : patientData.issuing_country,
      patientData.mobile_country_code,
      patientData.mobile_country || null,
      id
    );

    if (!result.changes) {
      return res.status(404).json({
        message: "Patient not found.",
      });
    }

    const patient = db.prepare(
      `SELECT ${PATIENT_COLUMNS} FROM patients WHERE id = ?`
    ).get(id);

    res.json(patient);
  } catch (error) {
    return sendWriteError(res, error);
  }
});

// DELETE patient
router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid patient ID.",
    });
  }

  try {
    const result = db.prepare(
      "DELETE FROM patients WHERE id = ?"
    ).run(id);

    if (!result.changes) {
      return res.status(404).json({
        message: "Patient not found.",
      });
    }

    res.json({
      message: "Patient deleted successfully.",
    });
  } catch (error) {
    if (String(error.message).includes("FOREIGN KEY constraint failed")) {
      return res.status(409).json({
        message: "Cannot delete patient linked to visits.",
      });
    }

    res.status(500).json({
      message: "Failed to delete patient.",
    });
  }
});

// GET patient by ID
router.get("/:id", (req, res) => {
  const { id } = req.params;

  const patient = db
    .prepare(
      `SELECT id, name, date_of_birth, gender,
              aadhar_number, mobile_number, email, patient_type, nationality,
              id_type, id_number, issuing_country, mobile_country_code,
              mobile_country
       FROM patients
       WHERE id = ?`
    )
    .get(id);

  if (!patient) {
    return res.status(404).json({
      message: "Patient not found",
    });
  }

  res.json(patient);
});

module.exports = router;
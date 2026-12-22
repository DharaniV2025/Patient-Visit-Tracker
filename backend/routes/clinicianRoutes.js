
const express = require("express");
const router = express.Router();

const db = require("../config/database");
const {
  normalizeClinicianFields,
  normalizeInternationalMobile,
  normalizeOptionalText,
  findDuplicatePerson,
  getValidationField,
  validateClinicianFields,
} = require("../utils/validation");

const CLINICIAN_COLUMNS = `
  id,
  name,
  specialty,
  gender,
  date_of_birth,
  aadhar_number,
  mobile_number,
  email,
  experience,
  clinician_type,
  nationality,
  id_type,
  id_number,
  issuing_country,
  mobile_country_code,
  mobile_country,
  medical_registration_number,
  indian_registration_number,
  nmc_temporary_permission_number,
  foreign_medical_license_number,
  registration_issuing_country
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

  return res.status(500).json({ error: error.message });
}

// GET all clinicians
router.get("/", (req, res) => {
  try {
    const clinicians = db.prepare(`
      SELECT ${CLINICIAN_COLUMNS}
      FROM clinicians
      ORDER BY id DESC
    `).all();

    res.status(200).json(clinicians);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Add clinician
router.post("/", (req, res) => {
  const clinicianData = normalizeClinicianFields(req.body);
  const validationError = validateClinicianFields(clinicianData);

  if (validationError) {
    return res.status(400).json({
      field: getValidationField(validationError),
      error: validationError,
      message: validationError
    });
  }

  const duplicate = findDuplicatePerson(db, "clinicians", clinicianData);
  if (duplicate) {
    return res.status(409).json({
      field: duplicate.field,
      error: duplicate.message,
      message: duplicate.message,
    });
  }

  try {
    const result = db.prepare(`
      INSERT INTO clinicians (
        name,
        specialty,
        gender,
        date_of_birth,
        aadhar_number,
        mobile_number,
        email,
        experience,
        clinician_type,
        nationality,
        id_type,
        id_number,
        issuing_country,
        mobile_country_code,
        mobile_country,
        medical_registration_number,
        indian_registration_number,
        nmc_temporary_permission_number,
        foreign_medical_license_number,
        registration_issuing_country
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      clinicianData.name.trim(),
      clinicianData.specialty.trim(),
      clinicianData.gender,
      clinicianData.date_of_birth,
      clinicianData.id_type === "Aadhaar"
        ? String(clinicianData.id_number).replace(/\s/g, "")
        : null,
      normalizeInternationalMobile(
        clinicianData.mobile_number,
        clinicianData.mobile_country_code,
        clinicianData.mobile_country
      ),
      clinicianData.email.trim().toLowerCase(),
      Number(clinicianData.experience),
      clinicianData.clinician_type,
      clinicianData.nationality,
      clinicianData.id_type,
      String(clinicianData.id_number).trim(),
      clinicianData.id_type === "Aadhaar" ? "IN" : clinicianData.issuing_country,
      clinicianData.mobile_country_code,
      clinicianData.mobile_country || null,
      normalizeOptionalText(clinicianData.medical_registration_number),
      normalizeOptionalText(clinicianData.indian_registration_number),
      normalizeOptionalText(clinicianData.nmc_temporary_permission_number),
      normalizeOptionalText(clinicianData.foreign_medical_license_number),
      normalizeOptionalText(clinicianData.registration_issuing_country)
    );

    const clinician = db.prepare(
      `SELECT ${CLINICIAN_COLUMNS} FROM clinicians WHERE id = ?`
    ).get(result.lastInsertRowid);

    res.status(201).json(clinician);
  } catch (error) {
    return sendWriteError(res, error);
  }
});

// PUT - Update clinician
router.put("/:id", (req, res) => {
  const clinicianData = normalizeClinicianFields(req.body);
  const validationError = validateClinicianFields(clinicianData);

  if (validationError) {
    return res.status(400).json({
      field: getValidationField(validationError),
      error: validationError,
      message: validationError
    });
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid clinician ID"
    });
  }
  const existingClinician = db
    .prepare("SELECT id, gender FROM clinicians WHERE id = ?")
    .get(id);
  if (!existingClinician) {
    return res.status(404).json({
      message: "Clinician not found"
    });
  }
  const clinicianGender = Object.prototype.hasOwnProperty.call(
    req.body || {},
    "gender"
  )
    ? clinicianData.gender
    : existingClinician.gender;

  const duplicate = findDuplicatePerson(
    db,
    "clinicians",
    clinicianData,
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
      UPDATE clinicians
      SET
        name = ?,
        specialty = ?,
        gender = ?,
        date_of_birth = ?,
        aadhar_number = ?,
        mobile_number = ?,
        email = ?,
        experience = ?,
        clinician_type = ?,
        nationality = ?,
        id_type = ?,
        id_number = ?,
        issuing_country = ?,
        mobile_country_code = ?,
        mobile_country = ?,
        medical_registration_number = ?,
        indian_registration_number = ?,
        nmc_temporary_permission_number = ?,
        foreign_medical_license_number = ?,
        registration_issuing_country = ?
      WHERE id = ?
    `).run(
      clinicianData.name.trim(),
      clinicianData.specialty.trim(),
      clinicianGender,
      clinicianData.date_of_birth,
      clinicianData.id_type === "Aadhaar"
        ? String(clinicianData.id_number).replace(/\s/g, "")
        : null,
      normalizeInternationalMobile(
        clinicianData.mobile_number,
        clinicianData.mobile_country_code,
        clinicianData.mobile_country
      ),
      clinicianData.email.trim().toLowerCase(),
      Number(clinicianData.experience),
      clinicianData.clinician_type,
      clinicianData.nationality,
      clinicianData.id_type,
      String(clinicianData.id_number).trim(),
      clinicianData.id_type === "Aadhaar" ? "IN" : clinicianData.issuing_country,
      clinicianData.mobile_country_code,
      clinicianData.mobile_country || null,
      normalizeOptionalText(clinicianData.medical_registration_number),
      normalizeOptionalText(clinicianData.indian_registration_number),
      normalizeOptionalText(clinicianData.nmc_temporary_permission_number),
      normalizeOptionalText(clinicianData.foreign_medical_license_number),
      normalizeOptionalText(clinicianData.registration_issuing_country),
      id
    );

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Clinician not found"
      });
    }

    const clinician = db.prepare(
      `SELECT ${CLINICIAN_COLUMNS} FROM clinicians WHERE id = ?`
    ).get(id);

    res.status(200).json(clinician);
  } catch (error) {
    return sendWriteError(res, error);
  }
});

// DELETE - Delete clinician
router.delete("/:id", (req, res) => {
  try {
    const id = Number(req.params.id);

    const result = db.prepare(
      "DELETE FROM clinicians WHERE id = ?"
    ).run(id);

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Clinician not found"
      });
    }

    res.status(200).json({
      message: "Clinician deleted successfully"
    });
  } catch (error) {
    if (String(error.message).includes("FOREIGN KEY constraint failed")) {
      return res.status(409).json({
        message: "Cannot delete clinician linked to visits."
      });
    }

    res.status(500).json({ error: error.message });
  }
});

// GET clinician by ID
router.get("/:id", (req, res) => {
  const { id } = req.params;

  const clinician = db
    .prepare(
      `SELECT id, name, specialty, gender, date_of_birth,
              aadhar_number, mobile_number, email, experience,
              clinician_type, nationality, id_type, id_number, issuing_country,
              mobile_country_code, mobile_country, medical_registration_number,
              indian_registration_number, nmc_temporary_permission_number,
              foreign_medical_license_number, registration_issuing_country
       FROM clinicians
       WHERE id = ?`
    )
    .get(id);

  if (!clinician) {
    return res.status(404).json({
      message: "Clinician not found",
    });
  }

  res.json(clinician);
});

module.exports = router;

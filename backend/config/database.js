const Database = require("better-sqlite3");
const path = require("path");
const {
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
} = require("libphonenumber-js");
const {
  normalizeMobile,
  parseInternationalMobile,
} = require("../utils/validation");

const dbPath = path.join(__dirname, "..", "patient_tracker.db");
const db = new Database(dbPath);

db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS clinicians (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    specialty TEXT NOT NULL,
    gender TEXT,
    date_of_birth TEXT,
    aadhar_number TEXT,
    mobile_number TEXT,
    email TEXT,
    experience REAL,
    clinician_type TEXT,
    nationality TEXT,
    id_type TEXT,
    id_number TEXT,
    issuing_country TEXT,
    mobile_country_code TEXT,
    mobile_country TEXT,
    medical_registration_number TEXT,
    indian_registration_number TEXT,
    nmc_temporary_permission_number TEXT,
    foreign_medical_license_number TEXT,
    registration_issuing_country TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    date_of_birth TEXT,
    gender TEXT,
    aadhar_number TEXT,
    mobile_number TEXT,
    email TEXT,
    patient_type TEXT,
    nationality TEXT,
    id_type TEXT,
    id_number TEXT,
    issuing_country TEXT,
    mobile_country_code TEXT,
    mobile_country TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    clinician_id INTEGER NOT NULL,
    patient_id INTEGER NOT NULL,
    visit_date TEXT NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (clinician_id) REFERENCES clinicians(id) ON DELETE RESTRICT,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT
  );
`);

function addColumnIfMissing(tableName, columnName, columnDefinition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();

  const exists = columns.some((column) => column.name === columnName);

  if (!exists) {
    db.exec(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`
    );
  }
}

// Migrate existing database without deleting records
addColumnIfMissing("clinicians", "date_of_birth", "TEXT");
addColumnIfMissing("clinicians", "gender", "TEXT");
addColumnIfMissing("clinicians", "aadhar_number", "TEXT");
addColumnIfMissing("clinicians", "mobile_number", "TEXT");
addColumnIfMissing("clinicians", "email", "TEXT");
addColumnIfMissing("clinicians", "experience", "REAL");
addColumnIfMissing("clinicians", "clinician_type", "TEXT");
addColumnIfMissing("clinicians", "nationality", "TEXT");
addColumnIfMissing("clinicians", "id_type", "TEXT");
addColumnIfMissing("clinicians", "id_number", "TEXT");
addColumnIfMissing("clinicians", "issuing_country", "TEXT");
addColumnIfMissing("clinicians", "mobile_country_code", "TEXT");
addColumnIfMissing("clinicians", "mobile_country", "TEXT");
addColumnIfMissing("clinicians", "medical_registration_number", "TEXT");
addColumnIfMissing("clinicians", "indian_registration_number", "TEXT");
addColumnIfMissing("clinicians", "nmc_temporary_permission_number", "TEXT");
addColumnIfMissing("clinicians", "foreign_medical_license_number", "TEXT");
addColumnIfMissing("clinicians", "registration_issuing_country", "TEXT");

addColumnIfMissing("patients", "aadhar_number", "TEXT");
addColumnIfMissing("patients", "mobile_number", "TEXT");
addColumnIfMissing("patients", "email", "TEXT");
addColumnIfMissing("patients", "patient_type", "TEXT");
addColumnIfMissing("patients", "nationality", "TEXT");
addColumnIfMissing("patients", "id_type", "TEXT");
addColumnIfMissing("patients", "id_number", "TEXT");
addColumnIfMissing("patients", "issuing_country", "TEXT");
addColumnIfMissing("patients", "mobile_country_code", "TEXT");
addColumnIfMissing("patients", "mobile_country", "TEXT");

db.exec(`
  UPDATE clinicians
  SET clinician_type = 'Indian'
  WHERE clinician_type IS NULL;

  UPDATE clinicians
  SET nationality = 'IN'
  WHERE nationality IS NULL AND clinician_type = 'Indian';

  UPDATE clinicians
  SET mobile_country_code = '+91'
  WHERE mobile_country_code IS NULL AND mobile_number IS NOT NULL;

  UPDATE clinicians
  SET mobile_country = nationality
  WHERE mobile_country IS NULL AND nationality IS NOT NULL;

  UPDATE clinicians
  SET id_type = 'Aadhaar'
  WHERE id_type IS NULL AND aadhar_number IS NOT NULL
    AND TRIM(aadhar_number) <> '';

  UPDATE clinicians
  SET id_number = aadhar_number
  WHERE id_number IS NULL AND aadhar_number IS NOT NULL;

  UPDATE clinicians
  SET issuing_country = 'IN'
  WHERE issuing_country IS NULL AND id_type = 'Aadhaar';

  UPDATE patients
  SET patient_type = 'Indian'
  WHERE patient_type IS NULL;

  UPDATE patients
  SET nationality = 'IN'
  WHERE nationality IS NULL AND patient_type = 'Indian';

  UPDATE patients
  SET mobile_country_code = '+91'
  WHERE mobile_country_code IS NULL AND mobile_number IS NOT NULL;

  UPDATE patients
  SET mobile_country = nationality
  WHERE mobile_country IS NULL AND nationality IS NOT NULL;

  UPDATE patients
  SET id_type = 'Aadhaar'
  WHERE id_type IS NULL AND aadhar_number IS NOT NULL
    AND TRIM(aadhar_number) <> '';

  UPDATE patients
  SET id_number = aadhar_number
  WHERE id_number IS NULL AND aadhar_number IS NOT NULL;

  UPDATE patients
  SET issuing_country = 'IN'
  WHERE issuing_country IS NULL AND id_type = 'Aadhaar';
`);

function addUniqueIndexIfNoDuplicates(tableName, indexName, expression, predicate) {
  const duplicate = db.prepare(`
    SELECT 1
    FROM ${tableName}
    WHERE ${predicate}
    GROUP BY ${expression}
    HAVING COUNT(*) > 1
    LIMIT 1
  `).get();

  if (duplicate) {
    console.warn(
      `Skipped ${indexName}: existing duplicate values must be resolved first.`
    );
    return;
  }

  db.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS ${indexName} ON ${tableName} (${expression}) WHERE ${predicate}`
  );
}

function normalizeExistingMobileNumbers(tableName) {
  const records = db
    .prepare(
      `SELECT id, mobile_number, mobile_country_code, mobile_country
       FROM ${tableName}
       WHERE mobile_number IS NOT NULL AND TRIM(mobile_number) <> ''`
    )
    .all();
  const update = db.prepare(
    `UPDATE ${tableName}
     SET mobile_number = ?, mobile_country_code = ?, mobile_country = ?
     WHERE id = ?`
  );
  let invalidRecords = 0;

  for (const record of records) {
    const callingCode = record.mobile_country_code || "+91";
    let country = record.mobile_country || undefined;
    let phone = parseInternationalMobile(
      record.mobile_number,
      callingCode,
      country
    );

    if (!phone) {
      phone = parseInternationalMobile(
        record.mobile_number,
        callingCode,
        undefined
      );
      if (phone) {
        country = phone.country || country;
      }
    }

    if (
      !phone &&
      country &&
      isSupportedCountry(country)
    ) {
      const countryCallingCode = `+${getCountryCallingCode(country)}`;
      phone = parseInternationalMobile(
        record.mobile_number,
        countryCallingCode,
        country
      );
    }

    if (!phone && String(record.mobile_number).trim().startsWith("+")) {
      const internationalPhone = parsePhoneNumberFromString(
        String(record.mobile_number).trim()
      );
      if (internationalPhone && internationalPhone.isValid()) {
        phone = internationalPhone;
        country = phone.country || country;
      }
    }

    if (!phone && callingCode === "+91") {
      phone = parseInternationalMobile(
        normalizeMobile(record.mobile_number),
        callingCode,
        country
      );
    }

    if (!phone) {
      invalidRecords += 1;
      continue;
    }

    update.run(
      phone.nationalNumber,
      `+${phone.countryCallingCode}`,
      phone.country || country || null,
      record.id
    );
  }

  if (invalidRecords > 0) {
    console.warn(
      `Could not normalize ${invalidRecords} existing mobile number(s); their values were preserved.`
    );
  }
}

for (const tableName of ["clinicians", "patients"]) {
  normalizeExistingMobileNumbers(tableName);
  addUniqueIndexIfNoDuplicates(
    tableName,
    `ux_${tableName}_email_normalized`,
    "LOWER(TRIM(email))",
    "email IS NOT NULL AND TRIM(email) <> ''"
  );
  addUniqueIndexIfNoDuplicates(
    tableName,
    `ux_${tableName}_mobile_normalized`,
    `mobile_country_code,
     REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(mobile_number), ' ', ''), '-', ''), '(', ''), ')', ''), '.', '')`,
    "mobile_country_code IS NOT NULL AND mobile_number IS NOT NULL AND TRIM(mobile_number) <> ''"
  );
  addUniqueIndexIfNoDuplicates(
    tableName,
    `ux_${tableName}_identity_normalized`,
    "id_type, UPPER(COALESCE(issuing_country, 'IN')), UPPER(REPLACE(TRIM(id_number), ' ', ''))",
    "id_type IS NOT NULL AND id_number IS NOT NULL AND TRIM(id_number) <> ''"
  );
}

module.exports = db;
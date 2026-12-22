const {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
} = require("libphonenumber-js");

const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUPPORTED_CALLING_CODES = new Set(
  getCountries().map((country) => `+${getCountryCallingCode(country)}`)
);

function validateName(value, fieldName = "Name") {
  if (typeof value !== "string" || !value.trim()) {
    return `${fieldName} is required.`;
  }

  const name = value.trim();

  if (!NAME_PATTERN.test(name)) {
    return `${fieldName} must contain letters only.`;
  }

  return null;
}

function validateAadhar(value) {
  if (typeof value !== "string" && typeof value !== "number") {
    return "Aadhar number is required.";
  }

  const digits = String(value).replace(/\s/g, "");

  if (!/^\d{12}$/.test(digits)) {
    return "Aadhar number must contain exactly 12 digits.";
  }

  return null;
}

function normalizeMobile(value) {
  if (typeof value !== "string" && typeof value !== "number") {
    return "";
  }

  let digits = String(value).replace(/[\s()-]/g, "");

  if (digits.startsWith("+91")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  }

  return digits;
}

function validateMobile(value) {
  const digits = normalizeMobile(value);

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return "Mobile number must be a valid 10-digit Indian mobile number.";
  }

  return null;
}

function isSupportedMobileCountryCode(value) {
  return typeof value === "string" && SUPPORTED_CALLING_CODES.has(value);
}

function parseInternationalMobile(value, countryCode, country) {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    !isSupportedMobileCountryCode(countryCode) ||
    (country && !isSupportedCountry(country))
  ) {
    return null;
  }

  if (
    country &&
    `+${getCountryCallingCode(country)}` !== countryCode
  ) {
    return null;
  }

  const input = String(value).trim();

  if (!input || !/^\+?[\d\s().-]+$/.test(input)) {
    return null;
  }

  if (input.startsWith("+")) {
    const phone = parsePhoneNumberFromString(input);
    if (
      phone &&
      phone.isValid() &&
      `+${phone.countryCallingCode}` === countryCode &&
      (!country || !phone.country || phone.country === country)
    ) {
      return phone;
    }
    return null;
  }

  const digits = input.replace(/\D/g, "");
  if (!digits) return null;

  const candidates = [digits];
  if (digits.startsWith("0")) {
    candidates.push(digits.replace(/^0+/, ""));
  }

  for (const nationalNumber of candidates) {
    if (!nationalNumber) continue;

    const phone = country
      ? parsePhoneNumberFromString(nationalNumber, country)
      : parsePhoneNumberFromString(`${countryCode}${nationalNumber}`);

    if (
      phone &&
      phone.isValid() &&
      `+${phone.countryCallingCode}` === countryCode &&
      (!country || !phone.country || phone.country === country)
    ) {
      return phone;
    }
  }

  return null;
}

function validateMobileForCountry(value, countryCode, country) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return "Mobile number is required.";
  }

  if (!isSupportedMobileCountryCode(countryCode)) {
    return "Please select a valid mobile country code.";
  }

  if (country && !isSupportedCountry(country)) {
    return "Please select a valid mobile country.";
  }

  if (!parseInternationalMobile(value, countryCode, country)) {
    const countryName = country
      ? new Intl.DisplayNames(["en"], { type: "region" }).of(country) || country
      : "";
    return country
      ? `Please enter a valid mobile number for ${countryName}.`
      : "Please enter a valid mobile number for the selected country code.";
  }

  return null;
}

function normalizeInternationalMobile(value, countryCode, country) {
  const phone = parseInternationalMobile(value, countryCode, country);

  if (!phone) {
    throw new Error("Cannot normalize an invalid mobile number.");
  }

  return phone.nationalNumber;
}

function validateEmail(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "Email is required.";
  }

  if (!EMAIL_PATTERN.test(value.trim())) {
    return "Please enter a valid email address.";
  }

  return null;
}

function validateDateOfBirth(value, minimumAge = 0) {
  if (typeof value !== "string" || !value.trim()) {
    return "Date of birth is required.";
  }

  const date = value.trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return "Date of birth must be in YYYY-MM-DD format.";
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return "Please enter a valid date of birth.";
  }

  const today = new Date();

  const todayUTC = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  );

  if (parsed > todayUTC) {
    return "Date of birth cannot be in the future.";
  }

  if (minimumAge > 0) {
    let age = today.getFullYear() - parsed.getUTCFullYear();

    const monthDifference =
      today.getMonth() - parsed.getUTCMonth();

    if (
      monthDifference < 0 ||
      (monthDifference === 0 &&
        today.getDate() < parsed.getUTCDate())
    ) {
      age--;
    }

    if (age < minimumAge) {
      return `Clinician must be at least ${minimumAge} years old.`;
    }
  }

  return null;
}

function validateRequiredFields(data, { minimumAge = 0 } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return "Request body must be an object.";
  }

  const checks = [
    validateName(data.name, "Name"),
    validateDateOfBirth(data.date_of_birth, minimumAge),
    validateAadhar(data.aadhar_number),
    validateMobile(data.mobile_number),
    validateEmail(data.email),
  ];

  return checks.find(Boolean) || null;
}

function validateExperience(value) {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  ) {
    return "Experience is required.";
  }

  const experience = Number(value);

  if (!Number.isFinite(experience) || experience < 0) {
    return "Experience must be a valid non-negative number.";
  }

  return null;
}

function normalizeIdentityFields(data, typeKey) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return data;
  }

  const entityType = data[typeKey] === undefined || data[typeKey] === null
    ? "Indian"
    : data[typeKey];
  const idType = data.id_type === undefined || data.id_type === null
    ? data.aadhar_number
      ? "Aadhaar"
      : ""
    : data.id_type;
  const idNumber = data.id_number === undefined || data.id_number === null
    ? data.aadhar_number || ""
    : data.id_number;
  const countryCode = data.mobile_country_code === undefined ||
    data.mobile_country_code === null
    ? "+91"
    : data.mobile_country_code;
  const nationality = data.nationality === undefined || data.nationality === null
    ? entityType === "Indian"
      ? "IN"
      : ""
    : data.nationality;
  const issuingCountry = idType === "Aadhaar"
    ? "IN"
    : data.issuing_country === undefined || data.issuing_country === null
      ? entityType === "Indian"
        ? "IN"
        : ""
      : data.issuing_country;
  const mobileNumber = data.mobile_country_code === undefined ||
    data.mobile_country_code === null
    ? normalizeMobile(data.mobile_number)
    : data.mobile_number;
  const mobileCountry = data.mobile_country === undefined ||
    data.mobile_country === null
    ? ""
    : data.mobile_country;

  return {
    ...data,
    [typeKey]: entityType,
    nationality,
    id_type: idType,
    id_number: idNumber,
    issuing_country: issuingCountry,
    mobile_country_code: countryCode,
    mobile_country: mobileCountry,
    mobile_number: mobileNumber,
    aadhar_number: idType === "Aadhaar" ? idNumber : null,
  };
}

function normalizeClinicianFields(data) {
  const normalizedData = normalizeIdentityFields(data, "clinician_type");
  if (!normalizedData) return normalizedData;

  return {
    ...normalizedData,
    gender: typeof normalizedData.gender === "string"
      ? normalizedData.gender.trim() || null
      : normalizedData.gender ?? null,
  };
}

function normalizePatientFields(data) {
  return normalizeIdentityFields(data, "patient_type");
}

function validateCountry(value, fieldName) {
  if (typeof value !== "string" || !isSupportedCountry(value)) {
    return `${fieldName} is required.`;
  }

  return null;
}

function validateTypeAndNationality(data, typeKey, entityName) {
  const entityType = data[typeKey];

  if (entityType !== "Indian" && entityType !== "Foreign") {
    return `${entityName} type must be Indian or Foreign.`;
  }

  const nationalityError = validateCountry(data.nationality, "Nationality");
  if (nationalityError) return nationalityError;

  if (entityType === "Indian" && data.nationality !== "IN") {
    return "Indian records must use India as the nationality.";
  }
  if (entityType === "Foreign" && data.nationality === "IN") {
    return "Select a non-Indian nationality for a foreign record.";
  }

  return null;
}

function validateIdentity(data, typeKey, entityName) {
  const allowedIdTypes = typeKey === "clinician_type"
    ? data.clinician_type === "Indian"
      ? ["Aadhaar", "Passport", "OCI Card"]
      : ["Passport", "OCI Card"]
    : data.patient_type === "Indian"
      ? ["Aadhaar", "Passport"]
      : ["Passport", "OCI Card", "Other ID"];

  if (!allowedIdTypes.includes(data.id_type)) {
    return `Select a valid ID type for this ${entityName.toLowerCase()}.`;
  }

  if (typeof data.id_number !== "string" || !data.id_number.trim()) {
    return "ID number is required.";
  }

  if (data.id_type === "Aadhaar") {
    return validateAadhar(data.id_number);
  }

  if (!/^[a-z0-9]+$/i.test(data.id_number.trim())) {
    return "ID number must contain letters and numbers only.";
  }

  return validateCountry(data.issuing_country, "Issuing country");
}

function validateCommonPersonFields(data, { entityName, minimumAge = 0 } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return "Request body must be an object.";
  }

  const checks = [
    validateName(data.name, `${entityName} name`),
    validateDateOfBirth(data.date_of_birth, minimumAge),
    validateEmail(data.email),
    validateMobileForCountry(
      data.mobile_number,
      data.mobile_country_code,
      data.mobile_country
    ),
  ];

  return checks.find(Boolean) || null;
}

function validateClinicianFields(data) {
  const normalizedData = normalizeClinicianFields(data);
  const requiredFieldsError = validateCommonPersonFields(normalizedData, {
    entityName: "Clinician",
    minimumAge: 21,
  });

  if (requiredFieldsError) {
    return requiredFieldsError;
  }

  if (
    typeof normalizedData.specialty !== "string" ||
    !normalizedData.specialty.trim()
  ) {
    return "Specialty is required.";
  }

  if (
    normalizedData.gender !== null &&
    normalizedData.gender !== undefined &&
    !["Male", "Female", "Other"].includes(normalizedData.gender)
  ) {
    return "Gender must be Male, Female, or Other.";
  }

  const typeError = validateTypeAndNationality(
    normalizedData,
    "clinician_type",
    "Clinician"
  );
  if (typeError) return typeError;

  const identityError = validateIdentity(
    normalizedData,
    "clinician_type",
    "clinician"
  );
  if (identityError) return identityError;

  const experienceError = validateExperience(normalizedData.experience);
  if (experienceError) return experienceError;

  if (
    normalizedData.registration_issuing_country &&
    !isSupportedCountry(normalizedData.registration_issuing_country)
  ) {
    return "Registration issuing country is invalid.";
  }

  return null;
}

function validatePatientFields(data) {
  const normalizedData = normalizePatientFields(data);
  const requiredFieldsError = validateCommonPersonFields(normalizedData, {
    entityName: "Patient",
  });

  if (requiredFieldsError) {
    return requiredFieldsError;
  }

  if (!["Male", "Female", "Other"].includes(normalizedData.gender)) {
    return "Gender is required.";
  }

  const typeError = validateTypeAndNationality(
    normalizedData,
    "patient_type",
    "Patient"
  );
  if (typeError) return typeError;

  return validateIdentity(normalizedData, "patient_type", "patient");
}

function normalizeIdNumber(value) {
  return String(value || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function findDuplicatePerson(db, table, data, excludeId = null) {
  const tables = {
    clinicians: "clinicians",
    patients: "patients",
  };
  const tableName = tables[table];
  if (!tableName) {
    throw new Error("Unsupported person table for duplicate validation.");
  }

  const email = String(data.email || "").trim().toLowerCase();
  const phone = parseInternationalMobile(
    data.mobile_number,
    data.mobile_country_code,
    data.mobile_country
  );
  const phoneNumber = phone && phone.number;
  const idNumber = normalizeIdNumber(data.id_number);
  const records = db.prepare(`
    SELECT id, email, mobile_number, mobile_country_code, mobile_country,
           id_type, id_number, issuing_country, aadhar_number
    FROM ${tableName}
  `).all();

  for (const record of records) {
    if (excludeId !== null && Number(record.id) === Number(excludeId)) {
      continue;
    }

    if (
      email &&
      String(record.email || "").trim().toLowerCase() === email
    ) {
      return {
        field: "email",
        message: "This email address is already registered.",
      };
    }

    if (phoneNumber) {
      const existingPhone = parseInternationalMobile(
        record.mobile_number,
        record.mobile_country_code,
        record.mobile_country
      );
      if (existingPhone && existingPhone.number === phoneNumber) {
        return {
          field: "mobile_number",
          message: "This mobile number is already registered.",
        };
      }
    }

    if (
      idNumber &&
      record.id_type === data.id_type &&
      String(record.issuing_country || "IN").toUpperCase() ===
        String(data.issuing_country || "IN").toUpperCase() &&
      normalizeIdNumber(record.id_number || record.aadhar_number) === idNumber
    ) {
      return {
        field: "id_number",
        message: "This ID number is already registered.",
      };
    }
  }

  return null;
}

function getValidationField(message) {
  if (/date of birth/i.test(message)) return "date_of_birth";
  if (/clinician must be at least/i.test(message)) return "date_of_birth";
  if (/mobile country/i.test(message)) return "mobile_country";
  if (/mobile/i.test(message)) return "mobile_number";
  if (/email/i.test(message)) return "email";
  if (/experience/i.test(message)) return "experience";
  if (/gender/i.test(message)) return "gender";
  if (/specialty/i.test(message)) return "specialty";
  if (/nationality/i.test(message)) return "nationality";
  if (/issuing country/i.test(message)) return "issuing_country";
  if (/id number|aadhar/i.test(message)) return "id_number";
  if (/id type/i.test(message)) return "id_type";
  if (/name/i.test(message)) return "name";
  return null;
}

module.exports = {
  validateName,
  validateAadhar,
  normalizeMobile,
  validateMobile,
  validateEmail,
  validateDateOfBirth,
  validateRequiredFields,
  validateExperience,
  validateClinicianFields,
  validatePatientFields,
  normalizeInternationalMobile,
  parseInternationalMobile,
  normalizeClinicianFields,
  normalizePatientFields,
  findDuplicatePerson,
  getValidationField,
  normalizeOptionalText(value) {
    return typeof value === "string" && value.trim()
      ? value.trim()
      : null;
  },
};
import { useCallback, useEffect, useState } from 'react';
import {
    getCountries,
    getCountryCallingCode,
    parsePhoneNumberFromString
} from 'libphonenumber-js';
import api from './api';
import './App.css';

const countryDisplayNames = new Intl.DisplayNames(['en'], { type: 'region' });
const countryOptions = getCountries()
    .map((code) => ({
        value: code,
        label: countryDisplayNames.of(code) || code
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
const mobileCountryOptions = countryOptions.map((country) => ({
    ...country,
    callingCode: `+${getCountryCallingCode(country.value)}`,
    label: `${country.label} (+${getCountryCallingCode(country.value)})`
}));

const emptyClinicianForm = {
    name: '',
    specialty: '',
    gender: '',
    date_of_birth: '',
    clinician_type: 'Indian',
    nationality: 'IN',
    id_type: 'Aadhaar',
    id_number: '',
    issuing_country: 'IN',
    mobile_country: 'IN',
    mobile_country_code: '+91',
    mobile_number: '',
    email: '',
    experience: '',
    medical_registration_number: '',
    indian_registration_number: '',
    nmc_temporary_permission_number: '',
    foreign_medical_license_number: '',
    registration_issuing_country: 'IN'
};

const emptyPatientForm = {
    name: '',
    date_of_birth: '',
    gender: '',
    patient_type: 'Indian',
    nationality: 'IN',
    id_type: 'Aadhaar',
    id_number: '',
    issuing_country: 'IN',
    mobile_country: 'IN',
    mobile_country_code: '+91',
    mobile_number: '',
    email: ''
};

const emptyDeleteModal = {
    open: false,
    isClosing: false,
    type: '',
    id: null,
    name: ''
};

const emptyFormModal = {
    open: false,
    isClosing: false,
    type: ''
};

const emptyRecordDetailModal = {
    open: false,
    isClosing: false,
    type: '',
    record: null,
    loading: false,
    id: null
};

const iconArtwork = {
    hospital: (
        <>
            <path d="M3 21h18" />
            <path d="M5 21V7l7-4 7 4v14" />
            <path d="M9 21v-6h6v6" />
            <path d="M12 7v4M10 9h4" />
        </>
    ),
    clinicians: (
        <>
            <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
            <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </>
    ),
    patients: (
        <>
            <circle cx="12" cy="8" r="4" />
            <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
        </>
    ),
    visits: (
        <>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 11h18M9 16l2 2 4-4" />
        </>
    ),
    success: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="m8 12 2.5 2.5L16 9" />
        </>
    ),
    error: (
        <>
            <path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4M12 17h.01" />
        </>
    ),
    delete: (
        <>
            <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" />
            <path d="M10 11v5M14 11v5" />
        </>
    ),
    edit: (
        <>
            <path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
        </>
    ),
    search: (
        <>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
        </>
    ),
    empty: (
        <>
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M8 2v4M16 2v4M3 10h18M8 15h.01M12 15h.01M16 15h.01" />
        </>
    )
};

function Icon({ name, size = 20 }) {
    return (
        <svg
            aria-hidden="true"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {iconArtwork[name] || iconArtwork.empty}
        </svg>
    );
}

function formatRecordId(prefix, offset, databaseId) {
    return `${prefix}-${offset + Number(databaseId)}`;
}

function formatExperience(experience) {
    if (
        experience === null ||
        experience === undefined ||
        experience === ''
    ) {
        return 'Not provided';
    }

    const numericExperience = Number(experience);
    return `${experience} ${numericExperience === 1 ? 'year' : 'years'}`;
}

function formatMobileNumber(number, countryCode) {
    const phoneNumber = String(number ?? '').trim();
    if (!phoneNumber) return 'Not provided';
    if (phoneNumber.startsWith('+')) return phoneNumber;
    return `${countryCode || '+91'} ${phoneNumber}`;
}

function getCountryName(code) {
    return countryOptions.find((country) => country.value === code)?.label ||
        code ||
        'Not provided';
}

function getCallingCode(countryCode) {
    return countryOptions.some((country) => country.value === countryCode)
        ? `+${getCountryCallingCode(countryCode)}`
        : '';
}

function getMobileCountryForRecord(record) {
    const code = record.mobile_country_code || '+91';
    if (getCallingCode(record.mobile_country) === code) {
        return record.mobile_country;
    }
    if (getCallingCode(record.nationality) === code) {
        return record.nationality;
    }
    return mobileCountryOptions.find((country) => country.callingCode === code)?.value ||
        'IN';
}

function FieldError({ id, message }) {
    if (!message) return null;
    return (
        <span className="field-error" id={id} role="alert">
            {message}
        </span>
    );
}

function parsePersonPhone(number, country, callingCode) {
    const value = String(number ?? '').trim();
    if (!value) return null;

    let phone;
    if (value.startsWith('+')) {
        phone = parsePhoneNumberFromString(value);
    } else if (country) {
        phone = parsePhoneNumberFromString(value, country);
    } else if (callingCode) {
        const nationalDigits = value.replace(/\D/g, '');
        phone = parsePhoneNumberFromString(`${callingCode}${nationalDigits}`);
    }

    if (
        !phone ||
        !phone.isValid() ||
        (callingCode && `+${phone.countryCallingCode}` !== callingCode) ||
        (country && phone.country && phone.country !== country)
    ) {
        return null;
    }
    return phone;
}

function getDateOfBirthError(value, minimumAge = 0) {
    if (!value) return 'Date of birth is required.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return 'Please enter a valid date of birth.';
    }

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return 'Please enter a valid date of birth.';
    }

    const now = new Date();
    const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0')
    ].join('-');
    if (value > today) return 'Date of birth cannot be in the future.';

    if (minimumAge > 0) {
        let age = now.getFullYear() - year;
        if (
            now.getMonth() + 1 < month ||
            (now.getMonth() + 1 === month && now.getDate() < day)
        ) {
            age--;
        }
        if (age < minimumAge) {
            return `Clinicians must be at least ${minimumAge} years old.`;
        }
    }

    return '';
}

function normalizeIdNumber(value) {
    return String(value ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
}

function getPersonFormErrors(form, kind, records, editingId) {
    const errors = {};
    const isClinician = kind === 'clinician';
    const typeKey = isClinician ? 'clinician_type' : 'patient_type';
    const displayType = form[typeKey];
    const allowedIds = isClinician
        ? displayType === 'Indian'
            ? ['Aadhaar', 'Passport', 'OCI Card']
            : ['Passport', 'OCI Card']
        : displayType === 'Indian'
            ? ['Aadhaar', 'Passport']
            : ['Passport', 'OCI Card', 'Other ID'];

    if (form.name.trim() && !/^[\p{L}][\p{L}\s.'-]*$/u.test(form.name.trim())) {
        errors.name = 'Name must contain letters only.';
    }
    if (form.date_of_birth) {
        const dobError = getDateOfBirthError(
            form.date_of_birth,
            isClinician ? 21 : 0
        );
        if (dobError) errors.date_of_birth = dobError;
    }

    if (
        !isClinician &&
        form.gender &&
        !['Male', 'Female', 'Other'].includes(form.gender)
    ) {
        errors.gender = 'Gender is required.';
    }

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errors.email = 'Please enter a valid email address.';
    } else if (form.email.trim()) {
        const email = form.email.trim().toLowerCase();
        if (records.some((record) => (
            Number(record.id) !== Number(editingId) &&
            String(record.email || '').trim().toLowerCase() === email
        ))) {
            errors.email = 'This email address is already registered.';
        }
    }

    const expectedCallingCode = getCallingCode(form.mobile_country);
    if (form.mobile_country && !expectedCallingCode) {
        errors.mobile_country = 'Select the country where this phone number is registered.';
    } else if (form.mobile_country && form.mobile_country_code !== expectedCallingCode) {
        errors.mobile_country = 'The mobile country code does not match the selected country.';
    }

    if (form.mobile_number.trim() && expectedCallingCode) {
        const phone = parsePersonPhone(
            form.mobile_number,
            form.mobile_country,
            form.mobile_country_code
        );
        if (!phone) {
            errors.mobile_number = `Enter a valid mobile number for ${getCountryName(form.mobile_country)}.`;
        } else if (records.some((record) => {
            if (Number(record.id) === Number(editingId)) return false;
            const existingPhone = parsePersonPhone(
                record.mobile_number,
                record.mobile_country,
                record.mobile_country_code
            );
            return existingPhone?.number === phone.number;
        })) {
            errors.mobile_number = 'This mobile number is already registered.';
        }
    }

    if (form.id_type && !allowedIds.includes(form.id_type)) {
        errors.id_type = 'Select a valid ID type for this record.';
    }

    const identityNumber = form.id_number.trim();
    if (identityNumber && (
        form.id_type === 'Aadhaar'
            ? !/^\d{12}$/.test(identityNumber.replace(/\s/g, ''))
            : !/^[a-z0-9]+$/i.test(identityNumber)
    )) {
        errors.id_number = form.id_type === 'Aadhaar'
            ? 'Aadhaar number must contain exactly 12 digits.'
            : 'ID number must contain letters and numbers only.';
    }

    const issuingCountry = form.id_type === 'Aadhaar'
        ? 'IN'
        : form.issuing_country;
    if (
        form.id_type !== 'Aadhaar' &&
        form.issuing_country &&
        !countryOptions.some((country) => country.value === issuingCountry)
    ) {
        errors.issuing_country = 'Issuing country is required.';
    }

    if (identityNumber && !errors.id_number && form.id_type) {
        const identityKey = normalizeIdNumber(identityNumber);
        if (records.some((record) => {
            if (Number(record.id) === Number(editingId)) return false;
            const existingIdType = record.id_type ||
                (record.aadhar_number ? 'Aadhaar' : '');
            const existingIssuer = existingIdType === 'Aadhaar'
                ? 'IN'
                : record.issuing_country || 'IN';
            return existingIdType === form.id_type &&
                String(existingIssuer).toUpperCase() ===
                    String(issuingCountry).toUpperCase() &&
                normalizeIdNumber(record.id_number || record.aadhar_number) === identityKey;
        })) {
            errors.id_number = 'This ID number is already registered.';
        }
    }

    if (isClinician) {
        const experience = Number(form.experience);
        if (
            form.experience !== '' &&
            (!Number.isFinite(experience) || experience < 0)
        ) {
            errors.experience = 'Experience must be a valid non-negative number.';
        }
    }

    return errors;
}

function hasRequiredPersonFields(form, kind) {
    const isClinician = kind === 'clinician';
    const requiredFields = [
        form.name.trim(),
        form.date_of_birth,
        form.email.trim(),
        form.mobile_country,
        form.mobile_number.trim(),
        form[kind === 'clinician' ? 'clinician_type' : 'patient_type'],
        form.nationality,
        form.id_type,
        form.id_number.trim()
    ];

    if (isClinician) {
        requiredFields.push(form.specialty.trim(), form.experience);
    } else {
        requiredFields.push(form.gender);
    }

    if (form.id_type !== 'Aadhaar') {
        requiredFields.push(form.issuing_country);
    }

    return requiredFields.every((value) => String(value ?? '').trim()) &&
        form.mobile_country_code === getCallingCode(form.mobile_country);
}

function getServerFieldErrors(errors, serverErrors, kind, form) {
    const prefix = `${kind}.`;
    const matchingServerErrors = Object.entries(serverErrors)
        .filter(([key]) => key.startsWith(prefix))
        .filter(([key, error]) => (
            error.value === form[key.slice(prefix.length)]
        ))
        .map(([key, error]) => [key.slice(prefix.length), error.message]);
    return { ...errors, ...Object.fromEntries(matchingServerErrors) };
}

function dateYearsAgo(years) {
    const date = new Date();
    date.setFullYear(date.getFullYear() - years);

    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

function formatVisitDate(value) {
    if (!value) return 'Not specified';

    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleString();
}

function compareSortValues(left, right, type) {
    if (type === 'number') {
        const leftNumber = Number(left);
        const rightNumber = Number(right);
        const leftIsMissing =
            left === null || left === undefined || !Number.isFinite(leftNumber);
        const rightIsMissing =
            right === null || right === undefined || !Number.isFinite(rightNumber);

        if (leftIsMissing || rightIsMissing) {
            if (leftIsMissing === rightIsMissing) return 0;
            return leftIsMissing ? 1 : -1;
        }

        return leftNumber - rightNumber;
    }

    if (type === 'date') {
        const leftTime = left ? new Date(left).getTime() : Number.NaN;
        const rightTime = right ? new Date(right).getTime() : Number.NaN;

        if (Number.isNaN(leftTime)) {
            return Number.isNaN(rightTime) ? 0 : 1;
        }
        if (Number.isNaN(rightTime)) return -1;
        return leftTime - rightTime;
    }

    return String(left ?? '').localeCompare(
        String(right ?? ''),
        undefined,
        { numeric: true, sensitivity: 'base' }
    );
}

function sortRecords(records, sort, fields) {
    const field = fields[sort.key];
    if (!field) return records;

    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...records].sort((left, right) => (
        compareSortValues(field.value(left), field.value(right), field.type) * direction
    ));
}

function SortableHeader({ table, sort, sortKey, label, onSort }) {
    const isActive = sort.key === sortKey;
    const direction = isActive ? sort.direction : null;

    return (
        <th
            scope="col"
            aria-sort={
                direction === null
                    ? 'none'
                    : direction === 'asc'
                        ? 'ascending'
                        : 'descending'
            }
        >
            <button
                type="button"
                className={`sort-button ${isActive ? 'is-active' : ''}`}
                onClick={() => onSort(table, sortKey)}
            >
                {label}
                <span className="sort-indicator" aria-hidden="true">
                    {direction === null ? '↕' : direction === 'asc' ? '↑' : '↓'}
                </span>
            </button>
        </th>
    );
}

function App() {
    const [clinicians, setClinicians] = useState([]);
    const [patients, setPatients] = useState([]);
    const [visits, setVisits] = useState([]);

    const [clinicianForm, setClinicianForm] = useState(emptyClinicianForm);
    const [patientForm, setPatientForm] = useState(emptyPatientForm);
    const [visitForm, setVisitForm] = useState({
        clinician_id: '',
        patient_id: '',
        notes: ''
    });

    const [editingClinician, setEditingClinician] = useState(null);
    const [editingPatient, setEditingPatient] = useState(null);
    const [editingVisit, setEditingVisit] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [serverFieldErrors, setServerFieldErrors] = useState({});
    const [notification, setNotification] = useState(null);
    const [deleteModal, setDeleteModal] = useState(emptyDeleteModal);
    const [formModal, setFormModal] = useState(emptyFormModal);
    const [recordDetailModal, setRecordDetailModal] = useState(
        emptyRecordDetailModal
    );
    const [clinicianSearch, setClinicianSearch] = useState('');
    const [patientSearch, setPatientSearch] = useState('');
    const [visitSearch, setVisitSearch] = useState('');
    const [tableSort, setTableSort] = useState({
        clinicians: { key: null, direction: 'asc' },
        patients: { key: null, direction: 'asc' },
        visits: { key: null, direction: 'asc' }
    });

    const closeDeleteModal = useCallback(() => {
        setDeleteModal((current) => (
            current.open ? { ...current, isClosing: true } : current
        ));
    }, []);

    const showFormError = (kind, err) => {
        const responseData = err?.response?.data;
        if (responseData?.field && (responseData.error || responseData.message)) {
            const form = kind === 'clinician' ? clinicianForm : patientForm;
            setServerFieldErrors((current) => ({
                ...current,
                [`${kind}.${responseData.field}`]: {
                    value: form[responseData.field],
                    message: responseData.error || responseData.message
                }
            }));
        }
        showError(err);
    };

    const closeRecordDetailModal = useCallback(() => {
        setRecordDetailModal((current) => (
            current.open ? { ...current, isClosing: true } : current
        ));
    }, []);

    const resetForms = useCallback(() => {
        setEditingClinician(null);
        setEditingPatient(null);
        setEditingVisit(null);
        setServerFieldErrors({});
        setClinicianForm({ ...emptyClinicianForm });
        setPatientForm({ ...emptyPatientForm });
        setVisitForm({ clinician_id: '', patient_id: '', notes: '' });
    }, []);

    const closeFormModal = useCallback(() => {
        resetForms();
        setFormModal((current) => (
            current.open ? { ...current, isClosing: true } : current
        ));
    }, [resetForms]);

    const openFormModal = useCallback((type) => {
        resetForms();
        setIsSubmitting(false);
        setFormModal({ open: true, isClosing: false, type });
    }, [resetForms]);

    useEffect(() => {
        if (!notification) return undefined;

        const timeout = window.setTimeout(() => {
            if (notification.isClosing) {
                setNotification(null);
            } else {
                setNotification((current) => (
                    current ? { ...current, isClosing: true } : current
                ));
            }
        }, notification.isClosing ? 220 : notification.type === 'success' ? 3000 : 5000);

        return () => window.clearTimeout(timeout);
    }, [notification]);

    useEffect(() => {
        if (!deleteModal.isClosing) return undefined;

        const timeout = window.setTimeout(() => {
            setDeleteModal(emptyDeleteModal);
            setIsDeleting(false);
        }, 190);

        return () => window.clearTimeout(timeout);
    }, [deleteModal.isClosing]);

    useEffect(() => {
        if (!formModal.isClosing) return undefined;

        const timeout = window.setTimeout(() => {
            setFormModal(emptyFormModal);
        }, 190);

        return () => window.clearTimeout(timeout);
    }, [formModal.isClosing]);

    useEffect(() => {
        if (!recordDetailModal.isClosing) return undefined;

        const timeout = window.setTimeout(() => {
            setRecordDetailModal(emptyRecordDetailModal);
        }, 190);

        return () => window.clearTimeout(timeout);
    }, [recordDetailModal.isClosing]);

    useEffect(() => {
        if (!deleteModal.open && !formModal.open && !recordDetailModal.open) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [deleteModal.open, formModal.open, recordDetailModal.open]);

    useEffect(() => {
        if (!deleteModal.open && !formModal.open && !recordDetailModal.open) {
            return undefined;
        }

        const handleKeyDown = (event) => {
            if (event.key !== 'Escape') return;

            if (formModal.open && !isSubmitting) {
                closeFormModal();
            } else if (deleteModal.open && !isDeleting) {
                closeDeleteModal();
            } else if (recordDetailModal.open) {
                closeRecordDetailModal();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [
        deleteModal.open,
        formModal.open,
        recordDetailModal.open,
        isDeleting,
        isSubmitting,
        closeDeleteModal,
        closeFormModal,
        closeRecordDetailModal
    ]);

    const showMessage = (text) => {
        setNotification({ type: 'success', text, isClosing: false });
    };

    const showError = useCallback((err) => {
        setNotification({
            type: 'error',
            text:
                err?.response?.data?.error ||
                err?.response?.data?.message ||
                'Something went wrong.',
            isClosing: false
        });
    }, []);

    const openRecordDetails = async (type, record) => {
        const collection = type === 'clinician' ? 'clinicians' : 'patients';
        setRecordDetailModal({
            open: true,
            isClosing: false,
            type,
            record: null,
            loading: true,
            id: record.id
        });

        try {
            const response = await api.get(`/${collection}/${record.id}`);
            setRecordDetailModal((current) => (
                current.open &&
                current.id === record.id &&
                current.type === type &&
                !current.isClosing
                    ? { ...current, record: response.data, loading: false }
                    : current
            ));
        } catch (err) {
            showError(err);
            setRecordDetailModal((current) => (
                current.id === record.id && current.type === type
                    ? { ...current, loading: false, isClosing: true }
                    : current
            ));
        }
    };

    const fetchData = useCallback(async () => {
        const [clinicianResponse, patientResponse, visitResponse] =
            await Promise.all([
                api.get('/clinicians'),
                api.get('/patients'),
                api.get('/visits')
            ]);

        return {
            clinicians: clinicianResponse.data,
            patients: patientResponse.data,
            visits: visitResponse.data
        };
    }, []);

    useEffect(() => {
        let isActive = true;

        fetchData()
            .then((data) => {
                if (!isActive) return;

                setClinicians(data.clinicians);
                setPatients(data.patients);
                setVisits(data.visits);
            })
            .catch((err) => {
                if (isActive) showError(err);
            })
            .finally(() => {
                if (isActive) setLoading(false);
            });

        return () => {
            isActive = false;
        };
    }, [fetchData, showError]);

    const refreshData = async () => {
        setLoading(true);

        try {
            const data = await fetchData();
            setClinicians(data.clinicians);
            setPatients(data.patients);
            setVisits(data.visits);
            return true;
        } catch (err) {
            showError(err);
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleClinicianSubmit = async (event) => {
        event.preventDefault();
        setIsSubmitting(true);
        const clinicianPayload = {
            ...clinicianForm,
            aadhar_number: clinicianForm.id_type === 'Aadhaar'
                ? clinicianForm.id_number
                : '',
            experience: Number(clinicianForm.experience)
        };
        const isEditing = editingClinician !== null;

        try {
            if (isEditing) {
                await api.put(
                    `/clinicians/${editingClinician}`,
                    clinicianPayload
                );
            } else {
                await api.post('/clinicians', clinicianPayload);
            }

            closeFormModal();
            if (await refreshData()) {
                showMessage(
                    isEditing
                        ? 'Clinician updated successfully.'
                        : 'Clinician added successfully.'
                );
            }
        } catch (err) {
            showFormError('clinician', err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const editClinician = (clinician) => {
        setServerFieldErrors({});
        setEditingClinician(clinician.id);
        setClinicianForm({
            ...emptyClinicianForm,
            name: clinician.name || '',
            specialty: clinician.specialty || '',
            gender: clinician.gender || '',
            date_of_birth: clinician.date_of_birth || '',
            clinician_type: clinician.clinician_type || 'Indian',
            nationality: clinician.nationality ||
                (clinician.clinician_type === 'Foreign' ? '' : 'IN'),
            id_type: clinician.id_type ||
                (clinician.aadhar_number ? 'Aadhaar' : 'Passport'),
            id_number: clinician.id_number || clinician.aadhar_number || '',
            issuing_country: clinician.issuing_country ||
                (clinician.id_type === 'Aadhaar' || clinician.aadhar_number
                    ? 'IN'
                    : ''),
            mobile_country_code: clinician.mobile_country_code || '+91',
            mobile_number: clinician.mobile_number || '',
            email: clinician.email || '',
            experience: clinician.experience === null ||
                clinician.experience === undefined
                ? ''
                : String(clinician.experience),
            medical_registration_number:
                clinician.medical_registration_number || '',
            indian_registration_number: clinician.indian_registration_number || '',
            nmc_temporary_permission_number:
                clinician.nmc_temporary_permission_number || '',
            foreign_medical_license_number:
                clinician.foreign_medical_license_number || '',
            registration_issuing_country:
                clinician.registration_issuing_country || '',
            mobile_country: getMobileCountryForRecord(clinician)
        });
        setFormModal({ open: true, isClosing: false, type: 'clinician' });
    };

    const deleteClinician = (clinician) => {
        setDeleteModal({
            open: true,
            isClosing: false,
            type: 'clinician',
            id: clinician.id,
            name: clinician.name
        });
    };

    const handlePatientSubmit = async (event) => {
        event.preventDefault();
        setIsSubmitting(true);
        const isEditing = editingPatient !== null;
        const patientPayload = {
            ...patientForm,
            aadhar_number: patientForm.id_type === 'Aadhaar'
                ? patientForm.id_number
                : ''
        };

        try {
            if (isEditing) {
                await api.put(`/patients/${editingPatient}`, patientPayload);
            } else {
                await api.post('/patients', patientPayload);
            }

            closeFormModal();
            if (await refreshData()) {
                showMessage(
                    isEditing
                        ? 'Patient updated successfully.'
                        : 'Patient added successfully.'
                );
            }
        } catch (err) {
            showFormError('patient', err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const editPatient = (patient) => {
        setServerFieldErrors({});
        setEditingPatient(patient.id);
        setPatientForm({
            ...emptyPatientForm,
            name: patient.name || '',
            date_of_birth: patient.date_of_birth || '',
            gender: patient.gender || '',
            patient_type: patient.patient_type || 'Indian',
            nationality: patient.nationality ||
                (patient.patient_type === 'Foreign' ? '' : 'IN'),
            id_type: patient.id_type ||
                (patient.aadhar_number ? 'Aadhaar' : 'Passport'),
            id_number: patient.id_number || patient.aadhar_number || '',
            issuing_country: patient.issuing_country ||
                (patient.id_type === 'Aadhaar' || patient.aadhar_number
                    ? 'IN'
                    : ''),
            mobile_country_code: patient.mobile_country_code || '+91',
            mobile_number: patient.mobile_number || '',
            email: patient.email || '',
            mobile_country: getMobileCountryForRecord(patient)
        });
        setFormModal({ open: true, isClosing: false, type: 'patient' });
    };

    const deletePatient = (patient) => {
        setDeleteModal({
            open: true,
            isClosing: false,
            type: 'patient',
            id: patient.id,
            name: patient.name
        });
    };

    const handleVisitSubmit = async (event) => {
        event.preventDefault();
        setIsSubmitting(true);
        const isEditing = editingVisit !== null;

        try {
            if (isEditing) {
                await api.put(`/visits/${editingVisit}`, visitForm);
            } else {
                await api.post('/visits', visitForm);
            }

            closeFormModal();
            if (await refreshData()) {
                showMessage(
                    isEditing
                        ? 'Visit updated successfully.'
                        : 'Visit recorded successfully.'
                );
            }
        } catch (err) {
            showError(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const editVisit = (visit) => {
        setEditingVisit(visit.id);
        setVisitForm({
            clinician_id: String(visit.clinician_id),
            patient_id: String(visit.patient_id),
            notes: visit.notes || ''
        });
        setFormModal({ open: true, isClosing: false, type: 'visit' });
    };

    const deleteVisit = (visit) => {
        setDeleteModal({
            open: true,
            isClosing: false,
            type: 'visit',
            id: visit.id,
            name: `Visit ${formatRecordId('VIS', 3000, visit.id)}`
        });
    };

    const confirmDelete = async () => {
        const { type, id } = deleteModal;
        if (id === null || isDeleting) return;

        setIsDeleting(true);

        try {
            let successMessage = '';
            if (type === 'clinician') {
                await api.delete(`/clinicians/${id}`);
                successMessage = 'Clinician deleted successfully.';
            } else if (type === 'patient') {
                await api.delete(`/patients/${id}`);
                successMessage = 'Patient deleted successfully.';
            } else if (type === 'visit') {
                await api.delete(`/visits/${id}`);
                successMessage = 'Visit deleted successfully.';
            }

            closeDeleteModal();
            if (await refreshData() && successMessage) {
                showMessage(successMessage);
            }
        } catch (err) {
            closeDeleteModal();
            showError(err);
        } finally {
            setIsDeleting(false);
        }
    };

    const handleModalOverlayClick = (event) => {
        if (event.target === event.currentTarget && !isDeleting) {
            closeDeleteModal();
        }
    };

    const handleFormOverlayClick = (event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
            closeFormModal();
        }
    };

    const handleRecordDetailOverlayClick = (event) => {
        if (event.target === event.currentTarget) {
            closeRecordDetailModal();
        }
    };

    const matchesSearch = (query, values) => {
        const normalizedQuery = query.trim().toLowerCase();
        return !normalizedQuery || values.some((value) => (
            String(value ?? '').toLowerCase().includes(normalizedQuery)
        ));
    };

    const filteredClinicians = clinicians.filter((clinician) => (
        matchesSearch(clinicianSearch, [
            formatRecordId('CLI', 1000, clinician.id),
            clinician.name,
            clinician.specialty,
            clinician.gender,
            formatMobileNumber(
                clinician.mobile_number,
                clinician.mobile_country_code
            ),
            clinician.nationality,
            clinician.experience
        ])
    ));

    const filteredPatients = patients.filter((patient) => (
        matchesSearch(patientSearch, [
            formatRecordId('PAT', 2000, patient.id),
            patient.name,
            patient.date_of_birth,
            patient.gender,
            formatMobileNumber(
                patient.mobile_number,
                patient.mobile_country_code
            ),
            patient.nationality
        ])
    ));

    const filteredVisits = visits.filter((visit) => (
        matchesSearch(visitSearch, [
            formatRecordId('VIS', 3000, visit.id),
            visit.clinician_name,
            visit.clinician_specialty,
            visit.patient_name,
            visit.visit_date,
            formatVisitDate(visit.visit_date),
            visit.notes
        ])
    ));

    const sortedClinicians = sortRecords(
        filteredClinicians,
        tableSort.clinicians,
        {
            id: { value: (clinician) => clinician.id, type: 'number' },
            name: { value: (clinician) => clinician.name, type: 'text' },
            specialty: { value: (clinician) => clinician.specialty, type: 'text' },
            gender: { value: (clinician) => clinician.gender, type: 'text' },
            mobile_number: {
                value: (clinician) => clinician.mobile_number,
                type: 'text'
            },
            experience: {
                value: (clinician) => clinician.experience,
                type: 'number'
            }
        }
    );

    const sortedPatients = sortRecords(
        filteredPatients,
        tableSort.patients,
        {
            id: { value: (patient) => patient.id, type: 'number' },
            name: { value: (patient) => patient.name, type: 'text' },
            date_of_birth: { value: (patient) => patient.date_of_birth, type: 'date' },
            gender: { value: (patient) => patient.gender, type: 'text' },
            mobile_number: { value: (patient) => patient.mobile_number, type: 'text' }
        }
    );

    const sortedVisits = sortRecords(
        filteredVisits,
        tableSort.visits,
        {
            id: { value: (visit) => visit.id, type: 'number' },
            clinician_name: { value: (visit) => visit.clinician_name, type: 'text' },
            patient_name: { value: (visit) => visit.patient_name, type: 'text' },
            visit_date: { value: (visit) => visit.visit_date, type: 'date' },
            notes: { value: (visit) => visit.notes, type: 'text' }
        }
    );

    const toggleSort = (table, key) => {
        setTableSort((current) => {
            const activeSort = current[table];
            return {
                ...current,
                [table]: {
                    key,
                    direction:
                        activeSort.key === key && activeSort.direction === 'asc'
                            ? 'desc'
                            : 'asc'
                }
            };
        });
    };

    const formEntity = formModal.type === 'clinician'
        ? 'Clinician'
        : formModal.type === 'patient'
            ? 'Patient'
            : 'Visit';
    const isEditingForm = formModal.type === 'clinician'
        ? editingClinician !== null
        : formModal.type === 'patient'
            ? editingPatient !== null
            : editingVisit !== null;
    const formTitle = isEditingForm
        ? `Edit ${formEntity}`
        : formModal.type === 'visit'
            ? 'Record Patient Visit'
            : `Add ${formEntity}`;
    const formSubmitLabel = isEditingForm
        ? `Update ${formEntity}`
        : formModal.type === 'visit'
            ? 'Record Visit'
            : `Add ${formEntity}`;
    const detailRecord = recordDetailModal.record;
    const detailFields = detailRecord
        ? recordDetailModal.type === 'clinician'
            ? [
                {
                    label: 'Clinician ID',
                    value: formatRecordId('CLI', 1000, detailRecord.id)
                },
                { label: 'Clinician name', value: detailRecord.name || 'Not provided' },
                { label: 'Specialty', value: detailRecord.specialty || 'Not provided' },
                { label: 'Gender', value: detailRecord.gender || 'Not specified' },
                {
                    label: 'Date of birth',
                    value: detailRecord.date_of_birth || 'Not provided'
                },
                {
                    label: 'Clinician type',
                    value: detailRecord.clinician_type || 'Indian'
                },
                {
                    label: 'Nationality',
                    value: getCountryName(
                        detailRecord.nationality ||
                        (detailRecord.clinician_type === 'Foreign' ? '' : 'IN')
                    )
                },
                {
                    label: 'ID type',
                    value: detailRecord.id_type ||
                        (detailRecord.aadhar_number ? 'Aadhaar' : 'Not specified')
                },
                {
                    label: 'ID number',
                    value: detailRecord.id_number ||
                        detailRecord.aadhar_number ||
                        'Not provided'
                },
                {
                    label: 'Issuing country',
                    value: getCountryName(
                        detailRecord.issuing_country ||
                        (detailRecord.aadhar_number ? 'IN' : '')
                    )
                },
                {
                    label: 'Mobile country',
                    value: getCountryName(getMobileCountryForRecord(detailRecord))
                },
                {
                    label: 'Mobile country code',
                    value: detailRecord.mobile_country_code || '+91'
                },
                {
                    label: 'Mobile number',
                    value: formatMobileNumber(
                        detailRecord.mobile_number,
                        detailRecord.mobile_country_code
                    )
                },
                { label: 'Email', value: detailRecord.email || 'Not provided' },
                {
                    label: 'Experience (years)',
                    value: formatExperience(detailRecord.experience)
                },
                {
                    label: 'Medical registration number',
                    value: detailRecord.medical_registration_number || 'Not provided'
                },
                {
                    label: 'Indian registration number',
                    value: detailRecord.indian_registration_number || 'Not provided'
                },
                {
                    label: 'NMC temporary permission number',
                    value: detailRecord.nmc_temporary_permission_number || 'Not provided'
                },
                {
                    label: 'Foreign medical license number',
                    value: detailRecord.foreign_medical_license_number || 'Not provided'
                },
                {
                    label: 'Registration issuing country',
                    value: getCountryName(detailRecord.registration_issuing_country)
                }
            ]
            : [
                {
                    label: 'Patient ID',
                    value: formatRecordId('PAT', 2000, detailRecord.id)
                },
                { label: 'Patient name', value: detailRecord.name || 'Not provided' },
                {
                    label: 'Patient type',
                    value: detailRecord.patient_type || 'Indian'
                },
                {
                    label: 'Nationality',
                    value: getCountryName(
                        detailRecord.nationality ||
                        (detailRecord.patient_type === 'Foreign' ? '' : 'IN')
                    )
                },
                {
                    label: 'Date of birth',
                    value: detailRecord.date_of_birth || 'Not provided'
                },
                { label: 'Gender', value: detailRecord.gender || 'Not provided' },
                {
                    label: 'ID type',
                    value: detailRecord.id_type ||
                        (detailRecord.aadhar_number ? 'Aadhaar' : 'Not specified')
                },
                {
                    label: 'ID number',
                    value: detailRecord.id_number ||
                        detailRecord.aadhar_number ||
                        'Not provided'
                },
                {
                    label: 'Issuing country',
                    value: getCountryName(
                        detailRecord.issuing_country ||
                        (detailRecord.aadhar_number ? 'IN' : '')
                    )
                },
                {
                    label: 'Mobile country',
                    value: getCountryName(getMobileCountryForRecord(detailRecord))
                },
                {
                    label: 'Mobile country code',
                    value: detailRecord.mobile_country_code || '+91'
                },
                {
                    label: 'Mobile number',
                    value: formatMobileNumber(
                        detailRecord.mobile_number,
                        detailRecord.mobile_country_code
                    )
                },
                { label: 'Email', value: detailRecord.email || 'Not provided' }
            ]
        : [];
    const detailEntity = recordDetailModal.type === 'clinician'
        ? 'Clinician'
        : 'Patient';
    const clinicianFormErrors = getServerFieldErrors(
        getPersonFormErrors(clinicianForm, 'clinician', clinicians, editingClinician),
        serverFieldErrors,
        'clinician',
        clinicianForm
    );
    const patientFormErrors = getServerFieldErrors(
        getPersonFormErrors(patientForm, 'patient', patients, editingPatient),
        serverFieldErrors,
        'patient',
        patientForm
    );
    const canSubmitForm = formModal.type === 'clinician'
        ? hasRequiredPersonFields(clinicianForm, 'clinician') &&
            Object.keys(clinicianFormErrors).length === 0
        : formModal.type === 'patient'
            ? hasRequiredPersonFields(patientForm, 'patient') &&
                Object.keys(patientFormErrors).length === 0
            : Boolean(visitForm.clinician_id && visitForm.patient_id);

    return (
        <div className="app-container">
            <header className="header">
                <div className="brand">
                    <div className="brand-icon">
                        <Icon name="hospital" size={30} />
                    </div>
                    <div className="brand-copy">
                        <p className="eyebrow">CARE OPERATIONS</p>
                        <h1>Patient Visit Tracker</h1>
                        <p className="header-subtitle">
                            Manage clinicians, patients, and patient visits
                        </p>
                    </div>
                </div>

                <div className="header-status">
                    <span className="status-dot" />
                    <span>System Online</span>
                </div>
            </header>

            {notification && (
                <div className="toast-region" aria-live="polite" aria-atomic="true">
                    <div
                        className={`notification ${notification.type} ${notification.isClosing ? 'is-closing' : ''}`}
                        role={notification.type === 'error' ? 'alert' : 'status'}
                    >
                        <span className="notification-icon">
                            <Icon name={notification.type} size={21} />
                        </span>
                        <p>{notification.text}</p>
                        <button
                            type="button"
                            className="notification-close"
                            aria-label="Dismiss notification"
                            onClick={() =>
                                setNotification((current) => (
                                    current ? { ...current, isClosing: true } : current
                                ))
                            }
                        >
                            ×
                        </button>
                    </div>
                </div>
            )}

            <main className="app-main">
                <section className="dashboard-cards" aria-label="Practice overview">
                    <article className="dashboard-card clinicians-card">
                        <div className="card-icon">
                            <Icon name="clinicians" size={25} />
                        </div>
                        <div>
                            <p>Total Clinicians</p>
                            <h2>{clinicians.length}</h2>
                            <span>Care team members</span>
                        </div>
                    </article>

                    <article className="dashboard-card patients-card">
                        <div className="card-icon">
                            <Icon name="patients" size={25} />
                        </div>
                        <div>
                            <p>Total Patients</p>
                            <h2>{patients.length}</h2>
                            <span>Registered patients</span>
                        </div>
                    </article>

                    <article className="dashboard-card visits-card">
                        <div className="card-icon">
                            <Icon name="visits" size={25} />
                        </div>
                        <div>
                            <p>Total Visits</p>
                            <h2>{visits.length}</h2>
                            <span>Patient encounters</span>
                        </div>
                    </article>
                </section>

                <section className="section" aria-busy={loading}>
                    <div className="section-heading">
                        <div className="section-title">
                            <span className="section-label">MEDICAL STAFF</span>
                            <h2>Clinicians</h2>
                            <p>Manage your healthcare professionals</p>
                        </div>
                        <span className="count-badge">
                            {clinicianSearch.trim()
                                ? `${filteredClinicians.length} of ${clinicians.length} matches`
                                : `${clinicians.length} ${clinicians.length === 1 ? 'record' : 'records'}`}
                        </span>
                    </div>

                    <div className="section-toolbar">
                        <label className="search-field">
                            <Icon name="search" size={18} />
                            <input
                                type="search"
                                placeholder="Search clinicians..."
                                aria-label="Search clinicians"
                                value={clinicianSearch}
                                onChange={(event) => setClinicianSearch(event.target.value)}
                            />
                            <button
                                type="button"
                                aria-label="Clear clinician search"
                                disabled={!clinicianSearch}
                                onClick={() => setClinicianSearch('')}
                            >
                                ×
                            </button>
                        </label>
                        <button
                            type="button"
                            className="primary-button add-record-button"
                            onClick={() => openFormModal('clinician')}
                        >
                            + Add Clinician
                        </button>
                    </div>

                    {filteredClinicians.length === 0 ? (
                        <div className="empty-state">
                            <span className="empty-icon">
                                <Icon name="clinicians" size={27} />
                            </span>
                            <h3>
                                {clinicians.length === 0 && !clinicianSearch.trim()
                                    ? 'No clinicians found.'
                                    : 'No clinicians found matching your search.'}
                            </h3>
                            <p>
                                {clinicianSearch.trim()
                                    ? 'Try a name, specialty, mobile number, or clinician ID.'
                                    : 'Add a clinician to start building your care team.'}
                            </p>
                        </div>
                    ) : (
                        <div className="table-container">
                            <table className="clinicians-table">
                                <colgroup>
                                    <col className="column-id" />
                                    <col className="column-clinician" />
                                    <col className="column-specialty" />
                                    <col className="column-gender" />
                                    <col className="column-mobile" />
                                    <col className="column-experience" />
                                    <col className="column-actions" />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <SortableHeader
                                            table="clinicians"
                                            sort={tableSort.clinicians}
                                            sortKey="id"
                                            label="Clinician ID"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="clinicians"
                                            sort={tableSort.clinicians}
                                            sortKey="name"
                                            label="Clinician"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="clinicians"
                                            sort={tableSort.clinicians}
                                            sortKey="specialty"
                                            label="Specialty"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="clinicians"
                                            sort={tableSort.clinicians}
                                            sortKey="gender"
                                            label="Gender"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="clinicians"
                                            sort={tableSort.clinicians}
                                            sortKey="mobile_number"
                                            label="Mobile"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="clinicians"
                                            sort={tableSort.clinicians}
                                            sortKey="experience"
                                            label="Experience"
                                            onSort={toggleSort}
                                        />
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sortedClinicians.map((clinician) => (
                                        <tr key={clinician.id}>
                                            <td>
                                                <span className="record-id">
                                                    {formatRecordId('CLI', 1000, clinician.id)}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="person-cell">
                                                    <span className="avatar blue-avatar">
                                                        {clinician.name?.charAt(0).toUpperCase()}
                                                    </span>
                                                    <strong>{clinician.name}</strong>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="specialty-badge">
                                                    {clinician.specialty || 'Not specified'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="gender-badge">
                                                    {clinician.gender || 'Not specified'}
                                                </span>
                                            </td>
                                            <td className="contact-cell">
                                                {formatMobileNumber(
                                                    clinician.mobile_number,
                                                    clinician.mobile_country_code
                                                )}
                                            </td>
                                            <td className="experience-cell">
                                                {formatExperience(clinician.experience)}
                                            </td>
                                            <td>
                                                <div className="row-actions">
                                                    <button
                                                        type="button"
                                                        className="view-button"
                                                        onClick={() =>
                                                            openRecordDetails('clinician', clinician)
                                                        }
                                                    >
                                                        View
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="edit-button"
                                                        onClick={() => editClinician(clinician)}
                                                    >
                                                        <Icon name="edit" size={15} />
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="delete-button"
                                                        onClick={() => deleteClinician(clinician)}
                                                    >
                                                        <Icon name="delete" size={15} />
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className="section" aria-busy={loading}>
                    <div className="section-heading">
                        <div className="section-title">
                            <span className="section-label">PATIENT MANAGEMENT</span>
                            <h2>Patients</h2>
                            <p>Maintain accurate patient records</p>
                        </div>
                        <span className="count-badge">
                            {patientSearch.trim()
                                ? `${filteredPatients.length} of ${patients.length} matches`
                                : `${patients.length} ${patients.length === 1 ? 'record' : 'records'}`}
                        </span>
                    </div>

                    <div className="section-toolbar">
                        <label className="search-field">
                            <Icon name="search" size={18} />
                            <input
                                type="search"
                                placeholder="Search patients..."
                                aria-label="Search patients"
                                value={patientSearch}
                                onChange={(event) => setPatientSearch(event.target.value)}
                            />
                            <button
                                type="button"
                                aria-label="Clear patient search"
                                disabled={!patientSearch}
                                onClick={() => setPatientSearch('')}
                            >
                                ×
                            </button>
                        </label>
                        <button
                            type="button"
                            className="primary-button add-record-button"
                            onClick={() => openFormModal('patient')}
                        >
                            + Add Patient
                        </button>
                    </div>

                    {filteredPatients.length === 0 ? (
                        <div className="empty-state">
                            <span className="empty-icon">
                                <Icon name="patients" size={27} />
                            </span>
                            <h3>
                                {patients.length === 0 && !patientSearch.trim()
                                    ? 'No patients found.'
                                    : 'No patients found matching your search.'}
                            </h3>
                            <p>
                                {patientSearch.trim()
                                    ? 'Try a name, patient ID, date, gender, or mobile number.'
                                    : 'New patient records will appear here.'}
                            </p>
                        </div>
                    ) : (
                        <div className="table-container">
                            <table className="patients-table">
                                <colgroup>
                                    <col className="column-id" />
                                    <col className="column-patient" />
                                    <col className="column-date" />
                                    <col className="column-gender" />
                                    <col className="column-mobile" />
                                    <col className="column-actions" />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <SortableHeader
                                            table="patients"
                                            sort={tableSort.patients}
                                            sortKey="id"
                                            label="Patient ID"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="patients"
                                            sort={tableSort.patients}
                                            sortKey="name"
                                            label="Patient"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="patients"
                                            sort={tableSort.patients}
                                            sortKey="date_of_birth"
                                            label="Date of birth"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="patients"
                                            sort={tableSort.patients}
                                            sortKey="gender"
                                            label="Gender"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="patients"
                                            sort={tableSort.patients}
                                            sortKey="mobile_number"
                                            label="Mobile"
                                            onSort={toggleSort}
                                        />
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sortedPatients.map((patient) => (
                                        <tr key={patient.id}>
                                            <td>
                                                <span className="record-id">
                                                    {formatRecordId('PAT', 2000, patient.id)}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="person-cell">
                                                    <span className="avatar teal-avatar">
                                                        {patient.name?.charAt(0).toUpperCase()}
                                                    </span>
                                                    <strong>{patient.name}</strong>
                                                </div>
                                            </td>
                                            <td>{patient.date_of_birth || 'Not specified'}</td>
                                            <td>
                                                <span className="gender-badge">
                                                    {patient.gender || 'Not specified'}
                                                </span>
                                            </td>
                                            <td className="contact-cell">
                                                {formatMobileNumber(
                                                    patient.mobile_number,
                                                    patient.mobile_country_code
                                                )}
                                            </td>
                                            <td>
                                                <div className="row-actions">
                                                    <button
                                                        type="button"
                                                        className="view-button"
                                                        onClick={() =>
                                                            openRecordDetails('patient', patient)
                                                        }
                                                    >
                                                        View
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="edit-button"
                                                        onClick={() => editPatient(patient)}
                                                    >
                                                        <Icon name="edit" size={15} />
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="delete-button"
                                                        onClick={() => deletePatient(patient)}
                                                    >
                                                        <Icon name="delete" size={15} />
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className="section" aria-busy={loading}>
                    <div className="section-heading">
                        <div className="section-title">
                            <span className="section-label">CLINICAL ACTIVITY</span>
                            <h2>Patient Visits</h2>
                            <p>Record and monitor patient appointments</p>
                        </div>
                        <span className="count-badge">
                            {visitSearch.trim()
                                ? `${filteredVisits.length} of ${visits.length} matches`
                                : `${visits.length} ${visits.length === 1 ? 'record' : 'records'}`}
                        </span>
                    </div>

                    <div className="section-toolbar">
                        <label className="search-field">
                            <Icon name="search" size={18} />
                            <input
                                type="search"
                                placeholder="Search patient visits..."
                                aria-label="Search patient visits"
                                value={visitSearch}
                                onChange={(event) => setVisitSearch(event.target.value)}
                            />
                            <button
                                type="button"
                                aria-label="Clear patient visit search"
                                disabled={!visitSearch}
                                onClick={() => setVisitSearch('')}
                            >
                                ×
                            </button>
                        </label>
                        <button
                            type="button"
                            className="primary-button add-record-button"
                            onClick={() => openFormModal('visit')}
                        >
                            + Record Visit
                        </button>
                    </div>

                    {filteredVisits.length === 0 ? (
                        <div className="empty-state">
                            <span className="empty-icon">
                                <Icon name="visits" size={27} />
                            </span>
                            <h3>
                                {visits.length === 0 && !visitSearch.trim()
                                    ? 'No visits recorded yet.'
                                    : 'No patient visits found matching your search.'}
                            </h3>
                            <p>
                                {visitSearch.trim()
                                    ? 'Try a different visit ID, name, date, or note.'
                                    : 'Completed patient encounters will appear here.'}
                            </p>
                        </div>
                    ) : (
                        <div className="table-container">
                            <table className="visits-table">
                                <colgroup>
                                    <col className="column-id" />
                                    <col className="column-clinician" />
                                    <col className="column-patient" />
                                    <col className="column-date" />
                                    <col className="column-notes" />
                                    <col className="column-actions" />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <SortableHeader
                                            table="visits"
                                            sort={tableSort.visits}
                                            sortKey="id"
                                            label="Visit ID"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="visits"
                                            sort={tableSort.visits}
                                            sortKey="clinician_name"
                                            label="Clinician"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="visits"
                                            sort={tableSort.visits}
                                            sortKey="patient_name"
                                            label="Patient"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="visits"
                                            sort={tableSort.visits}
                                            sortKey="visit_date"
                                            label="Visit date"
                                            onSort={toggleSort}
                                        />
                                        <SortableHeader
                                            table="visits"
                                            sort={tableSort.visits}
                                            sortKey="notes"
                                            label="Notes"
                                            onSort={toggleSort}
                                        />
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sortedVisits.map((visit) => (
                                        <tr key={visit.id}>
                                            <td>
                                                <span className="record-id">
                                                    {formatRecordId('VIS', 3000, visit.id)}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="person-cell compact-person visit-clinician-cell">
                                                    <span className="avatar blue-avatar">
                                                        {visit.clinician_name?.charAt(0).toUpperCase()}
                                                    </span>
                                                    <div className="visit-clinician-details">
                                                        <strong>{visit.clinician_name}</strong>
                                                        <span className="visit-clinician-specialty">
                                                            {visit.clinician_specialty || 'Not specified'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="person-cell compact-person">
                                                    <span className="avatar teal-avatar">
                                                        {visit.patient_name?.charAt(0).toUpperCase()}
                                                    </span>
                                                    <strong>{visit.patient_name}</strong>
                                                </div>
                                            </td>
                                            <td>{formatVisitDate(visit.visit_date)}</td>
                                            <td className="notes-cell">{visit.notes || 'No notes'}</td>
                                            <td>
                                                <div className="row-actions visit-row-actions">
                                                    <button
                                                        type="button"
                                                        className="view-button"
                                                        aria-label="View patient details"
                                                        onClick={() => openRecordDetails(
                                                            'patient',
                                                            { id: visit.patient_id }
                                                        )}
                                                    >
                                                        View Patient Details
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="view-button"
                                                        aria-label="View clinician details"
                                                        onClick={() => openRecordDetails(
                                                            'clinician',
                                                            { id: visit.clinician_id }
                                                        )}
                                                    >
                                                        View Clinician Details
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="edit-button"
                                                        onClick={() => editVisit(visit)}
                                                    >
                                                        <Icon name="edit" size={15} />
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="delete-button"
                                                        onClick={() => deleteVisit(visit)}
                                                    >
                                                        <Icon name="delete" size={15} />
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>

            {formModal.open && (
                <div
                    className={`modal-overlay ${formModal.isClosing ? 'is-closing' : ''}`}
                    onClick={handleFormOverlayClick}
                >
                    <form
                        className="modal-box form-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="form-dialog-title"
                        onSubmit={
                            formModal.type === 'clinician'
                                ? handleClinicianSubmit
                                : formModal.type === 'patient'
                                    ? handlePatientSubmit
                                    : handleVisitSubmit
                        }
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="modal-close"
                            aria-label="Close form"
                            onClick={closeFormModal}
                            disabled={isSubmitting}
                        >
                            ×
                        </button>
                        <div className="modal-icon">
                            <Icon
                                name={
                                    formModal.type === 'clinician'
                                        ? 'clinicians'
                                        : formModal.type === 'patient'
                                            ? 'patients'
                                            : 'visits'
                                }
                                size={25}
                            />
                        </div>
                        <span className="modal-eyebrow">
                            {isEditingForm ? 'UPDATE RECORD' : 'NEW RECORD'}
                        </span>
                        <h2 id="form-dialog-title">{formTitle}</h2>
                        <p className="form-modal-description">
                            {formModal.type === 'clinician'
                                ? 'Enter the clinician details below.'
                                : formModal.type === 'patient'
                                    ? 'Enter the patient details below.'
                                    : 'Add the details for this patient encounter.'}
                        </p>

                        <div className="form-modal-fields">
                            {formModal.type === 'clinician' && (
                                <>
                                    <label className="form-field">
                                        <span>
                                            Clinician name <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="text"
                                            placeholder="e.g. Dr. Alex Morgan"
                                            value={clinicianForm.name}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                name: event.target.value
                                            }))}
                                            required
                                            autoFocus
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>
                                            Specialty <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="text"
                                            placeholder="e.g. Cardiology"
                                            value={clinicianForm.specialty}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                specialty: event.target.value
                                            }))}
                                            required
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>Gender (optional)</span>
                                        <select
                                            value={clinicianForm.gender}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                gender: event.target.value
                                            }))}
                                        >
                                            <option value="">Select gender</option>
                                            <option value="Female">Female</option>
                                            <option value="Male">Male</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </label>
                                    <label className={`form-field ${clinicianFormErrors.date_of_birth ? 'has-error' : ''}`}>
                                        <span>
                                            Date of birth <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="date"
                                            max={dateYearsAgo(0)}
                                            value={clinicianForm.date_of_birth}
                                            aria-invalid={Boolean(clinicianFormErrors.date_of_birth)}
                                            aria-describedby="clinician-dob-error"
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                date_of_birth: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="clinician-dob-error"
                                            message={clinicianFormErrors.date_of_birth}
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>
                                            Clinician type <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={clinicianForm.clinician_type}
                                            onChange={(event) => {
                                                const clinicianType = event.target.value;
                                                const isIndian = clinicianType === 'Indian';
                                                setClinicianForm((current) => ({
                                                    ...current,
                                                    clinician_type: clinicianType,
                                                    nationality: isIndian ? 'IN' : '',
                                                    id_type: isIndian ? 'Aadhaar' : 'Passport',
                                                    id_number: '',
                                                    issuing_country: isIndian ? 'IN' : '',
                                                    mobile_country: isIndian ? 'IN' : '',
                                                    mobile_country_code: isIndian ? getCallingCode('IN') : '',
                                                    indian_registration_number: '',
                                                    nmc_temporary_permission_number: '',
                                                    foreign_medical_license_number: '',
                                                    registration_issuing_country: isIndian ? 'IN' : ''
                                                }));
                                            }}
                                            required
                                        >
                                            <option value="Indian">Indian</option>
                                            <option value="Foreign">Foreign</option>
                                        </select>
                                    </label>
                                    <label className="form-field">
                                        <span>
                                            Nationality / country
                                            {clinicianForm.clinician_type === 'Foreign' && (
                                                <span className="required-mark" aria-hidden="true">*</span>
                                            )}
                                        </span>
                                        <select
                                            value={clinicianForm.nationality}
                                            disabled={clinicianForm.clinician_type === 'Indian'}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                nationality: event.target.value,
                                                issuing_country: current.issuing_country ||
                                                    event.target.value,
                                                mobile_country: event.target.value,
                                                mobile_country_code: getCallingCode(event.target.value)
                                            }))}
                                            required={clinicianForm.clinician_type === 'Foreign'}
                                        >
                                            {clinicianForm.clinician_type === 'Indian' ? (
                                                <option value="IN">India</option>
                                            ) : (
                                                <option value="">Select nationality</option>
                                            )}
                                            {countryOptions
                                                .filter((country) => country.value !== 'IN')
                                                .map((country) => (
                                                    <option key={country.value} value={country.value}>
                                                        {country.label}
                                                    </option>
                                                ))}
                                        </select>
                                    </label>
                                    <label className={`form-field ${clinicianFormErrors.id_type ? 'has-error' : ''}`}>
                                        <span>
                                            ID type <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={clinicianForm.id_type}
                                            aria-invalid={Boolean(clinicianFormErrors.id_type)}
                                            aria-describedby="clinician-id-type-error"
                                            onChange={(event) => {
                                                const idType = event.target.value;
                                                setClinicianForm((current) => ({
                                                    ...current,
                                                    id_type: idType,
                                                    id_number: '',
                                                    issuing_country: idType === 'Aadhaar'
                                                        ? 'IN'
                                                        : current.issuing_country ||
                                                            current.nationality
                                                }));
                                            }}
                                            required
                                        >
                                            {(clinicianForm.clinician_type === 'Indian'
                                                ? ['Aadhaar', 'Passport', 'OCI Card']
                                                : ['Passport', 'OCI Card']
                                            ).map((idType) => (
                                                <option key={idType} value={idType}>
                                                    {idType}
                                                </option>
                                            ))}
                                        </select>
                                        <FieldError
                                            id="clinician-id-type-error"
                                            message={clinicianFormErrors.id_type}
                                        />
                                    </label>
                                    <label className={`form-field ${clinicianFormErrors.id_number ? 'has-error' : ''}`}>
                                        <span>
                                            ID number <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="text"
                                            inputMode={clinicianForm.id_type === 'Aadhaar' ? 'numeric' : 'text'}
                                            maxLength={clinicianForm.id_type === 'Aadhaar' ? 12 : 32}
                                            pattern={clinicianForm.id_type === 'Aadhaar' ? '[0-9]{12}' : '[A-Za-z0-9]+'}
                                            placeholder={clinicianForm.id_type === 'Aadhaar'
                                                ? '12-digit Aadhaar number'
                                                : `Enter ${clinicianForm.id_type} number`}
                                            value={clinicianForm.id_number}
                                            aria-invalid={Boolean(clinicianFormErrors.id_number)}
                                            aria-describedby="clinician-id-error"
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                id_number: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="clinician-id-error"
                                            message={clinicianFormErrors.id_number}
                                        />
                                    </label>
                                    {clinicianForm.id_type !== 'Aadhaar' && (
                                        <label className={`form-field ${clinicianFormErrors.issuing_country ? 'has-error' : ''}`}>
                                            <span>
                                                Issuing country <span className="required-mark" aria-hidden="true">*</span>
                                            </span>
                                            <select
                                                value={clinicianForm.issuing_country}
                                                aria-invalid={Boolean(clinicianFormErrors.issuing_country)}
                                                aria-describedby="clinician-issuer-error"
                                                onChange={(event) => setClinicianForm((current) => ({
                                                    ...current,
                                                    issuing_country: event.target.value
                                                }))}
                                                required
                                            >
                                                <option value="">Select issuing country</option>
                                                {countryOptions.map((country) => (
                                                    <option key={country.value} value={country.value}>
                                                        {country.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <FieldError
                                                id="clinician-issuer-error"
                                                message={clinicianFormErrors.issuing_country}
                                            />
                                        </label>
                                    )}
                                    <label className={`form-field ${clinicianFormErrors.mobile_country ? 'has-error' : ''}`}>
                                        <span>
                                            Mobile country / dialing code <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={clinicianForm.mobile_country}
                                            aria-invalid={Boolean(clinicianFormErrors.mobile_country)}
                                            aria-describedby="clinician-mobile-country-error"
                                            onChange={(event) => {
                                                const country = event.target.value;
                                                setClinicianForm((current) => ({
                                                    ...current,
                                                    mobile_country: country,
                                                    mobile_country_code: getCallingCode(country)
                                                }));
                                            }}
                                            required
                                        >
                                            <option value="">Select phone country</option>
                                            {mobileCountryOptions.map((country) => (
                                                <option key={country.value} value={country.value}>
                                                    {country.label}
                                                </option>
                                            ))}
                                        </select>
                                        <span className="field-hint">
                                            The dialing code is assigned from the selected phone country.
                                        </span>
                                        <FieldError
                                            id="clinician-mobile-country-error"
                                            message={clinicianFormErrors.mobile_country}
                                        />
                                    </label>
                                    <label className={`form-field ${clinicianFormErrors.mobile_number ? 'has-error' : ''}`}>
                                        <span>
                                            Mobile number <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="tel"
                                            inputMode="tel"
                                            placeholder="Enter national number (include area code if needed)"
                                            value={clinicianForm.mobile_number}
                                            aria-invalid={Boolean(clinicianFormErrors.mobile_number)}
                                            aria-describedby="clinician-mobile-error"
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                mobile_number: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="clinician-mobile-error"
                                            message={clinicianFormErrors.mobile_number}
                                        />
                                    </label>
                                    <label className={`form-field ${clinicianFormErrors.email ? 'has-error' : ''}`}>
                                        <span>
                                            Email <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="email"
                                            placeholder="name@example.com"
                                            value={clinicianForm.email}
                                            aria-invalid={Boolean(clinicianFormErrors.email)}
                                            aria-describedby="clinician-email-error"
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                email: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="clinician-email-error"
                                            message={clinicianFormErrors.email}
                                        />
                                    </label>
                                    <label className={`form-field ${clinicianFormErrors.experience ? 'has-error' : ''}`}>
                                        <span>
                                            Experience (years) <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            placeholder="e.g. 5"
                                            value={clinicianForm.experience}
                                            aria-invalid={Boolean(clinicianFormErrors.experience)}
                                            aria-describedby="clinician-experience-error"
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                experience: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="clinician-experience-error"
                                            message={clinicianFormErrors.experience}
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>Medical registration number</span>
                                        <input
                                            type="text"
                                            value={clinicianForm.medical_registration_number}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                medical_registration_number: event.target.value
                                            }))}
                                        />
                                    </label>
                                    {clinicianForm.clinician_type === 'Indian' ? (
                                        <label className="form-field">
                                            <span>Indian NMC / State Medical Council registration number</span>
                                            <input
                                                type="text"
                                                value={clinicianForm.indian_registration_number}
                                                onChange={(event) => setClinicianForm((current) => ({
                                                    ...current,
                                                    indian_registration_number: event.target.value
                                                }))}
                                            />
                                        </label>
                                    ) : (
                                        <label className="form-field">
                                            <span>Foreign medical registration / license number</span>
                                            <input
                                                type="text"
                                                value={clinicianForm.foreign_medical_license_number}
                                                onChange={(event) => setClinicianForm((current) => ({
                                                    ...current,
                                                    foreign_medical_license_number: event.target.value
                                                }))}
                                            />
                                        </label>
                                    )}
                                    <label className="form-field">
                                        <span>NMC temporary permission number</span>
                                        <input
                                            type="text"
                                            value={clinicianForm.nmc_temporary_permission_number}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                nmc_temporary_permission_number: event.target.value
                                            }))}
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>Registration issuing country</span>
                                        <select
                                            value={clinicianForm.registration_issuing_country}
                                            onChange={(event) => setClinicianForm((current) => ({
                                                ...current,
                                                registration_issuing_country: event.target.value
                                            }))}
                                        >
                                            <option value="">Select country (optional)</option>
                                            {countryOptions.map((country) => (
                                                <option key={country.value} value={country.value}>
                                                    {country.label}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </>
                            )}

                            {formModal.type === 'patient' && (
                                <>
                                    <label className="form-field">
                                        <span>
                                            Patient name <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="text"
                                            placeholder="Enter full name"
                                            value={patientForm.name}
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                name: event.target.value
                                            }))}
                                            required
                                            autoFocus
                                        />
                                    </label>
                                    <label className={`form-field ${patientFormErrors.date_of_birth ? 'has-error' : ''}`}>
                                        <span>
                                            Date of birth <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="date"
                                            max={dateYearsAgo(0)}
                                            value={patientForm.date_of_birth}
                                            aria-invalid={Boolean(patientFormErrors.date_of_birth)}
                                            aria-describedby="patient-dob-error"
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                date_of_birth: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="patient-dob-error"
                                            message={patientFormErrors.date_of_birth}
                                        />
                                    </label>
                                    <label className={`form-field ${patientFormErrors.gender ? 'has-error' : ''}`}>
                                        <span>
                                            Gender <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={patientForm.gender}
                                            aria-invalid={Boolean(patientFormErrors.gender)}
                                            aria-describedby="patient-gender-error"
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                gender: event.target.value
                                            }))}
                                            required
                                        >
                                            <option value="">Select gender</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                            <option value="Other">Other</option>
                                        </select>
                                        <FieldError
                                            id="patient-gender-error"
                                            message={patientFormErrors.gender}
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>
                                            Patient type <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={patientForm.patient_type}
                                            onChange={(event) => {
                                                const patientType = event.target.value;
                                                const isIndian = patientType === 'Indian';
                                                setPatientForm((current) => ({
                                                    ...current,
                                                    patient_type: patientType,
                                                    nationality: isIndian ? 'IN' : '',
                                                    id_type: isIndian ? 'Aadhaar' : 'Passport',
                                                    id_number: '',
                                                    issuing_country: isIndian ? 'IN' : '',
                                                    mobile_country: isIndian ? 'IN' : '',
                                                    mobile_country_code: isIndian ? getCallingCode('IN') : ''
                                                }));
                                            }}
                                            required
                                        >
                                            <option value="Indian">Indian</option>
                                            <option value="Foreign">Foreign</option>
                                        </select>
                                    </label>
                                    <label className="form-field">
                                        <span>
                                            Nationality / country
                                            {patientForm.patient_type === 'Foreign' && (
                                                <span className="required-mark" aria-hidden="true">*</span>
                                            )}
                                        </span>
                                        <select
                                            value={patientForm.nationality}
                                            disabled={patientForm.patient_type === 'Indian'}
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                nationality: event.target.value,
                                                issuing_country: current.issuing_country ||
                                                    event.target.value,
                                                mobile_country: event.target.value,
                                                mobile_country_code: getCallingCode(event.target.value)
                                            }))}
                                            required={patientForm.patient_type === 'Foreign'}
                                        >
                                            {patientForm.patient_type === 'Indian' ? (
                                                <option value="IN">India</option>
                                            ) : (
                                                <option value="">Select nationality</option>
                                            )}
                                            {countryOptions
                                                .filter((country) => country.value !== 'IN')
                                                .map((country) => (
                                                    <option key={country.value} value={country.value}>
                                                        {country.label}
                                                    </option>
                                                ))}
                                        </select>
                                    </label>
                                    <label className={`form-field ${patientFormErrors.id_type ? 'has-error' : ''}`}>
                                        <span>
                                            ID type <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={patientForm.id_type}
                                            aria-invalid={Boolean(patientFormErrors.id_type)}
                                            aria-describedby="patient-id-type-error"
                                            onChange={(event) => {
                                                const idType = event.target.value;
                                                setPatientForm((current) => ({
                                                    ...current,
                                                    id_type: idType,
                                                    id_number: '',
                                                    issuing_country: idType === 'Aadhaar'
                                                        ? 'IN'
                                                        : current.issuing_country ||
                                                            current.nationality
                                                }));
                                            }}
                                            required
                                        >
                                            {(patientForm.patient_type === 'Indian'
                                                ? ['Aadhaar', 'Passport']
                                                : ['Passport', 'OCI Card', 'Other ID']
                                            ).map((idType) => (
                                                <option key={idType} value={idType}>
                                                    {idType}
                                                </option>
                                            ))}
                                        </select>
                                        <FieldError
                                            id="patient-id-type-error"
                                            message={patientFormErrors.id_type}
                                        />
                                    </label>
                                    <label className={`form-field ${patientFormErrors.id_number ? 'has-error' : ''}`}>
                                        <span>
                                            ID number <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="text"
                                            inputMode={patientForm.id_type === 'Aadhaar' ? 'numeric' : 'text'}
                                            maxLength={patientForm.id_type === 'Aadhaar' ? 12 : 32}
                                            pattern={patientForm.id_type === 'Aadhaar' ? '[0-9]{12}' : '[A-Za-z0-9]+'}
                                            placeholder={patientForm.id_type === 'Aadhaar'
                                                ? '12-digit Aadhaar number'
                                                : `Enter ${patientForm.id_type} number`}
                                            value={patientForm.id_number}
                                            aria-invalid={Boolean(patientFormErrors.id_number)}
                                            aria-describedby="patient-id-error"
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                id_number: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="patient-id-error"
                                            message={patientFormErrors.id_number}
                                        />
                                    </label>
                                    {patientForm.id_type !== 'Aadhaar' && (
                                        <label className={`form-field ${patientFormErrors.issuing_country ? 'has-error' : ''}`}>
                                            <span>
                                                Issuing country <span className="required-mark" aria-hidden="true">*</span>
                                            </span>
                                            <select
                                                value={patientForm.issuing_country}
                                                aria-invalid={Boolean(patientFormErrors.issuing_country)}
                                                aria-describedby="patient-issuer-error"
                                                onChange={(event) => setPatientForm((current) => ({
                                                    ...current,
                                                    issuing_country: event.target.value
                                                }))}
                                                required
                                            >
                                                <option value="">Select issuing country</option>
                                                {countryOptions.map((country) => (
                                                    <option key={country.value} value={country.value}>
                                                        {country.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <FieldError
                                                id="patient-issuer-error"
                                                message={patientFormErrors.issuing_country}
                                            />
                                        </label>
                                    )}
                                    <label className={`form-field ${patientFormErrors.mobile_country ? 'has-error' : ''}`}>
                                        <span>
                                            Mobile country / dialing code <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={patientForm.mobile_country}
                                            aria-invalid={Boolean(patientFormErrors.mobile_country)}
                                            aria-describedby="patient-mobile-country-error"
                                            onChange={(event) => {
                                                const country = event.target.value;
                                                setPatientForm((current) => ({
                                                    ...current,
                                                    mobile_country: country,
                                                    mobile_country_code: getCallingCode(country)
                                                }));
                                            }}
                                            required
                                        >
                                            <option value="">Select phone country</option>
                                            {mobileCountryOptions.map((country) => (
                                                <option key={country.value} value={country.value}>
                                                    {country.label}
                                                </option>
                                            ))}
                                        </select>
                                        <span className="field-hint">
                                            The dialing code is assigned from the selected phone country.
                                        </span>
                                        <FieldError
                                            id="patient-mobile-country-error"
                                            message={patientFormErrors.mobile_country}
                                        />
                                    </label>
                                    <label className={`form-field ${patientFormErrors.mobile_number ? 'has-error' : ''}`}>
                                        <span>
                                            Mobile number <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="tel"
                                            inputMode="tel"
                                            placeholder="Enter national number (include area code if needed)"
                                            value={patientForm.mobile_number}
                                            aria-invalid={Boolean(patientFormErrors.mobile_number)}
                                            aria-describedby="patient-mobile-error"
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                mobile_number: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="patient-mobile-error"
                                            message={patientFormErrors.mobile_number}
                                        />
                                    </label>
                                    <label className={`form-field ${patientFormErrors.email ? 'has-error' : ''}`}>
                                        <span>
                                            Email <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <input
                                            type="email"
                                            placeholder="name@example.com"
                                            value={patientForm.email}
                                            aria-invalid={Boolean(patientFormErrors.email)}
                                            aria-describedby="patient-email-error"
                                            onChange={(event) => setPatientForm((current) => ({
                                                ...current,
                                                email: event.target.value
                                            }))}
                                            required
                                        />
                                        <FieldError
                                            id="patient-email-error"
                                            message={patientFormErrors.email}
                                        />
                                    </label>
                                </>
                            )}

                            {formModal.type === 'visit' && (
                                <>
                                    <label className="form-field">
                                        <span>
                                            Clinician <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={visitForm.clinician_id}
                                            onChange={(event) =>
                                                setVisitForm({
                                                    ...visitForm,
                                                    clinician_id: event.target.value
                                                })
                                            }
                                            required
                                            autoFocus
                                        >
                                            <option value="">Select clinician</option>
                                            {clinicians.map((clinician) => (
                                                <option key={clinician.id} value={clinician.id}>
                                                    {clinician.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="form-field">
                                        <span>
                                            Patient <span className="required-mark" aria-hidden="true">*</span>
                                        </span>
                                        <select
                                            value={visitForm.patient_id}
                                            onChange={(event) =>
                                                setVisitForm({
                                                    ...visitForm,
                                                    patient_id: event.target.value
                                                })
                                            }
                                            required
                                        >
                                            <option value="">Select patient</option>
                                            {patients.map((patient) => (
                                                <option key={patient.id} value={patient.id}>
                                                    {patient.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="form-field visit-notes-field">
                                        <span>Visit notes</span>
                                        <textarea
                                            placeholder="Add relevant notes about this visit"
                                            value={visitForm.notes}
                                            onChange={(event) =>
                                                setVisitForm({
                                                    ...visitForm,
                                                    notes: event.target.value
                                                })
                                            }
                                        />
                                    </label>
                                </>
                            )}
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={closeFormModal}
                                disabled={isSubmitting}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="primary-button"
                                disabled={isSubmitting || !canSubmitForm}
                            >
                                {isSubmitting ? 'Saving...' : formSubmitLabel}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {recordDetailModal.open && (
                <div
                    className={`modal-overlay ${recordDetailModal.isClosing ? 'is-closing' : ''}`}
                    onClick={handleRecordDetailOverlayClick}
                >
                    <div
                        className="modal-box record-detail-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="record-detail-title"
                        aria-busy={recordDetailModal.loading}
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="modal-close"
                            aria-label={`Close ${detailEntity.toLowerCase()} details`}
                            onClick={closeRecordDetailModal}
                        >
                            ×
                        </button>
                        <div className="modal-icon record-detail-icon">
                            <Icon
                                name={recordDetailModal.type === 'clinician' ? 'clinicians' : 'patients'}
                                size={25}
                            />
                        </div>
                        <span className="modal-eyebrow">
                            {detailEntity.toUpperCase()} RECORD
                        </span>
                        <h2 id="record-detail-title">{detailEntity} Details</h2>

                        {recordDetailModal.loading ? (
                            <p className="record-detail-loading" role="status">
                                Loading {detailEntity.toLowerCase()} details...
                            </p>
                        ) : recordDetailModal.record ? (
                            <dl className="record-detail-grid">
                                {detailFields.map((field) => (
                                    <div
                                        key={field.label}
                                        className={field.label === 'Email'
                                            ? 'record-detail-email'
                                            : ''}
                                    >
                                        <dt>{field.label}</dt>
                                        <dd>{field.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        ) : null}

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={closeRecordDetailModal}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {deleteModal.open && (
                <div
                    className={`modal-overlay ${deleteModal.isClosing ? 'is-closing' : ''}`}
                    onClick={handleModalOverlayClick}
                >
                    <div
                        className="modal-box"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-dialog-title"
                        aria-describedby="delete-dialog-description"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="modal-icon">
                            <Icon name="delete" size={25} />
                        </div>
                        <span className="modal-eyebrow">PLEASE CONFIRM</span>
                        <h2 id="delete-dialog-title">
                            Delete {deleteModal.type}?
                        </h2>
                        <p id="delete-dialog-description">
                            You are about to delete{' '}
                            <strong>{deleteModal.name}</strong>.
                        </p>
                        <p className="modal-subtext">
                            This action cannot be undone.
                        </p>
                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={closeDeleteModal}
                                disabled={isDeleting}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="delete-confirm-button"
                                onClick={confirmDelete}
                                disabled={isDeleting}
                            >
                                <Icon name="delete" size={16} />
                                {isDeleting ? 'Deleting...' : 'Delete record'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <footer>
                <span className="footer-mark">
                    <Icon name="hospital" size={17} />
                </span>
                <p>Patient Visit Tracker <span>·</span> Healthcare Management System</p>
            </footer>
        </div>
    );
}

export default App;

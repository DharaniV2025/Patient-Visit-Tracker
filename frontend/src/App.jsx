import { useCallback, useEffect, useState } from 'react';
import api from './api';
import './App.css';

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

function formatVisitDate(value) {
    if (!value) return 'Not specified';

    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleString();
}

function compareSortValues(left, right, type) {
    if (type === 'number') {
        return Number(left) - Number(right);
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

    const [clinicianForm, setClinicianForm] = useState({
        name: '',
        specialty: ''
    });
    const [patientForm, setPatientForm] = useState({
        name: '',
        date_of_birth: '',
        gender: ''
    });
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
    const [notification, setNotification] = useState(null);
    const [deleteModal, setDeleteModal] = useState(emptyDeleteModal);
    const [formModal, setFormModal] = useState(emptyFormModal);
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

    const resetForms = useCallback(() => {
        setEditingClinician(null);
        setEditingPatient(null);
        setEditingVisit(null);
        setClinicianForm({ name: '', specialty: '' });
        setPatientForm({ name: '', date_of_birth: '', gender: '' });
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
        if (!deleteModal.open && !formModal.open) return undefined;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [deleteModal.open, formModal.open]);

    useEffect(() => {
        if (!deleteModal.open && !formModal.open) return undefined;

        const handleKeyDown = (event) => {
            if (event.key !== 'Escape') return;

            if (formModal.open && !isSubmitting) {
                closeFormModal();
            } else if (deleteModal.open && !isDeleting) {
                closeDeleteModal();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [
        deleteModal.open,
        formModal.open,
        isDeleting,
        isSubmitting,
        closeDeleteModal,
        closeFormModal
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
        } catch (err) {
            showError(err);
        } finally {
            setLoading(false);
        }
    };

    const handleClinicianSubmit = async (event) => {
        event.preventDefault();
        setIsSubmitting(true);

        try {
            if (editingClinician) {
                await api.put(
                    `/clinicians/${editingClinician}`,
                    clinicianForm
                );
                showMessage('Clinician updated successfully.');
            } else {
                await api.post('/clinicians', clinicianForm);
                showMessage('Clinician added successfully.');
            }

            closeFormModal();
            refreshData();
        } catch (err) {
            showError(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const editClinician = (clinician) => {
        setEditingClinician(clinician.id);
        setClinicianForm({
            name: clinician.name,
            specialty: clinician.specialty || ''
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

        try {
            if (editingPatient) {
                await api.put(`/patients/${editingPatient}`, patientForm);
                showMessage('Patient updated successfully.');
            } else {
                await api.post('/patients', patientForm);
                showMessage('Patient added successfully.');
            }

            closeFormModal();
            refreshData();
        } catch (err) {
            showError(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const editPatient = (patient) => {
        setEditingPatient(patient.id);
        setPatientForm({
            name: patient.name,
            date_of_birth: patient.date_of_birth || '',
            gender: patient.gender || ''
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

        try {
            if (editingVisit) {
                await api.put(`/visits/${editingVisit}`, visitForm);
                showMessage('Visit updated successfully.');
            } else {
                await api.post('/visits', visitForm);
                showMessage('Visit recorded successfully.');
            }

            closeFormModal();
            refreshData();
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
            if (type === 'clinician') {
                await api.delete(`/clinicians/${id}`);
                showMessage('Clinician deleted successfully.');
            } else if (type === 'patient') {
                await api.delete(`/patients/${id}`);
                showMessage('Patient deleted successfully.');
            } else if (type === 'visit') {
                await api.delete(`/visits/${id}`);
                showMessage('Visit deleted successfully.');
            }

            closeDeleteModal();
            refreshData();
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
            clinician.specialty
        ])
    ));

    const filteredPatients = patients.filter((patient) => (
        matchesSearch(patientSearch, [
            formatRecordId('PAT', 2000, patient.id),
            patient.name,
            patient.date_of_birth,
            patient.gender
        ])
    ));

    const filteredVisits = visits.filter((visit) => (
        matchesSearch(visitSearch, [
            formatRecordId('VIS', 3000, visit.id),
            visit.clinician_name,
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
            specialty: { value: (clinician) => clinician.specialty, type: 'text' }
        }
    );

    const sortedPatients = sortRecords(
        filteredPatients,
        tableSort.patients,
        {
            id: { value: (patient) => patient.id, type: 'number' },
            name: { value: (patient) => patient.name, type: 'text' },
            date_of_birth: { value: (patient) => patient.date_of_birth, type: 'date' },
            gender: { value: (patient) => patient.gender, type: 'text' }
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
                                    ? 'Try a different name, specialty, or clinician ID.'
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
                                                <div className="row-actions">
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
                                    ? 'Try a different name, patient ID, date, or gender.'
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
                                            <td>
                                                <div className="row-actions">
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
                                                <div className="person-cell compact-person">
                                                    <span className="avatar blue-avatar">
                                                        {visit.clinician_name?.charAt(0).toUpperCase()}
                                                    </span>
                                                    <strong>{visit.clinician_name}</strong>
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
                                                <div className="row-actions">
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
                                        <span>Clinician name</span>
                                        <input
                                            type="text"
                                            placeholder="e.g. Dr. Alex Morgan"
                                            value={clinicianForm.name}
                                            onChange={(event) =>
                                                setClinicianForm({
                                                    ...clinicianForm,
                                                    name: event.target.value
                                                })
                                            }
                                            required
                                            autoFocus
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>Specialty</span>
                                        <input
                                            type="text"
                                            placeholder="e.g. Cardiology"
                                            value={clinicianForm.specialty}
                                            onChange={(event) =>
                                                setClinicianForm({
                                                    ...clinicianForm,
                                                    specialty: event.target.value
                                                })
                                            }
                                        />
                                    </label>
                                </>
                            )}

                            {formModal.type === 'patient' && (
                                <>
                                    <label className="form-field">
                                        <span>Patient name</span>
                                        <input
                                            type="text"
                                            placeholder="Enter full name"
                                            value={patientForm.name}
                                            onChange={(event) =>
                                                setPatientForm({
                                                    ...patientForm,
                                                    name: event.target.value
                                                })
                                            }
                                            required
                                            autoFocus
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>Date of birth</span>
                                        <input
                                            type="date"
                                            value={patientForm.date_of_birth}
                                            onChange={(event) =>
                                                setPatientForm({
                                                    ...patientForm,
                                                    date_of_birth: event.target.value
                                                })
                                            }
                                        />
                                    </label>
                                    <label className="form-field">
                                        <span>Gender</span>
                                        <select
                                            value={patientForm.gender}
                                            onChange={(event) =>
                                                setPatientForm({
                                                    ...patientForm,
                                                    gender: event.target.value
                                                })
                                            }
                                        >
                                            <option value="">Select gender</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </label>
                                </>
                            )}

                            {formModal.type === 'visit' && (
                                <>
                                    <label className="form-field">
                                        <span>Clinician</span>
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
                                        <span>Patient</span>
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
                                    <label className="form-field">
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
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Saving...' : formSubmitLabel}
                            </button>
                        </div>
                    </form>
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

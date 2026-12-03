CREATE TABLE visit_diagnoses
(
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id        UUID                     NOT NULL REFERENCES visits (id) ON DELETE CASCADE,
    patient_tooth_id UUID REFERENCES patient_teeth (id),
    tooth_number    INTEGER,
    diagnosis_name  VARCHAR(255)             NOT NULL,
    diagnosis_code  VARCHAR(50),
    code_system     VARCHAR(50),
    classification  VARCHAR(150),
    affected_area   TEXT,
    notes           TEXT,
    diagnosed_by    UUID                     NOT NULL REFERENCES users (id),
    recorded_by     UUID                     NOT NULL REFERENCES users (id),
    diagnosed_at    TIMESTAMPTZ              NOT NULL,
    created_at      TIMESTAMPTZ              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_visit_diagnosis_tooth_number
        CHECK (tooth_number IS NULL OR tooth_number BETWEEN 11 AND 85)
);

CREATE TABLE visit_procedures
(
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id        UUID                     NOT NULL REFERENCES visits (id) ON DELETE CASCADE,
    patient_tooth_id UUID REFERENCES patient_teeth (id),
    tooth_number    INTEGER,
    procedure_name  VARCHAR(255)             NOT NULL,
    procedure_code  VARCHAR(50),
    code_system     VARCHAR(50),
    affected_area   TEXT,
    materials       TEXT,
    outcome         TEXT,
    notes           TEXT,
    performed_by    UUID                     NOT NULL REFERENCES users (id),
    recorded_by     UUID                     NOT NULL REFERENCES users (id),
    performed_at    TIMESTAMPTZ              NOT NULL,
    created_at      TIMESTAMPTZ              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_visit_procedure_tooth_number
        CHECK (tooth_number IS NULL OR tooth_number BETWEEN 11 AND 85)
);

CREATE INDEX idx_visit_diagnoses_visit_date ON visit_diagnoses (visit_id, diagnosed_at DESC);
CREATE INDEX idx_visit_procedures_visit_date ON visit_procedures (visit_id, performed_at DESC);

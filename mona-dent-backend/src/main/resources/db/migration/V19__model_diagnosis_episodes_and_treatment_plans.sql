ALTER TABLE visit_diagnoses
    ADD COLUMN diagnosis_category VARCHAR(80),
    ADD COLUMN classification_system VARCHAR(80),
    ADD COLUMN clinical_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN resolved_at TIMESTAMPTZ,
    ADD COLUMN resolved_by UUID REFERENCES users (id),
    ADD COLUMN resolved_in_visit_id UUID REFERENCES visits (id);

ALTER TABLE visit_procedures
    ADD COLUMN diagnosis_id UUID REFERENCES visit_diagnoses (id),
    ADD COLUMN treatment_plan_item_id UUID;

CREATE TABLE treatment_plan_items
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id     UUID NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
    source_visit_id UUID NOT NULL REFERENCES visits (id) ON DELETE CASCADE,
    diagnosis_id   UUID REFERENCES visit_diagnoses (id),
    patient_tooth_id UUID REFERENCES patient_teeth (id),
    tooth_number   INTEGER,
    name           VARCHAR(255) NOT NULL,
    category       VARCHAR(80),
    affected_area  TEXT,
    priority       VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
    status         VARCHAR(16) NOT NULL DEFAULT 'PROPOSED',
    planned_for    TIMESTAMPTZ,
    notes          TEXT,
    created_by     UUID NOT NULL REFERENCES users (id),
    updated_by     UUID NOT NULL REFERENCES users (id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_treatment_plan_priority CHECK (priority IN ('URGENT', 'HIGH', 'NORMAL', 'LOW')),
    CONSTRAINT chk_treatment_plan_status CHECK (status IN ('PROPOSED', 'ACCEPTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'DECLINED', 'CANCELLED')),
    CONSTRAINT chk_treatment_plan_tooth CHECK (tooth_number IS NULL OR tooth_number BETWEEN 11 AND 85)
);

ALTER TABLE visit_procedures
    ADD CONSTRAINT fk_visit_procedure_plan_item
        FOREIGN KEY (treatment_plan_item_id) REFERENCES treatment_plan_items (id);

CREATE INDEX idx_diagnoses_patient_tooth_status ON visit_diagnoses (patient_tooth_id, clinical_status, diagnosed_at DESC);
CREATE INDEX idx_treatment_plan_patient_status ON treatment_plan_items (patient_id, status, created_at DESC);
CREATE INDEX idx_treatment_plan_diagnosis ON treatment_plan_items (diagnosis_id);

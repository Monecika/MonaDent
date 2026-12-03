CREATE TABLE visit_tooth_assessments
(
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id         UUID NOT NULL REFERENCES visits (id) ON DELETE CASCADE,
    patient_tooth_id UUID NOT NULL REFERENCES patient_teeth (id),
    tooth_number     INTEGER NOT NULL,
    result           VARCHAR(40) NOT NULL DEFAULT 'NO_NEW_FINDING',
    notes            TEXT,
    assessed_by      UUID NOT NULL REFERENCES users (id),
    recorded_by      UUID NOT NULL REFERENCES users (id),
    assessed_at      TIMESTAMPTZ NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_visit_tooth_assessment UNIQUE (visit_id, tooth_number),
    CONSTRAINT chk_visit_tooth_assessment_number CHECK (tooth_number BETWEEN 11 AND 85),
    CONSTRAINT chk_visit_tooth_assessment_result CHECK (result = 'NO_NEW_FINDING')
);

CREATE INDEX idx_visit_tooth_assessment_visit ON visit_tooth_assessments (visit_id, tooth_number);

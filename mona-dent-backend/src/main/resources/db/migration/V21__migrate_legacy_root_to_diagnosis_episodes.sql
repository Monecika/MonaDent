-- Preserve the old, ambiguous ROOT_PROBLEM status as a reviewable diagnosis
-- episode. Do not silently reinterpret it as periodontitis or apical disease.
ALTER TABLE visit_diagnoses
    ALTER COLUMN visit_id DROP NOT NULL,
    ALTER COLUMN diagnosed_by DROP NOT NULL,
    ALTER COLUMN recorded_by DROP NOT NULL,
    ADD COLUMN legacy_source_history_id UUID REFERENCES tooth_history (id),
    ADD CONSTRAINT uk_visit_diagnosis_legacy_history UNIQUE (legacy_source_history_id);

WITH legacy_episodes AS (
    SELECT history.*,
           resolution.changed_at AS resolution_at,
           resolution.changed_by AS resolution_by,
           resolution.visit_id AS resolution_visit_id
    FROM tooth_history history
    LEFT JOIN LATERAL (
        SELECT later.changed_at, later.changed_by, later.visit_id
        FROM tooth_history later
        WHERE later.patient_tooth_id = history.patient_tooth_id
          AND later.changed_at > history.changed_at
          AND later.old_conditions ? 'ROOT_PROBLEM'
          AND NOT (later.new_conditions ? 'ROOT_PROBLEM')
        ORDER BY later.changed_at
        LIMIT 1
    ) resolution ON TRUE
    WHERE history.new_conditions ? 'ROOT_PROBLEM'
      AND NOT (history.old_conditions ? 'ROOT_PROBLEM')
)
INSERT INTO visit_diagnoses (
    id, visit_id, patient_tooth_id, tooth_number, diagnosis_name, tooth_condition,
    diagnosis_category, classification_system, classification,
    notes, diagnosed_by, recorded_by, diagnosed_at, clinical_status,
    resolved_at, resolved_by, resolved_in_visit_id, legacy_source_history_id
)
SELECT gen_random_uuid(),
       episode.visit_id,
       tooth.id,
       COALESCE(episode.new_tooth_number, tooth.tooth_number),
       'Afectare radiculară (termen istoric; necesită confirmare)',
       'ROOT_PROBLEM',
       'LEGACY_REVIEW',
       'MONADENT_LEGACY',
       'NEEDS_CLINICIAN_REVIEW',
       concat_ws(E'\n', NULLIF(episode.notes, ''),
                 'Migrat din statusul vechi ROOT_PROBLEM. Diagnosticul exact trebuie confirmat de medic.'),
       episode.clinical_actor_id,
       episode.changed_by,
       COALESCE(episode.changed_at, CURRENT_TIMESTAMP),
       CASE WHEN episode.resolution_at IS NULL THEN 'ACTIVE' ELSE 'RESOLVED' END,
       episode.resolution_at,
       episode.resolution_by,
       episode.resolution_visit_id,
       episode.id
FROM legacy_episodes episode
JOIN patient_teeth tooth ON tooth.id = episode.patient_tooth_id;

-- Some imported charts have a current legacy value without a corresponding
-- history row. Preserve its available editor and timestamp without inventing
-- a visit or claiming a specific modern diagnosis.
INSERT INTO visit_diagnoses (
    id, visit_id, patient_tooth_id, tooth_number, diagnosis_name, tooth_condition,
    diagnosis_category, classification_system, classification,
    notes, diagnosed_by, recorded_by, diagnosed_at, clinical_status
)
SELECT gen_random_uuid(),
       NULL,
       tooth.id,
       tooth.tooth_number,
       'Afectare radiculară (termen istoric; necesită confirmare)',
       'ROOT_PROBLEM',
       'LEGACY_REVIEW',
       'MONADENT_LEGACY',
       'NEEDS_CLINICIAN_REVIEW',
       'Migrat din statusul vechi ROOT_PROBLEM. Diagnosticul exact trebuie confirmat de medic.',
       latest_root_history.clinical_actor_id,
       COALESCE(latest_root_history.changed_by, tooth.updated_by),
       COALESCE(tooth.updated_at, latest_history.changed_at, CURRENT_TIMESTAMP),
       'ACTIVE'
FROM patient_teeth tooth
LEFT JOIN LATERAL (
    SELECT history.changed_by, history.clinical_actor_id
    FROM tooth_history history
    WHERE history.patient_tooth_id = tooth.id
      AND history.new_conditions ? 'ROOT_PROBLEM'
    ORDER BY history.changed_at DESC
    LIMIT 1
) latest_root_history ON TRUE
LEFT JOIN LATERAL (
    SELECT history.changed_by, history.changed_at
    FROM tooth_history history
    WHERE history.patient_tooth_id = tooth.id
    ORDER BY history.changed_at DESC
    LIMIT 1
) latest_history ON TRUE
WHERE tooth.is_current
  AND tooth.conditions ? 'ROOT_PROBLEM'
  AND NOT EXISTS (
      SELECT 1
      FROM visit_diagnoses diagnosis
      WHERE diagnosis.patient_tooth_id = tooth.id
        AND diagnosis.diagnosis_category = 'LEGACY_REVIEW'
        AND diagnosis.clinical_status = 'ACTIVE'
  );

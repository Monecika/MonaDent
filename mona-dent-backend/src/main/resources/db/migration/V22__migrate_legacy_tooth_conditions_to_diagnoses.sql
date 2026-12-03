-- Convert old odontogram problem flags into diagnosis episodes so they can be
-- resolved from the clinical record without losing their historical context.
-- Their exact subtype is intentionally left for clinician review.
ALTER TABLE visit_diagnoses
    DROP CONSTRAINT uk_visit_diagnosis_legacy_history,
    ADD CONSTRAINT uk_visit_diagnosis_legacy_history_condition
        UNIQUE (legacy_source_history_id, tooth_condition);

WITH legacy_conditions(condition_code, diagnosis_name, category) AS (
    VALUES
        ('CARIES', 'Carie (înregistrare istorică; necesită confirmare)', 'CARIES'),
        ('PULPITIS', 'Afecțiune pulpară (înregistrare istorică; necesită confirmare)', 'PULPAL'),
        ('PERIODONTITIS', 'Afecțiune apicală (înregistrare istorică; necesită confirmare)', 'PERIAPICAL'),
        ('PERIODONTAL_DISEASE', 'Afecțiune parodontală (înregistrare istorică; necesită confirmare)', 'PERIODONTAL'),
        ('TRAUMA', 'Traumatism dentar (înregistrare istorică; necesită confirmare)', 'TRAUMA')
), episodes AS (
    SELECT history.*, legacy_condition.condition_code, legacy_condition.diagnosis_name, legacy_condition.category,
           resolution.changed_at AS resolution_at,
           resolution.changed_by AS resolution_by,
           resolution.visit_id AS resolution_visit_id
    FROM tooth_history history
    CROSS JOIN legacy_conditions legacy_condition
    LEFT JOIN LATERAL (
        SELECT later.changed_at, later.changed_by, later.visit_id
        FROM tooth_history later
        WHERE later.patient_tooth_id = history.patient_tooth_id
          AND later.changed_at > history.changed_at
          AND later.old_conditions ? legacy_condition.condition_code
          AND NOT (later.new_conditions ? legacy_condition.condition_code)
        ORDER BY later.changed_at
        LIMIT 1
    ) resolution ON TRUE
    WHERE history.visit_id IS NULL
      AND history.new_conditions ? legacy_condition.condition_code
      AND NOT (history.old_conditions ? legacy_condition.condition_code)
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
       episode.diagnosis_name,
       episode.condition_code,
       episode.category,
       'MONADENT_LEGACY',
       'NEEDS_CLINICIAN_REVIEW',
       concat_ws(E'\n', NULLIF(episode.notes, ''),
                 'Migrat din statusul vechi al odontogramei. Diagnosticul și clasificarea trebuie confirmate de medic.'),
       episode.clinical_actor_id,
       episode.changed_by,
       COALESCE(episode.changed_at, CURRENT_TIMESTAMP),
       CASE WHEN episode.resolution_at IS NULL THEN 'ACTIVE' ELSE 'RESOLVED' END,
       episode.resolution_at,
       episode.resolution_by,
       episode.resolution_visit_id,
       episode.id
FROM episodes episode
JOIN patient_teeth tooth ON tooth.id = episode.patient_tooth_id
ON CONFLICT (legacy_source_history_id, tooth_condition) DO NOTHING;

-- Preserve currently active values even when no history row was recorded.
WITH legacy_conditions(condition_code, diagnosis_name, category) AS (
    VALUES
        ('CARIES', 'Carie (înregistrare istorică; necesită confirmare)', 'CARIES'),
        ('PULPITIS', 'Afecțiune pulpară (înregistrare istorică; necesită confirmare)', 'PULPAL'),
        ('PERIODONTITIS', 'Afecțiune apicală (înregistrare istorică; necesită confirmare)', 'PERIAPICAL'),
        ('PERIODONTAL_DISEASE', 'Afecțiune parodontală (înregistrare istorică; necesită confirmare)', 'PERIODONTAL'),
        ('TRAUMA', 'Traumatism dentar (înregistrare istorică; necesită confirmare)', 'TRAUMA')
)
INSERT INTO visit_diagnoses (
    id, visit_id, patient_tooth_id, tooth_number, diagnosis_name, tooth_condition,
    diagnosis_category, classification_system, classification,
    notes, diagnosed_by, recorded_by, diagnosed_at, clinical_status
)
SELECT gen_random_uuid(), NULL, tooth.id, tooth.tooth_number,
       legacy_condition.diagnosis_name, legacy_condition.condition_code, legacy_condition.category,
       'MONADENT_LEGACY', 'NEEDS_CLINICIAN_REVIEW',
       'Migrat din statusul curent al odontogramei, fără istoric suficient pentru reconstruirea evoluției. Confirmare clinică necesară.',
       latest.clinical_actor_id,
       COALESCE(latest.changed_by, tooth.updated_by),
       COALESCE(tooth.updated_at, latest.changed_at, CURRENT_TIMESTAMP),
       'ACTIVE'
FROM patient_teeth tooth
CROSS JOIN legacy_conditions legacy_condition
LEFT JOIN LATERAL (
    SELECT history.changed_by, history.clinical_actor_id, history.changed_at
    FROM tooth_history history
    WHERE history.patient_tooth_id = tooth.id
      AND history.new_conditions ? legacy_condition.condition_code
    ORDER BY history.changed_at DESC
    LIMIT 1
) latest ON TRUE
WHERE tooth.is_current
  AND tooth.conditions ? legacy_condition.condition_code
  AND NOT EXISTS (
      SELECT 1 FROM visit_diagnoses diagnosis
      WHERE diagnosis.patient_tooth_id = tooth.id
        AND diagnosis.tooth_condition::text = legacy_condition.condition_code
        AND diagnosis.clinical_status = 'ACTIVE'
  );

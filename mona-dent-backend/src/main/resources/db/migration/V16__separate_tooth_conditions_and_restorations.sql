ALTER TABLE patient_teeth
    ADD COLUMN conditions JSONB NOT NULL DEFAULT '["NOT_ASSESSED"]'::jsonb,
    ADD COLUMN restorations JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE patient_teeth tooth
SET conditions = COALESCE((
        SELECT jsonb_agg(to_jsonb(finding))
        FROM jsonb_array_elements_text(tooth.findings) AS item(finding)
        WHERE item.finding NOT IN ('FILLING', 'CROWN', 'IMPLANT')
    ), '["NOT_ASSESSED"]'::jsonb),
    restorations = COALESCE((
        SELECT jsonb_agg(to_jsonb(finding))
        FROM jsonb_array_elements_text(tooth.findings) AS item(finding)
        WHERE item.finding IN ('FILLING', 'CROWN', 'IMPLANT')
    ), '[]'::jsonb);

ALTER TABLE tooth_history
    ADD COLUMN old_conditions JSONB NOT NULL DEFAULT '["NOT_ASSESSED"]'::jsonb,
    ADD COLUMN new_conditions JSONB NOT NULL DEFAULT '["NOT_ASSESSED"]'::jsonb,
    ADD COLUMN old_restorations JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN new_restorations JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE tooth_history history
SET old_conditions = COALESCE((
        SELECT jsonb_agg(to_jsonb(finding))
        FROM jsonb_array_elements_text(history.old_findings) AS item(finding)
        WHERE item.finding NOT IN ('FILLING', 'CROWN', 'IMPLANT')
    ), '["NOT_ASSESSED"]'::jsonb),
    new_conditions = COALESCE((
        SELECT jsonb_agg(to_jsonb(finding))
        FROM jsonb_array_elements_text(history.new_findings) AS item(finding)
        WHERE item.finding NOT IN ('FILLING', 'CROWN', 'IMPLANT')
    ), '["NOT_ASSESSED"]'::jsonb),
    old_restorations = COALESCE((
        SELECT jsonb_agg(to_jsonb(finding))
        FROM jsonb_array_elements_text(history.old_findings) AS item(finding)
        WHERE item.finding IN ('FILLING', 'CROWN', 'IMPLANT')
    ), '[]'::jsonb),
    new_restorations = COALESCE((
        SELECT jsonb_agg(to_jsonb(finding))
        FROM jsonb_array_elements_text(history.new_findings) AS item(finding)
        WHERE item.finding IN ('FILLING', 'CROWN', 'IMPLANT')
    ), '[]'::jsonb);

ALTER TABLE patient_teeth
    DROP CONSTRAINT chk_patient_tooth_findings_compatible,
    ADD CONSTRAINT chk_patient_tooth_conditions_array
        CHECK (jsonb_typeof(conditions) = 'array'),
    ADD CONSTRAINT chk_patient_tooth_restorations_array
        CHECK (jsonb_typeof(restorations) = 'array'),
    ADD CONSTRAINT chk_patient_tooth_conditions_compatible
        CHECK (
            (NOT (conditions ? 'NOT_ASSESSED') OR jsonb_array_length(conditions) = 1)
            AND (NOT (conditions ? 'MISSING') OR jsonb_array_length(conditions) = 1)
            AND (NOT (conditions ? 'HEALTHY') OR NOT (conditions ?| ARRAY[
                'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM', 'TRAUMA'
            ]))
        ),
    ADD CONSTRAINT chk_patient_tooth_restorations_values
        CHECK (restorations <@ '["FILLING", "CROWN", "IMPLANT"]'::jsonb);

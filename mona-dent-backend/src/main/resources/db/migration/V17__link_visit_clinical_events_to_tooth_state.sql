ALTER TABLE visit_diagnoses
    ADD COLUMN tooth_condition VARCHAR(40);

ALTER TABLE visit_procedures
    ADD COLUMN resulting_restoration VARCHAR(40);

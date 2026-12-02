ALTER TABLE patients
    ADD COLUMN IF NOT EXISTS diagnosis TEXT,
    ADD COLUMN IF NOT EXISTS complaints TEXT,
    ADD COLUMN IF NOT EXISTS medical_history TEXT,
    ADD COLUMN IF NOT EXISTS current_illness TEXT,
    ADD COLUMN IF NOT EXISTS objective_exam TEXT,
    ADD COLUMN IF NOT EXISTS oral_cavity_exam TEXT;

ALTER TABLE tooth_history
    ADD COLUMN clinical_actor_id UUID REFERENCES users (id);

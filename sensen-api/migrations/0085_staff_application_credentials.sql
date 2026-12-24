ALTER TABLE staff_applications ADD COLUMN password_salt TEXT;
ALTER TABLE staff_applications ADD COLUMN password_hash TEXT;

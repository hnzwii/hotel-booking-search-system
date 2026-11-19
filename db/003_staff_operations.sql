ALTER TABLE accounts DROP CONSTRAINT accounts_role_check;
ALTER TABLE accounts ADD CONSTRAINT accounts_role_check CHECK(role IN ('guest','admin','reception','housekeeping','manager','steward'));
ALTER TABLE accounts ADD COLUMN is_active boolean NOT NULL DEFAULT true;
ALTER TABLE rooms ADD COLUMN cleaning_status text NOT NULL DEFAULT 'clean' CHECK(cleaning_status IN ('dirty','cleaning','clean'));
ALTER TABLE bookings ADD COLUMN checked_in_at timestamptz;
ALTER TABLE bookings ADD COLUMN checked_out_at timestamptz;

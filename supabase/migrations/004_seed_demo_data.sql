-- ============================================================
-- FoodRescue MVP — Demo Seed Data
-- Migration 004: Realistic demo data for Lahore, Pakistan
-- ============================================================

-- WARNING: This is DEMO DATA ONLY
-- Do NOT run this in production
-- Demo password for all accounts: Demo@123

-- ============================================================
-- Demo user IDs (these will be referenced in profiles)
-- In production, these would be created via Supabase Auth
-- For now, we'll use placeholder UUIDs
-- ============================================================

-- Donor 1: Green Table Restaurant
-- UUID: 11111111-1111-1111-1111-111111111111

-- Donor 2: City Bakers
-- UUID: 22222222-2222-2222-2222-222222222222

-- NGO 1: Community Care Foundation
-- UUID: 33333333-3333-3333-3333-333333333333

-- NGO 2: Hope Welfare Network
-- UUID: 44444444-4444-4444-4444-444444444444

-- Volunteer 1: Ahmed Khan
-- UUID: 55555555-5555-5555-5555-555555555555

-- Volunteer 2: Fatima Ali
-- UUID: 66666666-6666-6666-6666-666666666666

-- Admin: System Administrator
-- UUID: 99999999-9999-9999-9999-999999999999

-- ============================================================
-- Note: In a real setup, you would:
-- 1. Create auth.users via Supabase Auth API
-- 2. Trigger profile creation via database trigger
-- 3. Use real email addresses
-- 
-- For this MVP demo, profiles can be manually inserted after
-- creating users through the Supabase dashboard or Auth API
-- ============================================================

-- ============================================================
-- PROFILES
-- ============================================================
-- INSERT INTO profiles (id, full_name, email, phone, role, account_status)
-- VALUES
--   ('11111111-1111-1111-1111-111111111111', 'Green Table Restaurant', 'donor1@foodrescue.demo', '+92-300-1234567', 'donor', 'active'),
--   ('22222222-2222-2222-2222-222222222222', 'City Bakers', 'donor2@foodrescue.demo', '+92-300-2345678', 'donor', 'active'),
--   ('33333333-3333-3333-3333-333333333333', 'Community Care Foundation', 'ngo1@foodrescue.demo', '+92-300-3456789', 'ngo', 'active'),
--   ('44444444-4444-4444-4444-444444444444', 'Hope Welfare Network', 'ngo2@foodrescue.demo', '+92-300-4567890', 'ngo', 'active'),
--   ('55555555-5555-5555-5555-555555555555', 'Ahmed Khan', 'volunteer1@foodrescue.demo', '+92-300-5678901', 'volunteer', 'active'),
--   ('66666666-6666-6666-6666-666666666666', 'Fatima Ali', 'volunteer2@foodrescue.demo', '+92-300-6789012', 'volunteer', 'active'),
--   ('99999999-9999-9999-9999-999999999999', 'System Administrator', 'admin@foodrescue.demo', '+92-300-9999999', 'admin', 'active');

-- ============================================================
-- Function to create demo data (call after users are created)
-- ============================================================
CREATE OR REPLACE FUNCTION seed_demo_data()
RETURNS void AS $$
DECLARE
  v_donor1_profile_id UUID;
  v_donor2_profile_id UUID;
  v_ngo1_profile_id UUID;
  v_ngo2_profile_id UUID;
  v_volunteer1_profile_id UUID;
  v_volunteer2_profile_id UUID;
  
  v_donation1_id UUID;
  v_donation2_id UUID;
  v_donation3_id UUID;
  v_donation4_id UUID;
  v_donation5_id UUID;
  
  v_demand1_id UUID;
  v_demand2_id UUID;
  v_demand3_id UUID;
  v_demand4_id UUID;
  
  v_match1_id UUID;
  v_match2_id UUID;
  v_match3_id UUID;
  
  v_assignment1_id UUID;
BEGIN
  -- Get user profile IDs (adjust these UUIDs based on actual auth.users IDs)
  v_donor1_profile_id := '11111111-1111-1111-1111-111111111111';
  v_donor2_profile_id := '22222222-2222-2222-2222-222222222222';
  v_ngo1_profile_id := '33333333-3333-3333-3333-333333333333';
  v_ngo2_profile_id := '44444444-4444-4444-4444-444444444444';
  v_volunteer1_profile_id := '55555555-5555-5555-5555-555555555555';
  v_volunteer2_profile_id := '66666666-6666-6666-6666-666666666666';

  -- ============================================================
  -- DONOR_PROFILES
  -- ============================================================
  INSERT INTO donor_profiles (id, user_id, organization_name, donor_type, address, city, latitude, longitude, verification_status)
  VALUES
    (uuid_generate_v4(), v_donor1_profile_id, 'Green Table Restaurant', 'restaurant', 
     'MM Alam Road, Gulberg III', 'Lahore', 31.5204, 74.3587, 'verified'),
    (uuid_generate_v4(), v_donor2_profile_id, 'City Bakers', 'bakery', 
     'Main Market, DHA Phase 5', 'Lahore', 31.4697, 74.4057, 'verified')
  RETURNING id INTO v_donor1_profile_id, v_donor2_profile_id;

  -- Store donor profile IDs for use in donations
  SELECT id INTO v_donor1_profile_id FROM donor_profiles WHERE user_id = '11111111-1111-1111-1111-111111111111';
  SELECT id INTO v_donor2_profile_id FROM donor_profiles WHERE user_id = '22222222-2222-2222-2222-222222222222';

  -- ============================================================
  -- NGO_PROFILES
  -- ============================================================
  INSERT INTO ngo_profiles (id, user_id, organization_name, registration_number, description, address, city, latitude, longitude, receiving_capacity, preferred_food_categories, verification_status, is_demo)
  VALUES
    (uuid_generate_v4(), v_ngo1_profile_id, 'Community Care Foundation', 'CCF-LHR-2020-001', 
     'Supporting underprivileged communities in Lahore with food and education programs',
     'Model Town, Block B', 'Lahore', 31.4825, 74.3239, 150, 
     '["cooked_meals", "bread", "rice"]'::jsonb, 'verified', true),
    (uuid_generate_v4(), v_ngo2_profile_id, 'Hope Welfare Network', 'HWN-LHR-2019-005', 
     'Providing meals and healthcare to families in need across Lahore',
     'Johar Town, Block H', 'Lahore', 31.4587, 74.2726, 100, 
     '["cooked_meals", "vegetables", "fruit"]'::jsonb, 'verified', true)
  RETURNING id INTO v_ngo1_profile_id, v_ngo2_profile_id;

  -- Get actual NGO profile IDs
  SELECT id INTO v_ngo1_profile_id FROM ngo_profiles WHERE user_id = '33333333-3333-3333-3333-333333333333';
  SELECT id INTO v_ngo2_profile_id FROM ngo_profiles WHERE user_id = '44444444-4444-4444-4444-444444444444';

  -- ============================================================
  -- VOLUNTEER_PROFILES
  -- ============================================================
  INSERT INTO volunteer_profiles (id, user_id, city, address, latitude, longitude, availability_status, transport_type)
  VALUES
    (uuid_generate_v4(), v_volunteer1_profile_id, 'Lahore', 'Faisal Town', 31.4316, 74.2763, 'available', 'motorcycle'),
    (uuid_generate_v4(), v_volunteer2_profile_id, 'Lahore', 'Wapda Town', 31.4280, 74.2578, 'available', 'car')
  RETURNING id INTO v_volunteer1_profile_id, v_volunteer2_profile_id;

  -- Get actual volunteer profile IDs
  SELECT id INTO v_volunteer1_profile_id FROM volunteer_profiles WHERE user_id = '55555555-5555-5555-5555-555555555555';
  SELECT id INTO v_volunteer2_profile_id FROM volunteer_profiles WHERE user_id = '66666666-6666-6666-6666-666666666666';

  -- ============================================================
  -- NGO_DEMANDS
  -- ============================================================
  INSERT INTO ngo_demands (id, ngo_id, food_category, requested_quantity, remaining_quantity, required_by, demand_status)
  VALUES
    (uuid_generate_v4(), v_ngo1_profile_id, 'cooked_meals', 100, 100, NOW() + INTERVAL '2 days', 'active'),
    (uuid_generate_v4(), v_ngo1_profile_id, 'bread', 200, 200, NOW() + INTERVAL '1 day', 'active'),
    (uuid_generate_v4(), v_ngo2_profile_id, 'cooked_meals', 80, 30, NOW() + INTERVAL '3 days', 'partially_fulfilled'),
    (uuid_generate_v4(), v_ngo2_profile_id, 'vegetables', 50, 50, NOW() + INTERVAL '2 days', 'active')
  RETURNING id INTO v_demand1_id, v_demand2_id, v_demand3_id, v_demand4_id;

  -- ============================================================
  -- DONATIONS — Hero Scenario Setup
  -- ============================================================
  
  -- Donation 1: The 120-meal hero scenario donation (partially allocated)
  INSERT INTO donations (id, donor_id, food_name, description, food_category, quantity, unit, 
                        preparation_time, pickup_deadline, storage_conditions, packaging_status,
                        pickup_address, city, latitude, longitude, status)
  VALUES
    (uuid_generate_v4(), v_donor1_profile_id, 'Wedding Biryani & Karahi', 
     'Surplus from a wedding event - fresh biryani, chicken karahi, naan, and raita',
     'cooked_meals', 120, 'meals',
     NOW() - INTERVAL '2 hours', NOW() + INTERVAL '4 hours',
     'Refrigerated', 'Sealed containers',
     'Royal Palm Golf & Country Club, Lahore Cantt', 'Lahore', 31.4653, 74.3815,
     'partially_allocated');

  v_donation1_id := (SELECT id FROM donations WHERE food_name = 'Wedding Biryani & Karahi');

  -- Donation 2: Available donation
  INSERT INTO donations (id, donor_id, food_name, description, food_category, quantity, unit,
                        preparation_time, pickup_deadline, storage_conditions, packaging_status,
                        pickup_address, city, latitude, longitude, status)
  VALUES
    (uuid_generate_v4(), v_donor2_profile_id, 'Fresh Bread & Pastries',
     'End of day surplus - various breads and pastries',
     'bread', 150, 'items',
     NOW() - INTERVAL '6 hours', NOW() + INTERVAL '12 hours',
     'Room temperature', 'Paper bags',
     'Main Market, DHA Phase 5', 'Lahore', 31.4697, 74.4057,
     'available');

  v_donation2_id := (SELECT id FROM donations WHERE food_name = 'Fresh Bread & Pastries');

  -- Donation 3: Completed donation
  INSERT INTO donations (id, donor_id, food_name, description, food_category, quantity, unit,
                        preparation_time, pickup_deadline, storage_conditions, packaging_status,
                        pickup_address, city, latitude, longitude, status)
  VALUES
    (uuid_generate_v4(), v_donor1_profile_id, 'Restaurant Surplus Meals',
     'Variety of cooked meals from lunch service',
     'cooked_meals', 50, 'meals',
     NOW() - INTERVAL '1 day', NOW() - INTERVAL '20 hours',
     'Refrigerated', 'Sealed containers',
     'MM Alam Road, Gulberg III', 'Lahore', 31.5204, 74.3587,
     'completed');

  v_donation3_id := (SELECT id FROM donations WHERE food_name = 'Restaurant Surplus Meals');

  -- Donation 4: In rescue
  INSERT INTO donations (id, donor_id, food_name, description, food_category, quantity, unit,
                        preparation_time, pickup_deadline, storage_conditions, packaging_status,
                        pickup_address, city, latitude, longitude, status)
  VALUES
    (uuid_generate_v4(), v_donor2_profile_id, 'Cake & Dessert Items',
     'Unsold cakes and desserts',
     'desserts', 40, 'items',
     NOW() - INTERVAL '8 hours', NOW() + INTERVAL '8 hours',
     'Refrigerated', 'Boxes',
     'Main Market, DHA Phase 5', 'Lahore', 31.4697, 74.4057,
     'in_rescue');

  v_donation4_id := (SELECT id FROM donations WHERE food_name = 'Cake & Dessert Items');

  -- Donation 5: Fully allocated
  INSERT INTO donations (id, donor_id, food_name, description, food_category, quantity, unit,
                        preparation_time, pickup_deadline, storage_conditions, packaging_status,
                        pickup_address, city, latitude, longitude, status)
  VALUES
    (uuid_generate_v4(), v_donor1_profile_id, 'Buffet Surplus',
     'Various items from buffet service',
     'cooked_meals', 60, 'meals',
     NOW() - INTERVAL '3 hours', NOW() + INTERVAL '5 hours',
     'Refrigerated', 'Sealed containers',
     'MM Alam Road, Gulberg III', 'Lahore', 31.5204, 74.3587,
     'fully_allocated');

  v_donation5_id := (SELECT id FROM donations WHERE food_name = 'Buffet Surplus');

  -- ============================================================
  -- MATCHES — Hero Scenario
  -- ============================================================
  
  -- Match 1: NGO 1 accepted 70 meals from the 120-meal donation
  INSERT INTO matches (id, donation_id, ngo_id, demand_id, allocated_quantity, matching_score, 
                      match_reason, status, accepted_at)
  VALUES
    (uuid_generate_v4(), v_donation1_id, v_ngo1_profile_id, v_demand1_id, 70, 0.92,
     '{"demandFit": "High demand match - NGO needs 100 meals", "capacity": "Sufficient receiving capacity", "pickup": "Pickup feasible within deadline"}'::jsonb,
     'accepted', NOW() - INTERVAL '30 minutes');

  v_match1_id := (SELECT id FROM matches WHERE donation_id = v_donation1_id AND ngo_id = v_ngo1_profile_id);

  -- Match 2: NGO 2 is suggested for remaining 50 meals (not yet accepted)
  INSERT INTO matches (id, donation_id, ngo_id, demand_id, allocated_quantity, matching_score,
                      match_reason, status)
  VALUES
    (uuid_generate_v4(), v_donation1_id, v_ngo2_profile_id, v_demand3_id, 50, 0.85,
     '{"demandFit": "Good demand match - NGO needs 30 more meals", "capacity": "Available capacity", "pickup": "Pickup feasible"}'::jsonb,
     'offered');

  v_match2_id := (SELECT id FROM matches WHERE donation_id = v_donation1_id AND ngo_id = v_ngo2_profile_id);

  -- Match 3: Completed match for donation 3
  INSERT INTO matches (id, donation_id, ngo_id, allocated_quantity, matching_score,
                      status, accepted_at)
  VALUES
    (uuid_generate_v4(), v_donation3_id, v_ngo2_profile_id, 50, 0.88,
     'delivered', NOW() - INTERVAL '22 hours');

  v_match3_id := (SELECT id FROM matches WHERE donation_id = v_donation3_id);

  -- ============================================================
  -- ASSIGNMENTS — Hero Scenario with Cancellation
  -- ============================================================
  
  -- Assignment 1: Volunteer 1 accepted, then cancelled (demonstrating reassignment scenario)
  INSERT INTO assignments (id, match_id, donation_id, volunteer_id, pickup_status, delivery_status,
                          assigned_at, accepted_at, cancellation_reason)
  VALUES
    (uuid_generate_v4(), v_match1_id, v_donation1_id, v_volunteer1_profile_id,
     'cancelled', 'pending',
     NOW() - INTERVAL '25 minutes', NOW() - INTERVAL '20 minutes',
     'Emergency - unable to complete pickup');

  v_assignment1_id := (SELECT id FROM assignments 
                       WHERE match_id = v_match1_id 
                       AND volunteer_id = v_volunteer1_profile_id);

  -- Assignment 2: Volunteer 2 reassigned (pending acceptance)
  INSERT INTO assignments (id, match_id, donation_id, volunteer_id, pickup_status, delivery_status,
                          assigned_at, reassigned_from)
  VALUES
    (uuid_generate_v4(), v_match1_id, v_donation1_id, v_volunteer2_profile_id,
     'pending', 'pending',
     NOW() - INTERVAL '5 minutes', v_assignment1_id);

  -- ============================================================
  -- RESCUE_EVENTS — Audit Trail
  -- ============================================================
  
  INSERT INTO rescue_events (donation_id, match_id, actor_id, event_type, description, metadata)
  VALUES
    -- Donation created
    (v_donation1_id, NULL, v_donor1_profile_id, 'donation_created',
     'New donation created: Wedding Biryani & Karahi - 120 meals',
     '{"quantity": 120, "category": "cooked_meals"}'::jsonb),
    
    -- Match accepted
    (v_donation1_id, v_match1_id, v_ngo1_profile_id, 'match_accepted',
     'Community Care Foundation accepted 70 meals',
     '{"allocated_quantity": 70, "remaining_quantity": 50}'::jsonb),
    
    -- Volunteer assigned
    (v_donation1_id, v_match1_id, v_volunteer1_profile_id, 'volunteer_assigned',
     'Volunteer Ahmed Khan assigned to pickup',
     '{"volunteer_name": "Ahmed Khan"}'::jsonb),
    
    -- Volunteer accepted
    (v_donation1_id, v_match1_id, v_volunteer1_profile_id, 'assignment_accepted',
     'Volunteer accepted pickup assignment',
     '{}'::jsonb),
    
    -- Volunteer cancelled
    (v_donation1_id, v_match1_id, v_volunteer1_profile_id, 'assignment_cancelled',
     'Volunteer cancelled pickup due to emergency',
     '{"reason": "Emergency - unable to complete pickup"}'::jsonb),
    
    -- Volunteer reassigned
    (v_donation1_id, v_match1_id, v_volunteer2_profile_id, 'volunteer_reassigned',
     'Assignment reassigned to Volunteer Fatima Ali',
     '{"previous_volunteer": "Ahmed Khan", "new_volunteer": "Fatima Ali"}'::jsonb);

  RAISE NOTICE 'Demo data seeded successfully!';
  RAISE NOTICE 'Hero scenario ready: 120-meal donation with 70 accepted by NGO1, 50 remaining for NGO2';
  RAISE NOTICE 'Volunteer 1 cancelled, Volunteer 2 awaiting acceptance';
  
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- Instructions
-- ============================================================
-- After creating user accounts via Supabase Auth dashboard:
-- 1. Update the UUID constants at the top of this file
-- 2. Run: SELECT seed_demo_data();
-- 
-- Demo accounts to create:
-- - donor1@foodrescue.demo (password: Demo@123) - role: donor
-- - donor2@foodrescue.demo (password: Demo@123) - role: donor
-- - ngo1@foodrescue.demo (password: Demo@123) - role: ngo
-- - ngo2@foodrescue.demo (password: Demo@123) - role: ngo
-- - volunteer1@foodrescue.demo (password: Demo@123) - role: volunteer
-- - volunteer2@foodrescue.demo (password: Demo@123) - role: volunteer
-- - admin@foodrescue.demo (password: Admin@123) - role: admin
-- ============================================================

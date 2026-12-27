
BEGIN;

SELECT extensions.plan(26);

-- =========================================================
-- 1. FIXTURES
-- =========================================================

-- Deterministic test identities. All changes are rolled back.
INSERT INTO auth.users (
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
)
VALUES
(
    'f1000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'rls-admin-a@tenantguard.test',
    '',
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"RLS Admin A"}'::jsonb,
    NOW(),
    NOW()
),
(
    'f1000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'rls-member-a@tenantguard.test',
    '',
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"RLS Member A"}'::jsonb,
    NOW(),
    NOW()
),
(
    'f1000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'rls-admin-b@tenantguard.test',
    '',
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"RLS Admin B"}'::jsonb,
    NOW(),
    NOW()
);

-- Organization creation automatically adds its creator as admin.
INSERT INTO public.organizations (id, name, slug, created_by)
VALUES
(
    'f2000000-0000-4000-8000-000000000001',
    'RLS Test Organization A',
    'rls-test-organization-a',
    'f1000000-0000-4000-8000-000000000001'
),
(
    'f2000000-0000-4000-8000-000000000002',
    'RLS Test Organization B',
    'rls-test-organization-b',
    'f1000000-0000-4000-8000-000000000003'
);

-- Add a regular member to Organization A.
INSERT INTO public.organization_members (
    organization_id,
    user_id,
    role
)
VALUES (
    'f2000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000002',
    'member'
);

-- One lead in each organization.
INSERT INTO public.leads (
    id,
    organization_id,
    name,
    email,
    created_by
)
VALUES
(
    'f3000000-0000-4000-8000-000000000001',
    'f2000000-0000-4000-8000-000000000001',
    'Organization A Lead',
    'lead-a@tenantguard.test',
    'f1000000-0000-4000-8000-000000000001'
),
(
    'f3000000-0000-4000-8000-000000000002',
    'f2000000-0000-4000-8000-000000000002',
    'Organization B Lead',
    'lead-b@tenantguard.test',
    'f1000000-0000-4000-8000-000000000003'
);

-- Private and organization-visible notes authored by Member A.
INSERT INTO public.lead_notes (
    id,
    organization_id,
    lead_id,
    content,
    visibility,
    created_by
)
VALUES
(
    'f4000000-0000-4000-8000-000000000001',
    'f2000000-0000-4000-8000-000000000001',
    'f3000000-0000-4000-8000-000000000001',
    'Private RLS test note',
    'private',
    'f1000000-0000-4000-8000-000000000002'
),
(
    'f4000000-0000-4000-8000-000000000002',
    'f2000000-0000-4000-8000-000000000001',
    'f3000000-0000-4000-8000-000000000001',
    'Organization-visible RLS test note',
    'organization',
    'f1000000-0000-4000-8000-000000000002'
);

-- Dedicated activity-log fixtures for organization isolation tests.
INSERT INTO public.activity_logs (
    id,
    organization_id,
    actor_id,
    action,
    entity_type
)
VALUES
(
    'f5000000-0000-4000-8000-000000000001',
    'f2000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000001',
    'rls_test_activity_a',
    'test'
),
(
    'f5000000-0000-4000-8000-000000000002',
    'f2000000-0000-4000-8000-000000000002',
    'f1000000-0000-4000-8000-000000000003',
    'rls_test_activity_b',
    'test'
);

-- Ensure both organizations have a subscription fixture.
-- Organization creation may already have created these rows.
INSERT INTO public.subscriptions (organization_id)
VALUES
    ('f2000000-0000-4000-8000-000000000001'),
    ('f2000000-0000-4000-8000-000000000002')
ON CONFLICT (organization_id) DO NOTHING;

-- =========================================================
-- 2. AUTHENTICATED USER: ORGANIZATION A ADMIN
-- =========================================================

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    'f1000000-0000-4000-8000-000000000001',
    TRUE
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated"}',
    TRUE
);

-- Leads: own organization is visible.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.leads
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000001'
    ),
    1::bigint,
    'Admin A can read leads in Organization A'
);

-- Leads: another organization is invisible.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.leads
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000002'
    ),
    0::bigint,
    'Admin A cannot read leads in Organization B'
);

-- Cross-organization INSERT must be rejected.
SELECT extensions.throws_ok(
    $$
        INSERT INTO public.leads (
            organization_id,
            name,
            email,
            created_by
        )
        VALUES (
            'f2000000-0000-4000-8000-000000000002',
            'Unauthorized Lead',
            'unauthorized@tenantguard.test',
            'f1000000-0000-4000-8000-000000000001'
        )
    $$,
    '42501'::char(5),
    NULL::text,
    'Admin A cannot insert a lead into Organization B'
);

-- Cross-organization UPDATE affects zero rows.
WITH changed AS (
    UPDATE public.leads
    SET name = 'Unauthorized Update'
    WHERE id = 'f3000000-0000-4000-8000-000000000002'
    RETURNING id
)
SELECT extensions.is(
    (SELECT COUNT(*) FROM changed),
    0::bigint,
    'Admin A cannot update a lead in Organization B'
);

-- Cross-organization DELETE affects zero rows.
WITH removed AS (
    DELETE FROM public.leads
    WHERE id = 'f3000000-0000-4000-8000-000000000002'
    RETURNING id
)
SELECT extensions.is(
    (SELECT COUNT(*) FROM removed),
    0::bigint,
    'Admin A cannot delete a lead in Organization B'
);

-- Memberships: own organization members are visible.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.organization_members
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000001'
    ),
    2::bigint,
    'Admin A can view Organization A memberships'
);

-- Memberships: other organization members are invisible.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.organization_members
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000002'
    ),
    0::bigint,
    'Admin A cannot view Organization B memberships'
);

-- Private note authored by Member A is hidden from Admin A.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.lead_notes
        WHERE id = 'f4000000-0000-4000-8000-000000000001'
    ),
    0::bigint,
    'Admin A cannot read another member private note'
);

-- Organization-visible note is available to Admin A.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.lead_notes
        WHERE id = 'f4000000-0000-4000-8000-000000000002'
    ),
    1::bigint,
    'Admin A can read an organization-visible note'
);

-- Admin A can read their own notifications.
SELECT extensions.ok(
    EXISTS (
        SELECT 1
        FROM public.notifications
        WHERE user_id = 'f1000000-0000-4000-8000-000000000001'
    ),
    'Admin A can read their own notifications'
);

-- Other users' notifications are hidden.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.notifications
        WHERE user_id = 'f1000000-0000-4000-8000-000000000002'
    ),
    0::bigint,
    'Admin A cannot read Member A notifications'
);

-- Updating another user's notification affects zero rows.
WITH changed AS (
    UPDATE public.notifications
    SET read_at = NOW()
    WHERE user_id = 'f1000000-0000-4000-8000-000000000002'
    RETURNING id
)
SELECT extensions.is(
    (SELECT COUNT(*) FROM changed),
    0::bigint,
    'Admin A cannot update Member A notifications'
);

-- =========================================================
-- 3. PROFILE PRIVACY
-- =========================================================

-- Admin A can read their own profile and their teammate's profile.
SELECT extensions.ok(
    (
        SELECT COUNT(*) = 2
        FROM public.profiles
        WHERE id IN (
            'f1000000-0000-4000-8000-000000000001',
            'f1000000-0000-4000-8000-000000000002'
        )
    ),
    'Admin A can read their own and their teammate profile'
);

-- Admin A cannot read an unrelated user's profile.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.profiles
        WHERE id = 'f1000000-0000-4000-8000-000000000003'
    ),
    0::bigint,
    'Admin A cannot read Admin B profile in another organization'
);

-- =========================================================
-- 4. ACTIVITY LOG ISOLATION
-- =========================================================

-- Admin A can read the activity log from Organization A.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.activity_logs
        WHERE id = 'f5000000-0000-4000-8000-000000000001'
    ),
    1::bigint,
    'Admin A can read Organization A activity logs'
);

-- Admin A cannot read the activity log from Organization B.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.activity_logs
        WHERE id = 'f5000000-0000-4000-8000-000000000002'
    ),
    0::bigint,
    'Admin A cannot read Organization B activity logs'
);

-- =========================================================
-- 5. SUBSCRIPTION AUTHORIZATION
-- =========================================================

-- Organization A admin can read its subscription.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.subscriptions
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000001'
    ),
    1::bigint,
    'Admin A can read Organization A subscription'
);

-- =========================================================
-- 6. SERVICE-MANAGED TABLE ACCESS
-- =========================================================

-- Authenticated users cannot read invitations.
SELECT extensions.throws_ok(
    $$
        SELECT id
        FROM public.invitations
    $$,
    '42501'::char(5),
    NULL::text,
    'Authenticated users cannot read invitation records'
);

-- Authenticated users cannot modify invitations.
SELECT extensions.throws_ok(
    $$
        UPDATE public.invitations
        SET status = status
    $$,
    '42501'::char(5),
    NULL::text,
    'Authenticated users cannot update invitation records'
);

-- Authenticated users cannot read Stripe webhook events.
SELECT extensions.throws_ok(
    $$
        SELECT id
        FROM public.stripe_webhook_events
    $$,
    '42501'::char(5),
    NULL::text,
    'Authenticated users cannot read Stripe webhook events'
);

-- Authenticated users cannot modify Stripe webhook events.
SELECT extensions.throws_ok(
    $$
        UPDATE public.stripe_webhook_events
        SET attempts = attempts
    $$,
    '42501'::char(5),
    NULL::text,
    'Authenticated users cannot update Stripe webhook events'
);

-- =========================================================
-- 7. AUTHENTICATED USER: ORGANIZATION A MEMBER
-- =========================================================

SELECT set_config(
    'request.jwt.claim.sub',
    'f1000000-0000-4000-8000-000000000002',
    TRUE
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"f1000000-0000-4000-8000-000000000002","role":"authenticated"}',
    TRUE
);

-- A member can read their own private note.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.lead_notes
        WHERE id = 'f4000000-0000-4000-8000-000000000001'
    ),
    1::bigint,
    'Member A can read their own private note'
);

-- A member can read leads in their organization.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.leads
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000001'
    ),
    1::bigint,
    'Member A can read Organization A leads'
);

-- A member cannot read another organization's leads.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.leads
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000002'
    ),
    0::bigint,
    'Member A cannot read Organization B leads'
);

-- A regular member cannot remove the organization admin.
WITH removed AS (
    DELETE FROM public.organization_members
    WHERE organization_id = 'f2000000-0000-4000-8000-000000000001'
      AND user_id = 'f1000000-0000-4000-8000-000000000001'
    RETURNING id
)
SELECT extensions.is(
    (SELECT COUNT(*) FROM removed),
    0::bigint,
    'Member A cannot remove the organization admin'
);

-- A regular member cannot read organization subscriptions.
SELECT extensions.is(
    (
        SELECT COUNT(*)
        FROM public.subscriptions
        WHERE organization_id = 'f2000000-0000-4000-8000-000000000001'
    ),
    0::bigint,
    'Member A cannot read Organization A subscription'
);

-- =========================================================
-- 8. FINISH AND ROLLBACK
-- =========================================================

SELECT * FROM extensions.finish(FALSE);

ROLLBACK;

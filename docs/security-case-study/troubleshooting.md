# Troubleshooting — Organization Creation and RLS

**Status:** INSERT issue resolved; SELECT behavior under investigation

## Description

During Supabase integration, authenticated users could successfully sign up and sign in but encountered an RLS error when creating an organization.

The original implementation used:

```ts
const { data, error } = await supabase
  .from("organizations")
  .insert({
    name: organizationName,
    slug: organizationSlug,
    description: organizationDescription || null,
    created_by: user.id,
  })
  .select("id, name, slug")
  .single();
```

The request failed with:

`42501 — new row violates row-level security policy for table "organizations"`

## Investigation

### 1. Authentication verification

Browser console logs confirmed:

- An authenticated user was available.
- `user.id` matched the inserted `created_by` value.
- An active Supabase session existed.
- The session user ID matched the authenticated user ID.

Authentication was therefore not the cause of the INSERT failure.

### 2. RLS policy verification

The local database contained the expected policies:

- Members can view their organizations.
- Authenticated users can create organizations.
- Admins can update organizations.
- Admins can delete organizations.

The INSERT policy was:

```sql
CREATE POLICY "Users can create organizations"
ON public.organizations
FOR INSERT
TO authenticated
WITH CHECK (created_by = (SELECT auth.uid()));
```

### 3. Table permission verification

The authenticated role had the required table permissions:

- SELECT
- INSERT
- UPDATE
- DELETE

No additional table permissions were granted to the authenticated role.

### 4. Isolating the INSERT operation

The `.select("id, name, slug").single()` portion was removed temporarily.

The application then successfully created organizations using INSERT without requesting the returned row.

This isolated the failure to the original INSERT-with-returning operation rather than the standalone INSERT.

## Root Cause Investigation

The original failure appears related to the interaction between PostgreSQL INSERT RETURNING and the organization's SELECT RLS policy.

The SELECT policy requires organization membership:

```sql
USING (public.is_org_member(id));
```

The organization creator's membership is inserted by an AFTER INSERT trigger.

The exact reason the original returning query failed has not yet been conclusively established.

## Remediation

The onboarding flow was updated to perform the INSERT without requesting the returned organization row.

The application now uses the submitted organization name to display the success message.

```ts
const { error: insertError } = await supabase
  .from("organizations")
  .insert({
    name: organizationName,
    slug: organizationSlug,
    description: organizationDescription || null,
    created_by: user.id,
  });
```

## Verification

Two organizations were successfully created in the local database.

The database query confirmed:

| Organization | Slug | Creator role |
|---|---|---|
| Tenantguard2 | tenantguard2 | admin |
| Tenantguard | tenantguard | admin |

Both organizations had:

- A valid organization ID.
- The authenticated user's ID in `created_by`.
- A matching `organization_members.user_id`.
- An automatically assigned `admin` role.

The automatic membership trigger is therefore working correctly.

## Final Result

- Authentication: verified.
- Organization INSERT: working.
- Organization creator membership: verified.
- Automatic administrator assignment: verified.
- Duplicate slug protection: verified.
- INSERT RETURNING / SELECT RLS behavior: requires further investigation.

**Environment:** Local Supabase database.

**Related findings:** Finding 001 — Excessive Table Permissions; Finding 002 — Excessive PostgreSQL Function Execution Permissions.
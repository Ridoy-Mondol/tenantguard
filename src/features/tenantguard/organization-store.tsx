"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type { Role } from "./types";

export interface OrganizationOption {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
}

interface OrganizationMembership {
  organization_id: string;
  role: string;
}

interface OrganizationContextValue {
  organizations: OrganizationOption[];
  currentOrganization: OrganizationOption | null;
  currentOrganizationId: string | null;
  currentRole: Role | null;
  loading: boolean;
  error: string | null;
  switchOrganization: (organizationId: string) => void;
  refreshOrganizations: () => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const requestIdRef = useRef(0);

  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshOrganizations = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    const isLatestRequest = () => requestId === requestIdRef.current;

    const clearOrganizationState = () => {
      if (!isLatestRequest()) return;

      window.localStorage.removeItem("tenantguard:active-organization-user");

      setOrganizations([]);
      setMemberships([]);
      setSelectedOrganizationId(null);
      setError(null);
    };

    setLoading(true);
    setError(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!isLatestRequest()) return;

      // No active session is an expected state after logout.
      if (!user && (!userError || userError.name === "AuthSessionMissingError")) {
        clearOrganizationState();
        return;
      }

      if (userError) throw userError;

      if (!user) {
        clearOrganizationState();
        return;
      }

      window.localStorage.setItem("tenantguard:active-organization-user", user.id);

      const { data: membershipData, error: membershipError } = await supabase
        .from("organization_members")
        .select("organization_id, role")
        .eq("user_id", user.id);

      if (membershipError) throw membershipError;
      if (!isLatestRequest()) return;

      const userMemberships = (membershipData ?? []) as OrganizationMembership[];

      setMemberships(userMemberships);

      const organizationIds = [
        ...new Set(userMemberships.map((membership) => membership.organization_id)),
      ];

      if (organizationIds.length === 0) {
        setOrganizations([]);
        setSelectedOrganizationId(null);

        window.localStorage.removeItem(`tenantguard:active-organization:${user.id}`);

        return;
      }

      const { data: organizationData, error: organizationError } = await supabase
        .from("organizations")
        .select("id, name, slug, description, logo_url")
        .in("id", organizationIds)
        .order("name");

      if (organizationError) throw organizationError;
      if (!isLatestRequest()) return;

      const availableOrganizations = (organizationData ?? []) as OrganizationOption[];

      setOrganizations(availableOrganizations);

      const storageKey = `tenantguard:active-organization:${user.id}`;
      const savedOrganizationId = window.localStorage.getItem(storageKey);

      const validSavedOrganization = availableOrganizations.some(
        (organization) => organization.id === savedOrganizationId,
      );

      const nextOrganizationId = validSavedOrganization
        ? savedOrganizationId
        : (availableOrganizations[0]?.id ?? null);

      setSelectedOrganizationId(nextOrganizationId);

      if (nextOrganizationId) {
        window.localStorage.setItem(storageKey, nextOrganizationId);
      } else {
        window.localStorage.removeItem(storageKey);
      }
    } catch (err) {
      if (!isLatestRequest()) return;

      console.error("Failed to load organizations:", err);

      setError("Unable to load your organizations. Please try again.");
      setOrganizations([]);
      setMemberships([]);
      setSelectedOrganizationId(null);
    } finally {
      if (isLatestRequest()) {
        setLoading(false);
      }
    }
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const load = () => {
      if (!active) return;
      void refreshOrganizations();
    };

    load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        load();
      }
    });

    return () => {
      active = false;
      requestIdRef.current += 1;
      subscription.unsubscribe();
    };
  }, [refreshOrganizations, supabase]);

  const currentOrganization = useMemo(
    () => organizations.find((organization) => organization.id === selectedOrganizationId) ?? null,
    [organizations, selectedOrganizationId],
  );

  const currentMembership = memberships.find(
    (membership) => membership.organization_id === selectedOrganizationId,
  );

  const currentRole: Role | null = currentMembership
    ? currentMembership.role.toLowerCase() === "admin"
      ? "Admin"
      : "Member"
    : null;

  const switchOrganization = useCallback(
    (organizationId: string) => {
      const organizationExists = organizations.some(
        (organization) => organization.id === organizationId,
      );

      if (!organizationExists) return;

      setSelectedOrganizationId(organizationId);

      const userId = window.localStorage.getItem("tenantguard:active-organization-user");

      if (userId) {
        window.localStorage.setItem(`tenantguard:active-organization:${userId}`, organizationId);
      }
    },
    [organizations],
  );

  const value: OrganizationContextValue = {
    organizations,
    currentOrganization,
    currentOrganizationId: currentOrganization?.id ?? null,
    currentRole,
    loading,
    error,
    switchOrganization,
    refreshOrganizations,
  };

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization() {
  const context = useContext(OrganizationContext);

  if (!context) {
    throw new Error("OrganizationProvider is required");
  }

  return context;
}

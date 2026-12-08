// src/api/demoRequestService.ts
import { createApiClient } from "../utils/apiClient";

// ── SchoolCategory — matches the C# enum on the BE ────────────────────────
// Using a const object instead of `enum` because the project's tsconfig has
// `erasableSyntaxOnly: true`, which forbids compiler-generated runtime code.
export const SchoolCategory = {
    Nursery: 1,
    NurseryAndPrimary: 2,
    NurseryPrimaryAndJuniorSecondary: 3,
    NurseryPrimaryAndBothSecondary: 4,
    Secondary: 5,
} as const;

export type SchoolCategory =
    (typeof SchoolCategory)[keyof typeof SchoolCategory];

/** Dropdown options for the demo-request form. */
export const SCHOOL_CATEGORY_OPTIONS: {
    value: SchoolCategory;
    label: string;
}[] = [
        { value: SchoolCategory.Nursery, label: "Nursery" },
        { value: SchoolCategory.NurseryAndPrimary, label: "Nursery and Primary" },
        {
            value: SchoolCategory.NurseryPrimaryAndJuniorSecondary,
            label: "Nursery, Primary and Junior Secondary",
        },
        {
            value: SchoolCategory.NurseryPrimaryAndBothSecondary,
            label: "Nursery, Primary, Junior and Senior Secondary",
        },
        {
            value: SchoolCategory.Secondary,
            label: "Junior and Senior Secondary",
        },
    ];

// ── Status — matches DemoRequestStatus on the BE ──────────────────────────
export type DemoRequestStatus = 0 | 1 | 2 | 3 | 4 | 5;

/** Response shape returned by GetDemoRequests. */
export interface DemoRequestRow {
    id: string;
    createdOn: string | null;
    schoolName: string;
    contactName: string;
    email: string;
    phone?: string | null;
    schoolCategory: SchoolCategory;
    schoolCategoryName: string;
    schoolSize: string;
    preferredTime?: string | null;
    message?: string | null;
    status: DemoRequestStatus;
    statusLabel: string;
    contactedOn?: string | null;
    adminNotes?: string | null;
}

/** Request body for CreateDemoRequest. */
export interface CreateDemoRequestPayload {
    schoolName: string;
    contactName: string;
    email: string;
    phone?: string;
    schoolCategory: SchoolCategory;
    schoolSize: string;
    preferredTime?: string;
    message?: string;
}

const BASE = "/v1/demo-requests";

/** Public — no auth. Uses fetch directly because the visitor isn't logged in. */
export async function submitDemoRequest(payload: CreateDemoRequestPayload) {
    const API_BASE_URL =
        (import.meta as any).env?.VITE_API_BASE_URL ?? "https://localhost:7029/api";

    const res = await fetch(`${API_BASE_URL}${BASE}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error((data && data.message) || `Failed to submit (${res.status})`);
    }
    return data as { message: string; id: string };
}

/**
 * Super-admin — paginated list.
 *
 * No account scope: the endpoint is global for super-admins. The caller may
 * still pass a token via the standard auth header (handled inside
 * createApiClient from the access token in localStorage); the account id
 * header is omitted automatically when `selectedAccount` is null.
 */
export async function fetchDemoRequests(params: {
    page: number;
    pageLength: number;
    status?: DemoRequestStatus;
}): Promise<{ items: DemoRequestRow[]; itemCount: number }> {
    const api = createApiClient();

    const qs = new URLSearchParams();
    qs.append("page", String(params.page));
    qs.append("pageLength", String(params.pageLength));
    if (params.status != null) qs.append("status", String(params.status));

    const response = await api.get(`${BASE}?${qs.toString()}`);
    return {
        items: response.items || [],
        itemCount: response.itemCount ?? 0,
    };
}

/** Super-admin — update the status of a demo request. */
export async function updateDemoRequestStatus(
    id: string,
    status: DemoRequestStatus,
    adminNotes?: string
) {
    const api = createApiClient();

    return api.put(`${BASE}/${id}/status`, {
        status,
        adminNotes: adminNotes ?? null,
    });
}
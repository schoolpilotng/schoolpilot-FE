// src/routes/protected-route.tsx
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context';
import paths from './paths';
import {
    getFirstRouteForRole,
    roleHasAccessToPath,
} from '../utils/roleNavigation';
import { UserRoles } from "../enums/user-roles";

interface ProtectedRouteProps {
    children: React.ReactNode;
    requireAccountSelection?: boolean;
    allowedRoles?: string[];
}

export const ProtectedRoute = ({
    children,
    requireAccountSelection = true,
    allowedRoles,
}: ProtectedRouteProps) => {
    const {
        isAuthenticated,
        selectedAccount,
        role,
        mustChangePassword,
    } = useAuth();
    const location = useLocation();

    const isSuperAdminUser = role === UserRoles.SUPER_ADMIN;
    const isLogoutPage = location.pathname === paths.logout;
    const isLoginPage = location.pathname === paths.login;
    const isLoginSuccessPage = location.pathname === '/authentication/welcome';
    const isAccountSelectionRoute = location.pathname === paths.home;
    const isSuperAdminRoute = location.pathname.startsWith('/app/super-admin');

    // ── Always allow logout ─────────────────────────────────
    if (isLogoutPage) return <>{children}</>;

    // ── Login page: bounce to welcome if already authenticated ──
    if (isLoginPage && isAuthenticated) {
        return <Navigate to="/authentication/welcome" replace />;
    }

    // ── Unauthenticated → login ─────────────────────────────
    if (!isAuthenticated && !isLoginPage && !isLoginSuccessPage) {
        return <Navigate to={paths.login} state={{ from: location }} replace />;
    }

    // ── Force password change ───────────────────────────────
    // If the token carries must_change_password: true, the ONLY
    // authenticated page the user can reach is the login-success
    // page (where the modal lives). Everything else bounces there.
    if (
        isAuthenticated &&
        mustChangePassword &&
        !isLoginPage &&
        !isLoginSuccessPage &&
        !isLogoutPage
    ) {
        return <Navigate to="/authentication/welcome" replace />;
    }

    // ── Super admin: bypass account-selection ────────────────
    if (isAuthenticated && isSuperAdminUser) {
        if (isAccountSelectionRoute) {
            return <Navigate to="/app/super-admin/dashboard" replace />;
        }

        if (
            location.pathname.startsWith('/app') &&
            !isSuperAdminRoute &&
            !isLoginSuccessPage
        ) {
            return <Navigate to="/app/super-admin/dashboard" replace />;
        }

        return <>{children}</>;
    }

    // ── Non-super-admin flows ────────────────────────────────
    if (requireAccountSelection && !selectedAccount) {
        return <Navigate to={paths.home} replace />;
    }

    if (isAuthenticated && selectedAccount && isAccountSelectionRoute) {
        return <Navigate to={getFirstRouteForRole(role)} replace />;
    }

    if (
        isAuthenticated &&
        selectedAccount &&
        requireAccountSelection &&
        !isLoginSuccessPage &&
        !isAccountSelectionRoute
    ) {
        if (allowedRoles && allowedRoles.length > 0) {
            if (!role || !allowedRoles.includes(role)) {
                return <Navigate to={getFirstRouteForRole(role)} replace />;
            }
        } else {
            if (!roleHasAccessToPath(role, location.pathname)) {
                return <Navigate to={getFirstRouteForRole(role)} replace />;
            }
        }
    }

    return <>{children}</>;
};

export const PublicRoute = ({ children }: { children: React.ReactNode }) => {
    const { isAuthenticated } = useAuth();
    const location = useLocation();

    if (isAuthenticated) {
        return (
            <Navigate
                to={location.state?.from?.pathname || paths.home}
                replace
            />
        );
    }

    return <>{children}</>;
};
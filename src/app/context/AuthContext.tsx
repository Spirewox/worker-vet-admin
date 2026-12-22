
import React, { createContext, useContext} from 'react';
import type { ReactNode } from 'react';
import { useWhoAmI } from '../hooks/useQueries';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { axiosPost } from '../lib/api';
import type { AdminLevel } from '../lib/adminLevel';

export interface AuthContextType {
  user: IUser | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
  error: boolean;
  isRefetching: boolean;
  isAuthenticated: boolean;
  refetch: () => void;
}

export type ValidUserRole = "candidate" | "admin";

export type ValidUserStatus = "active" | "inactive";

export interface IUser {
  _id : string
  full_name: string;
  email: string;
  phone: string;
  role: ValidUserRole;
  cv ?: {
    filename: string;
    url: string;
  } | null;
  status ?: ValidUserStatus
  /** What an admin may do. An admin from before levels existed has none, and is an owner. */
  admin_level ?: AdminLevel | null
  target_department ?: string
    
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const cache = useQueryClient();

  const {
    data: user,
    isLoading,
    isRefetching,
    isError,
    refetch
  } = useWhoAmI();

  const login = async () => {
    await refetch();
  };

  const logout = async () => {
    // Admin-app logout only: a candidate session in the same browser stays.
    await axiosPost("auth/admin/logout", {}, true);
    // Nothing of this person is left for the next one who signs in here.
    await cache.cancelQueries();
    cache.setQueryData(["whoami"], null);
    navigate("/admin/login");
    cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "whoami" });
  };

  // Who is signed in is asked again on each return to the tab. Only the first
  // answer is waited for: waiting again would take the page, and what is typed, away.
  const loading = isLoading || (isRefetching && !user);

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        login,
        logout,
        loading,
        error: isError,
        isRefetching,
        isAuthenticated: !!user,
        refetch
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

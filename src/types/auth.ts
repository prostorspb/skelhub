/**
 * Authentication Types
 * Types for Supabase Auth integration
 */

import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

// ============================================
// User Types
// ============================================

export interface User {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface UserProfile {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// Auth State
// ============================================

export interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
}

export type AuthProvider = 'email' | 'google';

// ============================================
// User Projects (from SKELCAD Engine)
// ============================================

export interface UserProject {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  nodeCount: number;
  edgeCount: number;
  previewUrl?: string;
}

// ============================================
// Supabase Database Types
// ============================================

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string | null;
          avatar_url?: string | null;
          updated_at?: string;
        };
      };
      favorite_profiles: {
        Row: {
          id: string;
          user_id: string;
          profile_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          profile_id: string;
          created_at?: string;
        };
        Update: never;
      };
    };
  };
}

// ============================================
// Helper Functions
// ============================================

/**
 * Convert Supabase user to our User type
 */
export function mapSupabaseUser(supabaseUser: SupabaseUser): User {
  return {
    id: supabaseUser.id,
    email: supabaseUser.email || '',
    displayName: supabaseUser.user_metadata?.full_name ||
                 supabaseUser.user_metadata?.name ||
                 null,
    avatarUrl: supabaseUser.user_metadata?.avatar_url ||
               supabaseUser.user_metadata?.picture ||
               null,
  };
}

/**
 * Generate avatar URL from email (using DiceBear)
 */
export function generateAvatarUrl(seed: string): string {
  return `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(seed)}`;
}

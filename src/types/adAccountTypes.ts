/**
 * Type definitions for Facebook Ad Accounts
 */

import type { FacebookPage } from './facebookPageTypes';
import type { InstagramProfile } from './instagramProfileTypes';

// Basic Ad Account information returned from Facebook API
export interface FacebookAdAccount {
  name: string;
  account_id: string;
  account_status: number;
  currency: string;
  business_country_code?: string;
  timezone_name?: string;
  disable_reason?: number;
  business?: {
    id: string;
  };
}

// Database stored ad account
export interface StoredAdAccount {
  id: string;
  user_id: string;
  ad_account_id: string;
  ad_account_name: string;
  status: AdAccountStatus;
  currency: string;
  country_code?: string | null;
  is_available: boolean;
  created_at: string;
  refreshed_at: string;
  business_owner_id?: string | null;
  accessible_via_business_managers: string[];
  facebook_pages?: FacebookPage[] | null;
  instagram_pages?: InstagramProfile[] | null;
  deleted_at?: string | null;
}

// Response from Facebook Ad Accounts API
export interface FacebookAdAccountsResponse {
  data: FacebookAdAccount[];
  paging?: {
    cursors: {
      before: string;
      after: string;
    };
    next?: string;
  };
}

// Enum for account status
export enum AdAccountStatus {
  ACTIVE = 1,
  DISABLED = 2,
  UNSETTLED = 3,
  PENDING_REVIEW = 7,
  PENDING_CLOSURE = 8,
  CLOSED = 9,
  PENDING = 100,
  TEMPORARILY_UNAVAILABLE = 101,
}

// Ad Account Store State
export interface AdAccountState {
  adAccounts: StoredAdAccount[];
  isLoading: boolean;
  error: string | null;
  selectedAccountId: string | null;
  lastRefresh: number | null;
}

// Ad Account Store Actions
export interface AdAccountActions {
  setAdAccounts: (accounts: StoredAdAccount[]) => void;
  setSelectedAccount: (accountId: string | null) => void;
  fetchAdAccounts: () => Promise<void>;
  syncAdAccounts: () => Promise<void>;
}

export type AdAccountStore = AdAccountState & AdAccountActions;


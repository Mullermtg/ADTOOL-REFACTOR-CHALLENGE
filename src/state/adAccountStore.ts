/**
 * Ad Account Store (Near-exact copy with mocked external dependencies)
 * Manages global state for Facebook ad accounts using Zustand
 * 
 * This file is intentionally complex and messy to demonstrate the real production code
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { 
  StoredAdAccount
} from '../types/adAccountTypes';
import type { FacebookPage } from '../types/facebookPageTypes';
import type { InstagramProfile } from '../types/instagramProfileTypes';
import { fetchPromotePagesForAccount } from '../services/FBSingleAccountService';
import { getMockUser, getMockAccessToken } from '../lib/mockSupabase';
import { MOCK_BM_ID_1 } from '../mock-api/mockData';

const REFRESH_THRESHOLD = 60 * 60 * 1000; // 60 minutes

// 🔒 LOCK: Prevent concurrent syncs
let isSyncInProgress = false;

// --- UTILITY FUNCTIONS FOR ITEM SELECTION MODAL ---

// Type for pages that may have manual connection flag
type PageWithManualFlag = (FacebookPage | InstagramProfile) & { manual_connected?: boolean };

// 🐛 PROBLEM: This merge function tries to be smart but creates bugs!
// It's called from multiple places with different data sources
// Intelligent merge function for combining API pages with manually connected pages
const mergePages = <T extends PageWithManualFlag>(existing: T[], apiPages: T[]): T[] => {
  const apiPageIds = new Set(apiPages.map(p => p.id));
  
  // Process manual pages: keep those not in API, normalize those found in API
  const manualPages = existing
    .filter(p => p.manual_connected)
    .map(p => apiPageIds.has(p.id) ? { ...p, manual_connected: undefined } : p);
  
  // 🐛 PROBLEM: This doesn't properly handle duplicates from DIFFERENT endpoints!
  // If /me/accounts gave us pages, then promote_pages gives us SAME pages, we get duplicates
  // Combine API pages + processed manual pages, dedupe by ID
  return [...apiPages, ...manualPages.filter(p => !apiPageIds.has(p.id))];
};

// Helper function to check if loaded accounts seem to have asset data
const accountsHaveAssetData = (accounts: StoredAdAccount[]): boolean => {
  if (!accounts || accounts.length === 0) return false;
  return accounts.some(acc => 
    acc.facebook_pages !== undefined || 
    acc.instagram_pages !== undefined
  );
};

// Define the store type
interface FullAdAccountStore {
  // State
  adAccounts: StoredAdAccount[];
  isLoading: boolean;
  error: string | null;
  selectedAccountId: string | null;
  lastRefresh: number | null;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  isHeavySync: boolean;
  isPagesLoading: boolean;
  pagesError: string | null;
  pageLastFetched: Record<string, number>;
  
  currentBusinessManager: {
    id: string;
    name: string;
    profile_picture_uri?: string;
    optimized_image_url?: string;
  } | null;
  
  // Actions
  setAdAccounts: (accounts: StoredAdAccount[]) => void;
  setSelectedAccount: (accountId: string | null) => void;
  fetchAdAccounts: (force?: boolean) => Promise<void>;
  syncAdAccounts: () => Promise<void>;
  backgroundSyncAdAccounts: () => Promise<void>;
  fetchSocialPagesForSelectedAccount: (force?: boolean, overrideId?: string) => Promise<void>;
  refreshSocialPagesForSelectedAccount: (overrideId?: string) => Promise<void>;
  fetchCurrentBusinessManager: () => Promise<void>;
  forceRefreshData: () => Promise<void>;
  invalidateCache: () => void;
  initAdAccountStore: () => (() => void) | undefined;
}

// Mock auth store for standalone operation
const mockAuthStore = {
  getState: () => ({ user: getMockUser(), isLoading: false })
};

export const useAdAccountStore = create<FullAdAccountStore>()(
  persist(
    (set, get) => ({
      // Initial State
      adAccounts: [],
      isLoading: false,
      error: null,
      selectedAccountId: null,
      lastRefresh: null,
      isInitialLoading: false,
      isRefreshing: false,
      isHeavySync: false,
      isPagesLoading: false,
      pagesError: null,
      pageLastFetched: {},
      currentBusinessManager: null,

      // Actions
      setAdAccounts: (accounts) => {
        const { selectedAccountId } = get();
        const { currentBusinessManager } = get();
        const currentBMId = currentBusinessManager?.id;
        
        // Update availability flags based on current business manager
        const updatedAccounts = accounts.map(acc => ({
          ...acc,
          is_available: currentBMId ? acc.accessible_via_business_managers?.includes(currentBMId) || false : true
        }));
        
        if (selectedAccountId) {
          const selectedAccount = updatedAccounts.find(acc => acc.ad_account_id === selectedAccountId);
          if (!selectedAccount || !selectedAccount.is_available) {
            set({ 
              adAccounts: updatedAccounts, 
              selectedAccountId: null,
            });
            return;
          }
        }
        
        set({ adAccounts: updatedAccounts });
      },
      
      fetchCurrentBusinessManager: async () => {
        // Mock implementation
        set({ 
          currentBusinessManager: {
            id: MOCK_BM_ID_1,
            name: 'Demo Business Manager'
          }
        });
      },
      
      setSelectedAccount: (accountId) => {
        const currentlySelected = get().selectedAccountId;
        if (accountId === currentlySelected) return;
        
        set({ 
          selectedAccountId: accountId,
          isPagesLoading: false,
          pagesError: null,
        });

        if (accountId) {
          // 🐛 PROBLEM: This triggers ANOTHER pages fetch!
          get().fetchSocialPagesForSelectedAccount();
        }
      },

      fetchAdAccounts: async (force = false) => { 
        // Force refresh: clear cache and fetch fresh data
        if (force) {
          console.log('🔄 Force refresh: clearing cache and fetching fresh data');
          set({ 
            adAccounts: [], 
            lastRefresh: null, 
            selectedAccountId: null,
            pageLastFetched: {}
          });
          await get().syncAdAccounts();
          return;
        }

        const { lastRefresh, adAccounts } = get();
        const isTimestampFresh = lastRefresh && Date.now() - lastRefresh < REFRESH_THRESHOLD;
        const isDataCompleteAndFresh = isTimestampFresh && accountsHaveAssetData(adAccounts);
        
        if (isDataCompleteAndFresh) {
          console.log('✅ Data is fresh, skipping fetch');
          return; 
        }

        // 🚀 SMART DB LOADING: If store is empty, load DB data first for immediate UI
        if (adAccounts.length === 0) {
          const user = mockAuthStore.getState().user;
          if (user) {
            try {
              const { fetchStoredAdAccounts } = await import('../services/facebookAdAccountService');
              const storedAccounts = await fetchStoredAdAccounts(user.id);
              
              if (storedAccounts.length > 0) {
                console.log('🚀 Loaded DB data first for immediate UI');
                get().setAdAccounts(storedAccounts);
                
                // 🧠 SMART REFRESH: Check if any account data is stale before API sync
                const oldestRefresh = Math.min(...storedAccounts.map(acc => new Date(acc.refreshed_at).getTime()));
                const isAnyDataStale = Date.now() - oldestRefresh > REFRESH_THRESHOLD;
                
                if (!isAnyDataStale) {
                  console.log('🚀 DB data is fresh, skipping API sync');
                  return;
                }
                console.log('🚀 DB data is stale, proceeding with API sync');
              }
            } catch (error) {
              console.warn('Failed to load stored accounts:', error);
            }
          }
        }
        
        await get().syncAdAccounts(); 
      },

      syncAdAccounts: async () => {
        // 🔒 LOCK: Prevent concurrent syncs
        if (isSyncInProgress) {
          console.log('🔒 Main sync already in progress, skipping this request.');
          return;
        }
        isSyncInProgress = true;

        try {
          const { user, isLoading: isAuthLoading } = mockAuthStore.getState();
          
          if (isAuthLoading) {
            console.log('⏳ Store: Waiting for auth initialization, skipping sync');
            return;
          }
          
          if (!user) {
            const errorMsg = 'User not authenticated';
            set({ error: errorMsg, isLoading: false, isInitialLoading: false, isRefreshing: false, isHeavySync: false });
            return;
          }
          
          // 🏢 SMART BM SWITCHING: Check for existing data for current business manager
          const currentBMId = get().currentBusinessManager?.id;
          
          if (currentBMId) {
            try {
              const { fetchStoredAdAccounts } = await import('../services/facebookAdAccountService');
              const storedAccounts = await fetchStoredAdAccounts(user.id);
              const bmAccounts = storedAccounts.filter(acc => 
                acc.accessible_via_business_managers?.includes(currentBMId)
              );
              
              if (bmAccounts.length > 0) {
                // 🚀 INSTANT UI: Show data immediately
                get().setAdAccounts(storedAccounts);
                
                // Check if we need background refresh
                const oldestRefresh = Math.min(...bmAccounts.map(acc => new Date(acc.refreshed_at).getTime()));
                const isBMDataStale = Date.now() - oldestRefresh > REFRESH_THRESHOLD;
                
                if (!isBMDataStale) {
                  set({ isLoading: false, isInitialLoading: false, isRefreshing: false, error: null, lastRefresh: Date.now() });
                  return;
                }
                
                set({ isRefreshing: true, error: null, isLoading: false, isInitialLoading: false });
                get().backgroundSyncAdAccounts();
                return;
              } else {
                console.log(`🏢 No existing accounts for BM ${currentBMId}, will show loading state`);
                set({ isInitialLoading: true, isLoading: true, error: null });
              }
            } catch (dbError) {
              console.warn('🏢 Failed to check BM accounts in DB, proceeding with normal flow:', dbError);
              const hasExistingAccounts = get().adAccounts.length > 0;
              if (hasExistingAccounts) {
                set({ isRefreshing: true, error: null });
              } else {
                set({ isInitialLoading: true, isLoading: true, error: null });
              }
            }
          } else {
            const hasExistingAccounts = get().adAccounts.length > 0;
            if (hasExistingAccounts) {
              set({ isRefreshing: true, error: null });
            } else {
              set({ isInitialLoading: true, isLoading: true, error: null });
            }
          }
        
          const accessToken = getMockAccessToken();
          
          // Get current business manager
          const currentBM = get().currentBusinessManager;
          if (!currentBM?.id) {
            await get().fetchCurrentBusinessManager();
            const updatedBM = get().currentBusinessManager;
            if (!updatedBM?.id) {
              throw new Error('No Business Manager selected');
            }
          }

          const businessManagerId = get().currentBusinessManager?.id;
          if (!businessManagerId) {
            throw new Error('Business Manager ID not available');
          }
          
          const { fetchAdAccountsOnly } = await import('../services/facebookAdAccountService');
          const accounts = await fetchAdAccountsOnly(user.id, accessToken, businessManagerId);
          
          get().setAdAccounts(accounts);
          set({ 
            isLoading: false,
            isInitialLoading: false,
            isRefreshing: false,
            isHeavySync: false,
            lastRefresh: Date.now(),
            error: null 
          });
            
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to sync ad accounts';
          console.log('🚨 Store Error Set:', { 
            source: 'syncAdAccounts-catch', 
            error: errorMessage, 
            hasExistingData: get().adAccounts.length > 0
          });
          set({ 
            error: errorMessage, 
            isLoading: false,
            isInitialLoading: false,
            isRefreshing: false,
            isHeavySync: false
          });
        } finally {
          isSyncInProgress = false;
        }
      },

      backgroundSyncAdAccounts: async () => {
        try {
          const user = mockAuthStore.getState().user;
          if (!user) {
            console.error('🏢 Background sync skipped: User not authenticated');
            set({ isRefreshing: false, error: 'User not authenticated' });
            return;
          }

          const accessToken = getMockAccessToken();
          
          const currentBM = get().currentBusinessManager;
          if (!currentBM?.id) {
            await get().fetchCurrentBusinessManager();
            const updatedBM = get().currentBusinessManager;
            if (!updatedBM?.id) {
              throw new Error('No Business Manager selected');
            }
          }

          const businessManagerId = get().currentBusinessManager?.id;
          if (!businessManagerId) {
            throw new Error('Business Manager ID not available');
          }
          
          const { fetchAdAccountsOnly } = await import('../services/facebookAdAccountService');
          const accounts = await fetchAdAccountsOnly(user.id, accessToken, businessManagerId);
          
          get().setAdAccounts(accounts);
          set({ 
            isLoading: false,
            isInitialLoading: false,
            isRefreshing: false,
            lastRefresh: Date.now(),
            error: null 
          });
            
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Background sync failed';
          set({ 
            error: errorMessage, 
            isLoading: false,
            isInitialLoading: false,
            isRefreshing: false
          });
        }
      },

      // 🐛 PROBLEM: THIS IS WHERE THE DUPLICATE FETCHING HAPPENS!
      // This function is called when user selects an account
      // But pages were ALREADY fetched in fetchAdAccounts via /me/accounts
      // Now we fetch AGAIN via promote_pages, creating duplicates!
      fetchSocialPagesForSelectedAccount: async (force = false, overrideId?: string) => {
        const id = overrideId || get().selectedAccountId;
        if (!id) return;
        
        // Check cache
        const last = get().pageLastFetched[id] || 0;
        const thirtyMin = 30 * 60 * 1000;
        if (!force && Date.now() - last < thirtyMin) {
          console.log(`🕒 Pages fetch skipped (cache fresh)`, { accountId: id, lastFetchedMsAgo: Date.now() - last });
          return;
        }

        set({ isPagesLoading: true, pagesError: null });
        
        try {
          // 🐛 THIS IS THE CORE PROBLEM!
          // fetchPromotePagesForAccount uses /promote_pages endpoint
          // But /me/accounts was already called in syncAdAccounts!
          // Result: Same pages from 2 different endpoints = DUPLICATES
          console.log(`🔄 Fetching pages for account ${id} via promote_pages endpoint...`);
          const { pages, instagramProfiles } = await fetchPromotePagesForAccount(id);
          
          console.log(`📊 Fetched ${pages.length} FB pages and ${instagramProfiles.length} IG profiles`);
          
          const state = get();
          const existingAccount = state.adAccounts.find(a => a.ad_account_id === id);
          const existingFB = existingAccount?.facebook_pages || [];
          const existingIG = existingAccount?.instagram_pages || [];
          
          // 🐛 PROBLEM: mergePages tries to combine, but doesn't properly deduplicate!
          // If page_001 came from /me/accounts, and now comes from promote_pages,
          // we might end up with it twice or in inconsistent state
          const authoritativeFB = mergePages(existingFB, pages);
          const authoritativeIG = mergePages(existingIG, instagramProfiles);

          console.log(`📊 After merge: ${authoritativeFB.length} FB pages, ${authoritativeIG.length} IG profiles`);

          set(current => ({
            adAccounts: current.adAccounts.map(a => 
              a.ad_account_id === id 
                ? { ...a, facebook_pages: authoritativeFB, instagram_pages: authoritativeIG }
                : a
            ),
            pageLastFetched: { ...(current.pageLastFetched || {}), [id]: Date.now() },
            isPagesLoading: false
          }));
        } catch (err) {
          console.error(`Store FB/IG pages fetch error for ${id}:`, err);
          set(current => ({
            pagesError: err instanceof Error ? err.message : String(err),
            pageLastFetched: { ...(current.pageLastFetched || {}), [id]: Date.now() },
            isPagesLoading: false
          }));
        }
      },

      refreshSocialPagesForSelectedAccount: async (overrideId?: string) => {
        await get().fetchSocialPagesForSelectedAccount(true, overrideId);
      },

      forceRefreshData: async () => {
        const accountId = get().selectedAccountId;
        set({ isRefreshing: true, error: null }); 
        
        try {
          await get().backgroundSyncAdAccounts(); 
          
          if (accountId) {
            await get().fetchSocialPagesForSelectedAccount(true);
          }
        } catch (error) {
          console.error("Error during force refresh:", error);
          set({ error: error instanceof Error ? error.message : 'Force refresh failed' });
        } finally {
          set({ isLoading: false, isInitialLoading: false, isRefreshing: false, isPagesLoading: false }); 
        }
      },

      initAdAccountStore: () => {
        // Fetch business manager on init
        get().fetchCurrentBusinessManager();
        
        return () => {
          // Cleanup if needed
        };
      },

      invalidateCache: () => {
        console.log('🗑️ Cache invalidated');
        set({
          adAccounts: [],
          selectedAccountId: null,
          lastRefresh: null,
          isLoading: false,
          isInitialLoading: false,
          isRefreshing: false,
          isPagesLoading: false,
          error: null,
        });
      },
    }),
    {
      name: 'ad-accounts-storage', 
      partialize: (state) => ({ 
        adAccounts: state.adAccounts,
        lastRefresh: state.lastRefresh,
        selectedAccountId: state.selectedAccountId,
      }) 
    }
  )
);

// Utility hooks
export const useAvailableAdAccounts = () => 
  useAdAccountStore(state => state.adAccounts.filter(account => account.is_available));

export const useCurrentBusinessManager = () => 
  useAdAccountStore(state => state.currentBusinessManager);

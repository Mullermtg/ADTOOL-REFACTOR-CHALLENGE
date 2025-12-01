/**
 * Manual Connect Pages Utilities (Near-exact copy with mocked dependencies)
 * This file handles manually connecting/disconnecting Facebook and Instagram pages to ad accounts
 * 
 * 🐛 PROBLEM: This adds ANOTHER layer of complexity to page management!
 * - Uses a DIFFERENT fetching strategy (excludeBusiness=true)
 * - Fetches from BOTH /me/accounts AND Business Managers directly
 * - Has separate image processing logic
 * - Creates pages with manual_connected flag that need special handling
 */

import { SocialMediaAssetsService } from './pagesService';
import type { FacebookPage } from '../types/facebookPageTypes';
import type { InstagramProfile } from '../types/instagramProfileTypes';
import type { StoredAdAccount } from '../types/adAccountTypes';
import { mockSupabaseClient } from '../lib/mockSupabase';

export interface FetchPagesResult {
  facebookPages: (FacebookPage & { isConnected: boolean })[];
  instagramProfiles: (InstagramProfile & { isConnected: boolean })[];
  error: string | null;
}

/**
 * 🐛 PROBLEM: Yet ANOTHER way to fetch pages!
 * This uses excludeBusiness=true to get ALL pages without business filtering
 * ALSO fetches Instagram accounts directly from ALL Business Managers
 * 
 * So now we have THREE ways pages can enter the system:
 * 1. /me/accounts (in facebookAdAccountService)
 * 2. /promote_pages (in FBSingleAccountService) 
 * 3. This manual fetch with excludeBusiness=true + BM Instagram fetch
 */
export const fetchAllAccessiblePages = async (selectedAccount?: StoredAdAccount): Promise<FetchPagesResult> => {
  try {
    const socialMediaService = new SocialMediaAssetsService();
    
    // 1. Fetch page-based social media assets with excludeBusiness=true
    //    🐛 Different from the other fetches which use default excludeBusiness=false!
    const result = await socialMediaService.getAllSocialMediaPages(undefined, false, true);
    
    if (!result.success) {
      return {
        facebookPages: [],
        instagramProfiles: [],
        error: 'Failed to fetch pages'
      };
    }
    
    const pageFacebookPages = result.data?.facebookPages || [];
    const pageInstagramProfiles = result.data?.instagramProfiles || [];
    
    // 2. 🐛 ALSO fetch Instagram from Business Managers directly
    //    This is ANOTHER source of Instagram profiles!
    let bmInstagramProfiles: InstagramProfile[] = [];
    
    try {
      if (!selectedAccount) {
        console.log('⏭️ No ad account selected, skipping BM Instagram fetch');
      } else {
        // Build set of relevant BM IDs for this ad account
        const relevantBmIds = new Set<string>();
        if (selectedAccount.business_owner_id) relevantBmIds.add(selectedAccount.business_owner_id);
        selectedAccount.accessible_via_business_managers?.forEach(id => relevantBmIds.add(id));
        
        if (relevantBmIds.size === 0) {
          console.log('⏭️ No BMs associated with this ad account, skipping BM Instagram fetch');
        } else {
          // In mock version, skip the complex BM fetching
          console.log(`🔍 Would fetch Instagram from BMs: ${Array.from(relevantBmIds).join(', ')}`);
          bmInstagramProfiles = []; // Mock: skip BM fetch
        }
      }
    } catch (bmError) {
      console.warn('⚠️ BM Instagram fetch failed, continuing with page-based only:', bmError);
    }
    
    // 3. Merge Instagram profiles (page-linked takes precedence)
    const mergedInstagramProfiles = mergeInstagramProfiles(pageInstagramProfiles, bmInstagramProfiles);
    
    console.log(`📊 Total: ${mergedInstagramProfiles.length} Instagram (${pageInstagramProfiles.length} from pages + ${bmInstagramProfiles.length} from BM)`);
    
    return {
      facebookPages: addConnectionStatus(pageFacebookPages, 'facebook', selectedAccount),
      instagramProfiles: addConnectionStatus(mergedInstagramProfiles, 'instagram', selectedAccount),
      error: null
    };
  } catch (err) {
    console.error('Error fetching pages:', err);
    return {
      facebookPages: [],
      instagramProfiles: [],
      error: 'Error fetching pages'
    };
  }
};

/**
 * Merges Instagram profiles from page-based and BM-direct sources
 * Page-linked profiles take precedence (preserve connectedFacebookPage data)
 */
const mergeInstagramProfiles = (
  pageLinked: InstagramProfile[],
  bmDirect: InstagramProfile[]
): InstagramProfile[] => {
  const profileMap = new Map<string, InstagramProfile>();
  
  // Add page-linked first (they have connectedFacebookPage data)
  pageLinked.forEach(profile => profileMap.set(profile.id, profile));
  
  // Add BM direct only if not already present
  bmDirect.forEach(profile => {
    if (!profileMap.has(profile.id)) {
      profileMap.set(profile.id, profile);
    }
  });
  
  return Array.from(profileMap.values());
};

/**
 * Filters pages based on search term
 * Searches both name and ID fields
 */
export const filterPagesBySearch = <T extends { name: string; id: string }>(
  pages: T[],
  searchTerm: string
): T[] => {
  if (!searchTerm) return pages;
  
  const lowerSearchTerm = searchTerm.toLowerCase();
  return pages.filter(page => 
    page.name.toLowerCase().includes(lowerSearchTerm) ||
    page.id.toLowerCase().includes(lowerSearchTerm)
  );
};

/**
 * Gets the appropriate pages array based on type
 */
export const getPagesByType = (
  type: 'facebook' | 'instagram',
  facebookPages: (FacebookPage & { isConnected: boolean })[],
  instagramProfiles: (InstagramProfile & { isConnected: boolean })[]
): ((FacebookPage | InstagramProfile) & { isConnected: boolean })[] => {
  return type === 'facebook' ? facebookPages : instagramProfiles;
};

/**
 * Adds connection status to pages by checking against ad account's stored pages
 */
const addConnectionStatus = <T extends { id: string }>(
  pages: T[],
  type: 'facebook' | 'instagram',
  selectedAccount: StoredAdAccount | undefined
): (T & { isConnected: boolean })[] => {
  const connectedPages = type === 'facebook' 
    ? selectedAccount?.facebook_pages 
    : selectedAccount?.instagram_pages;
  
  return pages.map(page => ({
    ...page,
    isConnected: !!connectedPages?.some((p: FacebookPage | InstagramProfile) => p.id === page.id)
  }));
};

/**
 * 🐛 Manual page connection logic
 * Adds page to ad_accounts table with manual_connected flag and updates store
 * 
 * PROBLEM: This creates pages with special `manual_connected` flag
 * that needs to be preserved during merges, adding more complexity!
 */
export const connectPageToAdAccount = async (
  pageId: string,
  adAccountId: string,
  pageType: 'facebook' | 'instagram',
  pageData: FacebookPage | InstagramProfile
): Promise<{ success: boolean; error?: string }> => {
  try {
    const pageWithManualFlag = {
      ...pageData,
      manual_connected: true
    };
    
    // Mock DB update
    const column = pageType === 'facebook' ? 'facebook_pages' : 'instagram_pages';
    
    // Fetch existing account
    const { data: existingAccount } = await mockSupabaseClient
      .from('ad_accounts')
      .select('*')
      .eq('ad_account_id', adAccountId)
      .single();
    
    if (!existingAccount) {
      return { success: false, error: 'Account not found' };
    }
    
    // Get existing pages
    const existingPages = (existingAccount[column] as Array<FacebookPage | InstagramProfile>) || [];
    
    // Add or update page with manual flag
    const updatedPages = [...existingPages.filter(p => p.id !== pageId), pageWithManualFlag];
    
    // Update in DB
    await mockSupabaseClient
      .from('ad_accounts')
      .update({ [column]: updatedPages })
      .eq('ad_account_id', adAccountId);
    
    console.log(`✅ Manually connected ${pageType} page ${pageId} to account ${adAccountId}`);
    
    return { success: true };
  } catch (err) {
    console.error('Error connecting page:', err);
    return { 
      success: false, 
      error: err instanceof Error ? err.message : 'Failed to connect page' 
    };
  }
};

/**
 * Disconnects a manually connected page from an ad account
 * Removes the page entirely if it was manual, or just removes manual flag if API-sourced
 */
export const disconnectPageFromAdAccount = async (
  pageId: string,
  adAccountId: string,
  pageType: 'facebook' | 'instagram'
): Promise<{ success: boolean; error?: string }> => {
  try {
    const column = pageType === 'facebook' ? 'facebook_pages' : 'instagram_pages';
    
    // Fetch existing account
    const { data: existingAccount } = await mockSupabaseClient
      .from('ad_accounts')
      .select('*')
      .eq('ad_account_id', adAccountId)
      .single();
    
    if (!existingAccount) {
      return { success: false, error: 'Account not found' };
    }
    
    // Get existing pages
    const existingPages = (existingAccount[column] as Array<(FacebookPage | InstagramProfile) & { manual_connected?: boolean }>) || [];
    
    // Remove page or clear manual flag
    const updatedPages = existingPages
      .map(p => {
        if (p.id !== pageId) return p;
        // If it was manual_connected, remove it entirely
        if (p.manual_connected) return null;
        // Otherwise keep it but mark as not manual
        return { ...p, manual_connected: false };
      })
      .filter(p => p !== null);
    
    // Update in DB
    await mockSupabaseClient
      .from('ad_accounts')
      .update({ [column]: updatedPages })
      .eq('ad_account_id', adAccountId);
    
    console.log(`✅ Disconnected ${pageType} page ${pageId} from account ${adAccountId}`);
    
    return { success: true };
  } catch (err) {
    console.error('Error disconnecting page:', err);
    return { 
      success: false, 
      error: err instanceof Error ? err.message : 'Failed to disconnect page' 
    };
  }
};

/**
 * Gets the display name for a page/profile
 */
export const getPageDisplayName = (page: FacebookPage | InstagramProfile): string => {
  if ('username' in page) {
    return `@${page.username}`;
  }
  return page.name;
};

/**
 * Gets the profile image URL for a page/profile
 */
export const getPageImageUrl = (page: FacebookPage | InstagramProfile): string | undefined => {
  if ('picture' in page && page.picture && typeof page.picture === 'object' && 'data' in page.picture) {
    return (page.picture.data as { url?: string })?.url;
  }
  if ('profile_picture_url' in page) {
    return page.profile_picture_url as string | undefined;
  }
  return undefined;
};


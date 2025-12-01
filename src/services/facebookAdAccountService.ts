/**
 * Facebook Ad Account Service (Simplified but realistic)
 * Shows the fragmented fetching logic
 */

import { mockSupabaseClient } from '../lib/mockSupabase';
import type {
  FacebookAdAccount,
  StoredAdAccount,
  AdAccountStatus
} from '../types/adAccountTypes';
import type { FacebookPage } from '../types/facebookPageTypes';
import type { InstagramProfile } from '../types/instagramProfileTypes';
import { SocialMediaAssetsService } from './pagesService';

/**
 * Fetches ad accounts from Facebook API
 */
export const fetchAdAccounts = async (accessToken: string, businessId: string): Promise<FacebookAdAccount[]> => {
  if (!businessId) {
    console.error('Business ID is required');
    throw new Error('Business ID not provided');
  }
  
  const fields = 'name,account_id,account_status,currency,business_country_code,timezone_name,business{id}';
  const limit = 2000;
  const baseUrl = `https://graph.facebook.com/v23.0/${businessId}`;

  const ownedUrl = `${baseUrl}/owned_ad_accounts?fields=${fields}&limit=${limit}&access_token=${accessToken}`;
  const clientUrl = `${baseUrl}/client_ad_accounts?fields=${fields}&limit=${limit}&access_token=${accessToken}`;

  try {
    const [ownedResult, clientResult] = await Promise.allSettled([
      fetch(ownedUrl).then(res => res.json()),
      fetch(clientUrl).then(res => res.json())
    ]);

    const allAccounts: FacebookAdAccount[] = [];
    const accountIds = new Set<string>();

    if (ownedResult.status === 'fulfilled') {
      const ownedData = ownedResult.value;
      if (ownedData && 'data' in ownedData && Array.isArray(ownedData.data)) {
        ownedData.data.forEach((account: FacebookAdAccount) => {
          if (!accountIds.has(account.account_id)) {
            allAccounts.push(account);
            accountIds.add(account.account_id);
          }
        });
      }
    }

    if (clientResult.status === 'fulfilled') {
      const clientData = clientResult.value;
      if (clientData && 'data' in clientData && Array.isArray(clientData.data)) {
        clientData.data.forEach((account: FacebookAdAccount) => {
          if (!accountIds.has(account.account_id)) {
            allAccounts.push(account);
            accountIds.add(account.account_id);
          }
        });
      }
    }
    
    return allAccounts;

  } catch (error) {
    console.error(`Error fetching ad accounts for BM ${businessId}:`, error);
    throw error;
  }
};

/**
 * Fetches stored ad accounts from database
 */
export const fetchStoredAdAccounts = async (userId: string): Promise<StoredAdAccount[]> => {
  const supabase = mockSupabaseClient;
  
  const result = await supabase
    .from('ad_accounts')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (result.error) throw new Error('Failed to fetch stored accounts');
  const data = result.data;
  return data as StoredAdAccount[];
};

/**
 * THE PROBLEM: This function fetches pages via SocialMediaAssetsService (/me/accounts)
 * But pages are ALSO fetched via FBSingleAccountService (promote_pages)
 * Creating DUPLICATES and INCONSISTENCY
 */
export const syncAdAccountsForBusinessManager = async (
  userId: string,
  accessToken: string,
  businessId: string
): Promise<StoredAdAccount[]> => {
  
  const supabase = mockSupabaseClient;
  const socialMediaService = new SocialMediaAssetsService();

  // 1. Fetch ad accounts for this Business Manager
  const fbAccounts = await fetchAdAccounts(accessToken, businessId);

  // 2. 🐛 PROBLEM: Fetch ALL pages via /me/accounts
  // This is ONE source of pages (but not the only one!)
  const assetsResult = await socialMediaService.getAllSocialMediaPages(undefined, true);
    
  const allPages = assetsResult.data?.facebookPages || [];
  const allInstagramProfiles = assetsResult.data?.instagramProfiles || [];

  // 3. Match pages to accounts via Business Manager ID
  const upsertPromises = fbAccounts.map(async (fbAccount) => {
    const adAccountBusinessId = fbAccount.business?.id;
    
    // 🐛 PROBLEM: Only matches pages that have business.id
    // Pages without business.id are LOST
    const mappedPages: FacebookPage[] = adAccountBusinessId
      ? allPages.filter(page => page.business?.id === adAccountBusinessId)
      : [];
    
    const mappedInstagramProfiles: InstagramProfile[] = adAccountBusinessId
      ? allInstagramProfiles.filter(profile => {
          const connectedPage = allPages.find(page => page.id === profile.connectedFacebookPage?.id);
          return connectedPage?.business?.id === adAccountBusinessId;
        })
      : [];
    
    const accountDataForDb = {
      user_id: userId,
      ad_account_id: fbAccount.account_id,
      ad_account_name: fbAccount.name,
      status: fbAccount.account_status as AdAccountStatus,
      currency: fbAccount.currency,
      country_code: fbAccount.business_country_code,
      business_owner_id: adAccountBusinessId || null,
      accessible_via_business_managers: [businessId],
      facebook_pages: mappedPages,
      instagram_pages: mappedInstagramProfiles,
      refreshed_at: new Date().toISOString(),
      is_available: true,
      created_at: new Date().toISOString()
    };

    await supabase
      .from('ad_accounts')
      .upsert(accountDataForDb, { 
        onConflict: 'user_id,ad_account_id',
        ignoreDuplicates: false 
      });
  });

  await Promise.allSettled(upsertPromises);

  // Return final accounts
  return await fetchStoredAdAccounts(userId);
};

/**
 * Lightweight sync - demonstrates the mess
 */
export const fetchAdAccountsOnly = async (
  userId: string,
  accessToken: string,
  businessId: string
): Promise<StoredAdAccount[]> => {
  // This is basically the same as syncAdAccountsForBusinessManager
  // but with even MORE duplication
  return await syncAdAccountsForBusinessManager(userId, accessToken, businessId);
};


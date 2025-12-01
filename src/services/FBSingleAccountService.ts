/**
 * FB Single Account Service (EXACT COPY with mock API)
 * Fetches promote pages for a specific ad account
 */

import { getMockAccessToken } from '../mock-api/mockFacebookApi';
import type { FacebookPage } from '../types/facebookPageTypes';
import type { InstagramProfile } from '../types/instagramProfileTypes';

interface RawPromotePage {
  id: string;
  name: string;
  category?: string;
  picture?: { data: { url: string } };
  is_published?: boolean;
  fan_count?: number;
  followers_count?: number;
  access_token?: string;
  parent_page?: { id: string };
  location?: { city?: string };
  store_location_descriptor?: string;
  instagram_business_account?: {
    id: string;
    username: string;
    name?: string;
    profile_picture_url?: string;
    followers_count?: number;
    follows_count?: number;
  };
  instagram_accounts?: {
    data: Array<{
      id: string;
      username: string;
      name?: string;
      profile_picture_url?: string;
      followers_count?: number;
      follows_count?: number;
    }>;
  };
}

export async function fetchPromotePagesForAccount(adAccountId: string): Promise<{ pages: FacebookPage[]; instagramProfiles: InstagramProfile[] }> {
  try {
    const accessToken = getMockAccessToken();
    const fields = 'id,name,picture.width(256).height(256),category,is_published,fan_count,followers_count,access_token,parent_page{id},location{city},store_location_descriptor,instagram_business_account{id,username,name,profile_picture_url,followers_count,follows_count}';
    const url = `https://graph.facebook.com/v23.0/act_${adAccountId}/promote_pages?fields=${fields}&limit=500`;
    const res = await fetch(`${url}&access_token=${accessToken}`);
    
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`promote_pages failed (${adAccountId}): ${err}`);
    }
    
    const data: { data?: RawPromotePage[] } = await res.json();
    const raw = data.data || [];
    
    // Phase 2 (fallback): For pages without IG via user token, try with their page token
    const pagesWithoutIG = raw.filter(p => !p.instagram_business_account && p.access_token);
    
    if (pagesWithoutIG.length > 0) {
      const igFields = 'instagram_business_account{id,username,name,profile_picture_url,followers_count,follows_count},instagram_accounts{id,username,name,profile_picture_url,followers_count,follows_count}';
      await Promise.all(pagesWithoutIG.map(async (page) => {
        try {
          const endpoint = `https://graph.facebook.com/v23.0/${page.id}?fields=${igFields}&access_token=${page.access_token}`;
          const resp = await fetch(endpoint);
          const json = await resp.json();
          
          if (resp.ok && json) {
            if (json.instagram_business_account) {
              page.instagram_business_account = json.instagram_business_account;
            } else if (json.instagram_accounts?.data?.length > 0) {
              page.instagram_business_account = json.instagram_accounts.data[0];
            }
          }
        } catch (e) {
          console.error(`Failed to fetch IG for page ${page.id}:`, e);
        }
      }));
    }
    
    const pages: FacebookPage[] = raw.map((p) => ({
      id: p.id,
      name: p.parent_page && p.store_location_descriptor ? `${p.name} (${p.store_location_descriptor})` : p.name,
      category: p.category || '',
      picture: p.picture,
      category_list: [],
      tasks: [],
      verification_status: '',
      fan_count: p.fan_count || 0,
      followers_count: p.followers_count || 0,
      is_published: p.is_published !== undefined ? p.is_published : true,
      business: undefined,
      access_token: p.access_token,
    }));

    const instagramProfiles: InstagramProfile[] = raw
      .filter((p) => !!p.instagram_business_account)
      .map((p) => ({
        id: p.instagram_business_account!.id,
        username: p.instagram_business_account!.username,
        name: p.instagram_business_account!.name || p.instagram_business_account!.username,
        profilePictureUrl: p.instagram_business_account!.profile_picture_url || '',
        isVerified: false,
        followersCount: p.instagram_business_account!.followers_count || 0,
        followsCount: p.instagram_business_account!.follows_count || 0,
        connectedFacebookPage: { id: p.id, name: p.name || 'Unknown Page' },
      }));

    return { pages, instagramProfiles };
    
  } catch (error) {
    console.error('❌ Error in fetchPromotePagesForAccount:', {
      adAccountId,
      error: error instanceof Error ? error.message : error,
      stack: error instanceof Error ? error.stack : undefined
    });
    throw error;
  }
}


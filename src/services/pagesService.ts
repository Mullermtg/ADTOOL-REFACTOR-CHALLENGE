/**
 * Unified Pages Service (EXACT COPY with mock API)
 * Fetches both Facebook Pages and Instagram Profiles in a single API call
 */

import { getMockAccessToken } from '../mock-api/mockFacebookApi';
import type { FacebookPage } from '../types/facebookPageTypes';
import type { InstagramProfile } from '../types/instagramProfileTypes';

export interface SocialMediaAssets {
  facebookPages: FacebookPage[];
  instagramProfiles: InstagramProfile[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface RawPageResponse {
  id: string;
  name: string;
  picture?: {
    data: {
      url: string;
    };
  };
  category?: string;
  is_published?: boolean;
  fan_count?: number;
  followers_count?: number;
  business?: {
    id: string;
  };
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
}

export class SocialMediaAssetsService {
  /**
   * Maps raw API response to FacebookPage format
   */
  private mapToFacebookPage(rawPage: RawPageResponse): FacebookPage {
    return {
      id: rawPage.id,
      name: rawPage.parent_page && rawPage.store_location_descriptor 
        ? `${rawPage.name} (${rawPage.store_location_descriptor})` 
        : rawPage.name,
      category: rawPage.category || '',
      picture: rawPage.picture,
      category_list: [],
      tasks: [],
      verification_status: '',
      fan_count: rawPage.fan_count || 0,
      followers_count: rawPage.followers_count || 0,
      is_published: rawPage.is_published !== undefined ? rawPage.is_published : true,
      business: rawPage.business,
      access_token: rawPage.access_token
    };
  }

  /**
   * Maps raw API response to InstagramProfile format
   */
  private mapToInstagramProfile(rawPage: RawPageResponse): InstagramProfile | null {
    if (!rawPage.instagram_business_account) return null;

    const ig = rawPage.instagram_business_account;
    
    return {
      id: ig.id,
      username: ig.username,
      name: ig.name || ig.username,
      profilePictureUrl: ig.profile_picture_url || '',
      isVerified: false,
      followersCount: ig.followers_count || 0,
      followsCount: ig.follows_count || 0,
      connectedFacebookPage: {
        id: rawPage.id,
        name: rawPage.name || 'Unknown Page'
      }
    };
  }

  /**
   * Fetches both Facebook Pages and Instagram Profiles in a single API call
   * @param businessId Optional Business Manager ID to filter results
   * @param processImages Whether to download and store images (ignored in mock)
   * @param excludeBusiness Whether to exclude business{id} from fields
   */
  async getAllSocialMediaPages(
    businessId?: string, 
    processImages: boolean = true,
    excludeBusiness: boolean = false
  ): Promise<ApiResponse<SocialMediaAssets>> {
    try {
      const accessToken = getMockAccessToken();
      
      const baseFields = 'id,name,picture.width(256).height(256),category,is_published,fan_count,followers_count,access_token,parent_page{id},location{city},store_location_descriptor,instagram_business_account{id,username,name,profile_picture_url,followers_count,follows_count}';
      const businessFields = excludeBusiness ? '' : ',business{id}';
      const fields = `${baseFields}${businessFields}`;
      const endpoint = `https://graph.facebook.com/v23.0/me/accounts?fields=${fields}&limit=500&access_token=${accessToken}`;
      
      const response = await fetch(endpoint);
      
      if (!response.ok) {
        return {
          success: false,
          error: 'Failed to fetch social media assets'
        };
      }
      
      const result = await response.json();
      
      if (!result.data || result.data.length === 0) {
        return {
          success: true,
          data: {
            facebookPages: [],
            instagramProfiles: []
          }
        };
      }

      // Filter by business ID if provided
      let filteredPages = result.data;
      if (businessId && !excludeBusiness) {
        filteredPages = result.data.filter((page: RawPageResponse) => 
          page.business?.id === businessId
        );
      }

      // Process Facebook Pages
      const facebookPages = filteredPages.map((page: RawPageResponse) => 
        this.mapToFacebookPage(page)
      );

      // Process Instagram Profiles
      const instagramProfiles = filteredPages
        .map((page: RawPageResponse) => this.mapToInstagramProfile(page))
        .filter((profile: InstagramProfile | null): profile is InstagramProfile => profile !== null);

      return {
        success: true,
        data: {
          facebookPages,
          instagramProfiles
        }
      };
      
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch social media assets'
      };
    }
  }
}


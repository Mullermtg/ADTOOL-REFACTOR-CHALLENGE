/**
 * Types for Instagram Profiles 
 */

// Raw Instagram profile data from the API
export interface RawInstagramProfile {
  id: string;
  username: string;
  name?: string;
  profile_picture_url?: string;
  ig_id?: string;
  is_verified?: boolean;
  followers_count?: number;
  follows_count?: number;
  connected_facebook_page?: {
    id: string;
    name: string;
  };
}

// Interface for Page structure from /me/accounts call
export interface PageWithBusinessAndInstagram {
  id: string;
  name?: string;
  business?: {
    id: string;
  };
  instagram_business_account?: RawInstagramProfile; 
}

// Standardized InstagramProfile type used within our app
export interface InstagramProfile {
  id: string;
  username: string;
  name: string;
  profilePictureUrl: string;
  isVerified: boolean;
  followersCount?: number;
  followsCount?: number;
  connectedFacebookPage?: {
    id: string;
    name: string;
  };
  manual_connected?: boolean;
}

// Standard Instagram API Paging structure
export interface InstagramPagingInfo {
  cursors?: {
    before: string;
    after: string;
  };
  next?: string;
}

export interface InstagramProfileApiResponse {
  data: InstagramProfile[];
  paging?: InstagramPagingInfo;
}

// Generic API response type
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}


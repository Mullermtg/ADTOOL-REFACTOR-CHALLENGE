/**
 * Types for Facebook Pages
 */

// Raw page data from the API - fields can vary depending on the endpoint
export interface RawFacebookPage {
  id: string;
  name: string;
  category?: string;
  access_token?: string;
  picture?: {
    data: {
      url: string;
    };
  };
  is_published?: boolean;
  fan_count?: number;
  followers_count?: number;
}

// Business owner info structure used when filtering pages
export interface BusinessOwner {
  id: string;
}

// Extends RawFacebookPage to include the optional business owner
export interface PageWithOwner extends RawFacebookPage {
  business?: BusinessOwner;
}

// Standardized FacebookPage type used within our app
export interface FacebookPage {
  id: string;
  name: string;
  category: string;
  category_list: Array<{ id: string; name: string }>;
  tasks: string[];
  verification_status: string;
  fan_count: number;
  followers_count: number;
  is_published: boolean;
  picture?: { data: { url: string } };
  business?: { id: string };
  isPromotable?: boolean;
  access_token?: string;
  manual_connected?: boolean;
}

export interface PromotedObjectResponse {
  data: Array<{
    page_id: string;
  }>;
  paging?: {
    cursors: {
      before: string;
      after: string;
    };
  };
}

// Standard Facebook API Paging structure
export interface FacebookPagingInfo {
  cursors?: {
    before: string;
    after: string;
  };
  next?: string;
  previous?: string;
}

export interface FacebookPageApiResponse {
  data: FacebookPage[];
  paging?: FacebookPagingInfo;
}

// Raw API response type
export interface RawFacebookPageApiResponse {
  data: RawFacebookPage[];
  paging?: FacebookPagingInfo;
}

// Generic API response type
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}


/**
 * Mock Facebook API
 * Replaces real Facebook API calls with mock data
 */

import {
  mockAdAccounts,
  mockMeAccountsPages,
  mockPromotePagesAccount1,
  mockPromotePagesAccount2,
  mockPromotePagesAccount3,
  mockPromotePagesAccount4,
  mockPageIGFallback,
} from './mockData';

// Track API calls for debugging
let apiCallCount = 0;
const apiCallLog: Array<{ url: string; timestamp: number }> = [];

export const getApiCallCount = () => apiCallCount;
export const getApiCallLog = () => apiCallLog;
export const resetApiCallCount = () => {
  apiCallCount = 0;
  apiCallLog.length = 0;
};

/**
 * Mock fetch implementation
 * Intercepts Facebook API calls and returns mock data
 */
export const mockFetch = async (url: string, options?: RequestInit): Promise<Response> => {
  apiCallCount++;
  apiCallLog.push({ url, timestamp: Date.now() });
  
  console.log(`[Mock API Call #${apiCallCount}]`, url);
  
  // Parse URL to determine which endpoint
  const urlObj = new URL(url);
  const pathname = urlObj.pathname;
  
  // Endpoint 1: /me/accounts
  if (pathname.includes('/me/accounts')) {
    return new Response(JSON.stringify({
      data: mockMeAccountsPages
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
  // Endpoint 2: /act_{id}/promote_pages
  if (pathname.includes('/promote_pages')) {
    const accountIdMatch = pathname.match(/act_(\d+)/);
    const accountId = accountIdMatch ? accountIdMatch[1] : null;
    
    let promotePages: unknown[] = [];
    
    switch (accountId) {
      case '111222333':
        promotePages = mockPromotePagesAccount1;
        break;
      case '444555666':
        promotePages = mockPromotePagesAccount2;
        break;
      case '777888999':
        promotePages = mockPromotePagesAccount3;
        break;
      case '101112131':
        promotePages = mockPromotePagesAccount4;
        break;
    }
    
    return new Response(JSON.stringify({
      data: promotePages
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
  // Endpoint 3: /{page_id}?fields=instagram_business_account
  if (pathname.match(/^\/v\d+\.\d+\/page_\d+$/) && urlObj.searchParams.has('fields')) {
    const pageId = pathname.split('/').pop();
    if (pageId && pageId in mockPageIGFallback) {
      return new Response(JSON.stringify(
        mockPageIGFallback[pageId as keyof typeof mockPageIGFallback]
      ), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Page has no IG account
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
  // Endpoint: Business Manager owned/client ad accounts
  // All 4 accounts are under the single BM
  if (pathname.includes('/owned_ad_accounts') || pathname.includes('/client_ad_accounts')) {
    return new Response(JSON.stringify({
      data: mockAdAccounts
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
  // Unknown endpoint
  console.warn('[Mock API] Unknown endpoint:', url);
  return new Response(JSON.stringify({
    error: { message: `Mock API: Unknown endpoint ${pathname}` }
  }), {
    status: 404,
    headers: { 'Content-Type': 'application/json' }
  });
};

/**
 * Install mock fetch globally
 * Call this at app startup to replace real fetch
 */
export const installMockFetch = () => {
  if (typeof window !== 'undefined') {
    const originalFetch = window.fetch;
    
    window.fetch = ((url: string | URL | Request, options?: RequestInit) => {
      const urlString = typeof url === 'string' ? url : url.toString();
      
      // Only mock Facebook API calls
      if (urlString.includes('graph.facebook.com')) {
        return mockFetch(urlString, options);
      }
      
      // Pass through other requests
      return originalFetch(url, options);
    }) as typeof fetch;
    
    console.log('[Mock API] Installed - Facebook API calls will be mocked');
  }
};

// Export access token helper
export const getMockAccessToken = () => 'mock_facebook_access_token_12345';

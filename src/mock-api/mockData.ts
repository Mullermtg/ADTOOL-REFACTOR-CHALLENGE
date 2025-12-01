/**
 * Mock Facebook API Data with Edge Cases
 * Demonstrates the problems with current implementation
 */
import type { FacebookAdAccount } from '../types/adAccountTypes';

// Single Business Manager ID - all accounts are under this one BM
export const MOCK_BM_ID_1 = 'bm_123456';

// Mock Ad Accounts (4 total, all under the same BM)
// 🐛 PROBLEM: ~50% of ad accounts are MISSING the business.id due to permission issues!
export const mockAdAccounts: FacebookAdAccount[] = [
  {
    name: 'Coca Cola Ad Account',
    account_id: '111222333',
    account_status: 1,
    currency: 'USD',
    business_country_code: 'US',
    timezone_name: 'America/New_York',
    business: { id: MOCK_BM_ID_1 } // ✅ Has business.id
  },
  {
    name: 'Nike Ad Account',
    account_id: '444555666',
    account_status: 1,
    currency: 'USD',
    business_country_code: 'US',
    timezone_name: 'America/Los_Angeles',
    // ❌ NO business.id - permission restriction!
  },
  {
    name: 'Apple Ad Account',
    account_id: '777888999',
    account_status: 1,
    currency: 'USD',
    business_country_code: 'US',
    timezone_name: 'America/Los_Angeles',
    business: { id: MOCK_BM_ID_1 } // ✅ Has business.id
  },
  {
    name: 'Tesla Ad Account',
    account_id: '101112131',
    account_status: 1,
    currency: 'USD',
    business_country_code: 'US',
    timezone_name: 'America/Los_Angeles',
    // ❌ NO business.id - permission restriction!
  }
];

// ============================================================================
// SOURCE 1: /me/accounts endpoint
// Returns ALL pages user has access to (all have business.id)
// ============================================================================
export const mockMeAccountsPages = [
  // ===== COCA COLA PAGES (3 total) =====
  {
    id: 'page_001',
    name: 'Coca Cola US',
    category: 'Beverage Company',
    picture: { data: { url: 'https://via.placeholder.com/256/ED1C16/fff?text=CC' } },
    is_published: true,
    fan_count: 109000000,
    followers_count: 108500000,
    access_token: 'mock_token_page_001',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_001',
      username: 'cocacola',
      name: 'Coca-Cola',
      profile_picture_url: 'https://via.placeholder.com/256/ED1C16/fff?text=CC',
      followers_count: 2900000,
      follows_count: 50
    }
  },
  {
    id: 'page_002',
    name: 'Coca Cola Denmark',
    category: 'Beverage Company',
    picture: { data: { url: 'https://via.placeholder.com/256/ED1C16/fff?text=DK' } },
    is_published: true,
    fan_count: 450000,
    followers_count: 448000,
    access_token: 'mock_token_page_002',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_002',
      username: 'cocacoladenmark',
      name: 'Coca-Cola Denmark',
      profile_picture_url: 'https://via.placeholder.com/256/ED1C16/fff?text=DK',
      followers_count: 85000,
      follows_count: 120
    }
  },
  {
    id: 'page_010',
    name: 'Coca Cola Zero',
    category: 'Beverage Company',
    picture: { data: { url: 'https://via.placeholder.com/256/000000/fff?text=CZ' } },
    is_published: true,
    fan_count: 2100000,
    followers_count: 2050000,
    access_token: 'mock_token_page_010',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_010',
      username: 'cocacolazero',
      name: 'Coca-Cola Zero',
      profile_picture_url: 'https://via.placeholder.com/256/000000/fff?text=CZ',
      followers_count: 320000,
      follows_count: 45
    }
  },

  // ===== NIKE PAGES (3 total) =====
  {
    id: 'page_003',
    name: 'Nike',
    category: 'Sports & Recreation',
    picture: { data: { url: 'https://via.placeholder.com/256/111111/fff?text=NK' } },
    is_published: true,
    fan_count: 35000000,
    followers_count: 34800000,
    access_token: 'mock_token_page_003',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_003',
      username: 'nike',
      name: 'Nike',
      profile_picture_url: 'https://via.placeholder.com/256/111111/fff?text=NK',
      followers_count: 306000000,
      follows_count: 130
    }
  },
  {
    id: 'page_004',
    name: 'Nike Running',
    category: 'Sports',
    picture: { data: { url: 'https://via.placeholder.com/256/111111/fff?text=NR' } },
    is_published: true,
    fan_count: 8500000,
    followers_count: 8400000,
    access_token: 'mock_token_page_004',
    business: { id: MOCK_BM_ID_1 },
    // No IG here - needs fallback
  },
  {
    id: 'page_011',
    name: 'Nike Football',
    category: 'Sports',
    picture: { data: { url: 'https://via.placeholder.com/256/111111/fff?text=NF' } },
    is_published: true,
    fan_count: 45000000,
    followers_count: 44800000,
    access_token: 'mock_token_page_011',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_011',
      username: 'nikefootball',
      name: 'Nike Football',
      profile_picture_url: 'https://via.placeholder.com/256/111111/fff?text=NF',
      followers_count: 45000000,
      follows_count: 89
    }
  },

  // ===== APPLE PAGES (2 total) =====
  {
    id: 'page_005',
    name: 'Apple',
    category: 'Electronics',
    picture: { data: { url: 'https://via.placeholder.com/256/555555/fff?text=AP' } },
    is_published: true,
    fan_count: 14000000,
    followers_count: 13900000,
    access_token: 'mock_token_page_005',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_005',
      username: 'apple',
      name: 'Apple',
      profile_picture_url: 'https://via.placeholder.com/256/555555/fff?text=AP',
      followers_count: 34000000,
      follows_count: 0
    }
  },
  {
    id: 'page_012',
    name: 'Apple Music',
    category: 'Music',
    picture: { data: { url: 'https://via.placeholder.com/256/FA2D48/fff?text=AM' } },
    is_published: true,
    fan_count: 5200000,
    followers_count: 5150000,
    access_token: 'mock_token_page_012',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_012',
      username: 'applemusic',
      name: 'Apple Music',
      profile_picture_url: 'https://via.placeholder.com/256/FA2D48/fff?text=AM',
      followers_count: 7500000,
      follows_count: 350
    }
  },

  // ===== TESLA PAGES (4 total) =====
  {
    id: 'page_007',
    name: 'Tesla',
    category: 'Automotive',
    picture: { data: { url: 'https://via.placeholder.com/256/CC0000/fff?text=TS' } },
    is_published: true,
    fan_count: 12000000,
    followers_count: 11900000,
    access_token: 'mock_token_page_007',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_007',
      username: 'teslamotors',
      name: 'Tesla',
      profile_picture_url: 'https://via.placeholder.com/256/CC0000/fff?text=TS',
      followers_count: 13000000,
      follows_count: 45
    }
  },
  {
    id: 'page_008',
    name: 'Tesla Energy',
    category: 'Energy',
    picture: { data: { url: 'https://via.placeholder.com/256/00AA00/fff?text=TE' } },
    is_published: true,
    fan_count: 890000,
    followers_count: 885000,
    access_token: 'mock_token_page_008',
    business: { id: MOCK_BM_ID_1 },
    // No IG here - needs fallback
  },
  {
    id: 'page_013',
    name: 'SpaceX',
    category: 'Aerospace',
    picture: { data: { url: 'https://via.placeholder.com/256/005288/fff?text=SX' } },
    is_published: true,
    fan_count: 34000000,
    followers_count: 33800000,
    access_token: 'mock_token_page_013',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_013',
      username: 'spacex',
      name: 'SpaceX',
      profile_picture_url: 'https://via.placeholder.com/256/005288/fff?text=SX',
      followers_count: 4200000,
      follows_count: 25
    }
  },
  {
    id: 'page_014',
    name: 'Cybertruck',
    category: 'Automotive',
    picture: { data: { url: 'https://via.placeholder.com/256/333333/fff?text=CT' } },
    is_published: true,
    fan_count: 2800000,
    followers_count: 2750000,
    access_token: 'mock_token_page_014',
    business: { id: MOCK_BM_ID_1 },
    instagram_business_account: {
      id: 'ig_014',
      username: 'cybertruck',
      name: 'Cybertruck',
      profile_picture_url: 'https://via.placeholder.com/256/333333/fff?text=CT',
      followers_count: 1200000,
      follows_count: 12
    }
  }
];

// ============================================================================
// SOURCE 2: /act_{id}/promote_pages endpoint
// 🐛 Only returns ~50% of pages for Coca Cola & Apple (accounts WITH business.id)
// 🐛 For Nike & Tesla, ~50% of IG profiles are MISSING (only available via fallback)
// ============================================================================

// COCA COLA: Only 50% of pages (2 of 3) - missing Coca Cola Zero!
export const mockPromotePagesAccount1 = [
  {
    id: 'page_001',
    name: 'Coca Cola US',
    category: 'Beverage Company',
    picture: { data: { url: 'https://via.placeholder.com/256/ED1C16/fff?text=CC' } },
    is_published: true,
    fan_count: 109000000,
    followers_count: 108500000,
    access_token: 'mock_token_page_001',
    instagram_business_account: {
      id: 'ig_001',
      username: 'cocacola',
      name: 'Coca-Cola',
      profile_picture_url: 'https://via.placeholder.com/256/ED1C16/fff?text=CC',
      followers_count: 2900000,
      follows_count: 50
    }
  },
  {
    id: 'page_002',
    name: 'Coca Cola Denmark',
    category: 'Beverage Company',
    picture: { data: { url: 'https://via.placeholder.com/256/ED1C16/fff?text=DK' } },
    is_published: true,
    fan_count: 450000,
    followers_count: 448000,
    access_token: 'mock_token_page_002',
    instagram_business_account: {
      id: 'ig_002',
      username: 'cocacoladenmark',
      name: 'Coca-Cola Denmark',
      profile_picture_url: 'https://via.placeholder.com/256/ED1C16/fff?text=DK',
      followers_count: 85000,
      follows_count: 120
    }
  }
  // ❌ page_010 (Coca Cola Zero) is MISSING from promote_pages!
];

// NIKE: All 3 pages, but 50% of IG profiles missing (only @nike returned)
export const mockPromotePagesAccount2 = [
  {
    id: 'page_003',
    name: 'Nike',
    category: 'Sports & Recreation',
    picture: { data: { url: 'https://via.placeholder.com/256/111111/fff?text=NK' } },
    is_published: true,
    fan_count: 35000000,
    followers_count: 34800000,
    access_token: 'mock_token_page_003',
    instagram_business_account: {
      id: 'ig_003',
      username: 'nike',
      name: 'Nike',
      profile_picture_url: 'https://via.placeholder.com/256/111111/fff?text=NK',
      followers_count: 306000000,
      follows_count: 130
    }
  },
  {
    id: 'page_004',
    name: 'Nike Running',
    category: 'Sports',
    picture: { data: { url: 'https://via.placeholder.com/256/111111/fff?text=NR' } },
    is_published: true,
    fan_count: 8500000,
    followers_count: 8400000,
    access_token: 'mock_token_page_004',
    // ❌ NO IG here - needs fallback!
  },
  {
    id: 'page_011',
    name: 'Nike Football',
    category: 'Sports',
    picture: { data: { url: 'https://via.placeholder.com/256/111111/fff?text=NF' } },
    is_published: true,
    fan_count: 45000000,
    followers_count: 44800000,
    access_token: 'mock_token_page_011',
    // ❌ NO IG here - needs fallback!
  }
];

// APPLE: Only 50% of pages (1 of 2) - missing Apple Music!
export const mockPromotePagesAccount3 = [
  {
    id: 'page_005',
    name: 'Apple',
    category: 'Electronics',
    picture: { data: { url: 'https://via.placeholder.com/256/555555/fff?text=AP' } },
    is_published: true,
    fan_count: 14000000,
    followers_count: 13900000,
    access_token: 'mock_token_page_005',
    instagram_business_account: {
      id: 'ig_005',
      username: 'apple',
      name: 'Apple',
      profile_picture_url: 'https://via.placeholder.com/256/555555/fff?text=AP',
      followers_count: 34000000,
      follows_count: 0
    }
  }
  // ❌ page_012 (Apple Music) is MISSING from promote_pages!
];

// TESLA: All 4 pages, but 50% of IG profiles missing (only @teslamotors, @cybertruck returned)
export const mockPromotePagesAccount4 = [
  {
    id: 'page_007',
    name: 'Tesla',
    category: 'Automotive',
    picture: { data: { url: 'https://via.placeholder.com/256/CC0000/fff?text=TS' } },
    is_published: true,
    fan_count: 12000000,
    followers_count: 11900000,
    access_token: 'mock_token_page_007',
    instagram_business_account: {
      id: 'ig_007',
      username: 'teslamotors',
      name: 'Tesla',
      profile_picture_url: 'https://via.placeholder.com/256/CC0000/fff?text=TS',
      followers_count: 13000000,
      follows_count: 45
    }
  },
  {
    id: 'page_008',
    name: 'Tesla Energy',
    category: 'Energy',
    picture: { data: { url: 'https://via.placeholder.com/256/00AA00/fff?text=TE' } },
    is_published: true,
    fan_count: 890000,
    followers_count: 885000,
    access_token: 'mock_token_page_008',
    // ❌ NO IG here - needs fallback!
  },
  {
    id: 'page_013',
    name: 'SpaceX',
    category: 'Aerospace',
    picture: { data: { url: 'https://via.placeholder.com/256/005288/fff?text=SX' } },
    is_published: true,
    fan_count: 34000000,
    followers_count: 33800000,
    access_token: 'mock_token_page_013',
    // ❌ NO IG here - needs fallback!
  },
  {
    id: 'page_014',
    name: 'Cybertruck',
    category: 'Automotive',
    picture: { data: { url: 'https://via.placeholder.com/256/333333/fff?text=CT' } },
    is_published: true,
    fan_count: 2800000,
    followers_count: 2750000,
    access_token: 'mock_token_page_014',
    instagram_business_account: {
      id: 'ig_014',
      username: 'cybertruck',
      name: 'Cybertruck',
      profile_picture_url: 'https://via.placeholder.com/256/333333/fff?text=CT',
      followers_count: 1200000,
      follows_count: 12
    }
  }
];

// ============================================================================
// SOURCE 3: /{page_id}?fields=instagram_business_account (fallback)
// Individual fetch per page for IG accounts not returned by other endpoints
// ============================================================================
export const mockPageIGFallback: Record<string, { instagram_business_account: { id: string; username: string; name: string; profile_picture_url: string; followers_count: number; follows_count: number } }> = {
  // NIKE fallbacks (50% of IG only here)
  'page_004': {
    instagram_business_account: {
      id: 'ig_004',
      username: 'nikerunning',
      name: 'Nike Running',
      profile_picture_url: 'https://via.placeholder.com/256/111111/fff?text=NR',
      followers_count: 9800000,
      follows_count: 200
    }
  },
  'page_011': {
    instagram_business_account: {
      id: 'ig_011',
      username: 'nikefootball',
      name: 'Nike Football',
      profile_picture_url: 'https://via.placeholder.com/256/111111/fff?text=NF',
      followers_count: 45000000,
      follows_count: 89
    }
  },

  // TESLA fallbacks (50% of IG only here)
  'page_008': {
    instagram_business_account: {
      id: 'ig_008',
      username: 'teslaenergy',
      name: 'Tesla Energy',
      profile_picture_url: 'https://via.placeholder.com/256/00AA00/fff?text=TE',
      followers_count: 450000,
      follows_count: 30
    }
  },
  'page_013': {
    instagram_business_account: {
      id: 'ig_013',
      username: 'spacex',
      name: 'SpaceX',
      profile_picture_url: 'https://via.placeholder.com/256/005288/fff?text=SX',
      followers_count: 4200000,
      follows_count: 25
    }
  }
};

// ============================================================================
// Summary:
// ============================================================================
// 
// Ad Accounts:
//   ✅ Coca Cola (111222333) - HAS business.id
//   ❌ Nike (444555666)      - NO business.id
//   ✅ Apple (777888999)     - HAS business.id
//   ❌ Tesla (101112131)     - NO business.id
//
// Coca Cola & Apple: Only 50% of pages in promote_pages, rest need /me/accounts
// Nike & Tesla: 50% of IG profiles missing from promote_pages, need fallback
//
// ============================================================================

// Expected problems to demonstrate:
export const EXPECTED_PROBLEMS = {
  ad_accounts_without_bm_id: [
    'Nike Ad Account - NO business.id',
    'Tesla Ad Account - NO business.id'
  ],
  pages_missing_from_promote_pages: [
    'Coca Cola Zero - NOT in promote_pages (only in /me/accounts)',
    'Apple Music - NOT in promote_pages (only in /me/accounts)'
  ],
  ig_missing_from_promote_pages: [
    'Nike: @nikerunning, @nikefootball - only via fallback',
    'Tesla: @teslaenergy, @spacex - only via fallback'
  ],
  total_api_calls: 'Need ALL 3 sources to get complete data!'
};

// Correctly mapped result (what the refactor should achieve)
export const EXPECTED_CORRECT_RESULT = {
  'Coca Cola Ad Account': {
    facebook_pages: ['Coca Cola US', 'Coca Cola Denmark', 'Coca Cola Zero'],
    instagram_pages: ['@cocacola', '@cocacoladenmark', '@cocacolazero']
  },
  'Nike Ad Account': {
    facebook_pages: ['Nike', 'Nike Running', 'Nike Football'],
    instagram_pages: ['@nike', '@nikerunning', '@nikefootball']
  },
  'Apple Ad Account': {
    facebook_pages: ['Apple', 'Apple Music'],
    instagram_pages: ['@apple', '@applemusic']
  },
  'Tesla Ad Account': {
    facebook_pages: ['Tesla', 'Tesla Energy', 'SpaceX', 'Cybertruck'],
    instagram_pages: ['@teslamotors', '@teslaenergy', '@spacex', '@cybertruck']
  }
};

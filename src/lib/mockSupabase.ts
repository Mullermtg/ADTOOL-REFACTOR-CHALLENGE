/**
 * Mock Supabase Client
 * Simulates Supabase database operations in-memory
 */

import type { StoredAdAccount } from '../types/adAccountTypes';

// In-memory database
const inMemoryDB: {
  ad_accounts: StoredAdAccount[];
} = {
  ad_accounts: []
};

export const mockSupabaseClient = {
  from: (table: 'ad_accounts') => ({
    select: (fields = '*') => ({
      eq: (column: string, value: string) => ({
        is: (column2: string, value2: null) => ({
          order: (column3: string, options?: { ascending: boolean }) => 
            Promise.resolve({
              data: inMemoryDB[table].filter((item: StoredAdAccount) => item.user_id === value),
              error: null
            })
        }),
        maybeSingle: () => 
          Promise.resolve({
            data: inMemoryDB[table].find((item: StoredAdAccount) => 
              (item as any)[column] === value
            ) || null,
            error: null
          }),
        single: () => 
          Promise.resolve({
            data: inMemoryDB[table].find((item: StoredAdAccount) => 
              (item as any)[column] === value
            ) || null,
            error: null
          })
      }),
      in: (column: string, values: string[]) => 
        Promise.resolve({
          data: inMemoryDB[table].filter((item: StoredAdAccount) => 
            values.includes((item as any)[column])
          ),
          error: null
        })
    }),
    
    insert: (data: Partial<StoredAdAccount>) =>
      Promise.resolve({
        data: [data as StoredAdAccount],
        error: null
      }),
    
    update: (data: Partial<StoredAdAccount>) => ({
      eq: (column: string, value: string) => {
        const index = inMemoryDB[table].findIndex((item: StoredAdAccount) => 
          (item as any)[column] === value
        );
        if (index !== -1) {
          inMemoryDB[table][index] = { ...inMemoryDB[table][index], ...data };
        }
        return Promise.resolve({
          data: inMemoryDB[table][index] ? [inMemoryDB[table][index]] : [],
          error: null
        });
      }
    }),
    
    upsert: (data: Partial<StoredAdAccount>, options?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
      const existingIndex = inMemoryDB[table].findIndex((item: StoredAdAccount) => 
        item.ad_account_id === data.ad_account_id && item.user_id === data.user_id
      );
      
      if (existingIndex !== -1) {
        inMemoryDB[table][existingIndex] = { ...inMemoryDB[table][existingIndex], ...data } as StoredAdAccount;
      } else {
        inMemoryDB[table].push(data as StoredAdAccount);
      }
      
      return Promise.resolve({
        data: [data as StoredAdAccount],
        error: null
      });
    }
  })
};

// Mock auth state
export const mockAuthUser = {
  id: 'mock_user_123',
  email: 'demo@adtool.io'
};

// Helper to get mock user
export const getMockUser = () => mockAuthUser;

// Helper to clear database (for testing)
export const clearMockDatabase = () => {
  inMemoryDB.ad_accounts = [];
};

// Helper to get mock access token
export const getMockAccessToken = () => 'mock_facebook_access_token_12345';


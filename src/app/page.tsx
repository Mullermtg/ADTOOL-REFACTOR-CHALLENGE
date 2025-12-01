'use client';

import { useState } from 'react';
import { useAdAccountStore } from '../state/adAccountStore';
import { installMockFetch } from '../mock-api/mockFacebookApi';
import { EXPECTED_CORRECT_RESULT } from '../mock-api/mockData';
import { fetchAllAccessiblePages, connectPageToAdAccount, disconnectPageFromAdAccount } from '../services/manualConnectPagesUtils';
import type { FacebookPage } from '../types/facebookPageTypes';
import type { InstagramProfile } from '../types/instagramProfileTypes';

// Install mock fetch on client side
if (typeof window !== 'undefined') {
  installMockFetch();
}

export default function TestPage() {
  const { 
    adAccounts, 
    isLoading, 
    error,
    fetchAdAccounts,
    setSelectedAccount,
    selectedAccountId,
    setAdAccounts
  } = useAdAccountStore();

  const selectedAccount = adAccounts.find(acc => acc.ad_account_id === selectedAccountId);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalAccountId, setModalAccountId] = useState<string | null>(null);
  const [availablePages, setAvailablePages] = useState<{
    facebookPages: (FacebookPage & { isConnected: boolean })[];
    instagramProfiles: (InstagramProfile & { isConnected: boolean })[];
  }>({ facebookPages: [], instagramProfiles: [] });
  const [loadingPages, setLoadingPages] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const modalAccount = adAccounts.find(acc => acc.ad_account_id === modalAccountId);

  // Filter pages by search term
  const filteredFacebookPages = availablePages.facebookPages.filter(page =>
    page.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    page.id.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredInstagramProfiles = availablePages.instagramProfiles.filter(profile =>
    profile.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    profile.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate missing (ghost) pages for the selected account
  const getMissingPages = () => {
    if (!selectedAccount) return { missingFb: [], missingIg: [] };
    
    const expectedData = EXPECTED_CORRECT_RESULT[selectedAccount.ad_account_name as keyof typeof EXPECTED_CORRECT_RESULT];
    if (!expectedData) return { missingFb: [], missingIg: [] };
    
    const currentFbNames = (selectedAccount.facebook_pages || []).map(p => p.name);
    const currentIgUsernames = (selectedAccount.instagram_pages || []).map(p => `@${p.username}`);
    
    const missingFb = expectedData.facebook_pages.filter(name => !currentFbNames.includes(name));
    const missingIg = expectedData.instagram_pages.filter(username => !currentIgUsernames.includes(username));
    
    return { missingFb, missingIg };
  };
  
  const { missingFb, missingIg } = getMissingPages();

  const openConnectModal = async (accountId: string) => {
    setModalAccountId(accountId);
    setModalOpen(true);
    setLoadingPages(true);
    setSearchTerm('');
    
    const account = adAccounts.find(acc => acc.ad_account_id === accountId);
    const result = await fetchAllAccessiblePages(account);
    
    // Only show pages that are NOT already connected
    setAvailablePages({
      facebookPages: result.facebookPages.filter(p => !p.isConnected),
      instagramProfiles: result.instagramProfiles.filter(p => !p.isConnected)
    });
    setLoadingPages(false);
  };

  const handleConnect = async (
    pageId: string, 
    pageType: 'facebook' | 'instagram',
    pageData: FacebookPage | InstagramProfile
  ) => {
    if (!modalAccountId) return;
    
    setConnectingId(pageId);
    
    const result = await connectPageToAdAccount(pageId, modalAccountId, pageType, pageData);
    
    if (result.success) {
      // Remove connected page from modal list
      setAvailablePages(prev => ({
        facebookPages: pageType === 'facebook' 
          ? prev.facebookPages.filter(p => p.id !== pageId)
          : prev.facebookPages,
        instagramProfiles: pageType === 'instagram'
          ? prev.instagramProfiles.filter(p => p.id !== pageId)
          : prev.instagramProfiles
      }));

      // Update the store with the new page
      const updatedAccounts = adAccounts.map(acc => {
        if (acc.ad_account_id !== modalAccountId) return acc;
        
        if (pageType === 'facebook') {
          const existingPages = acc.facebook_pages || [];
          const alreadyExists = existingPages.some(p => p.id === pageId);
          if (alreadyExists) return acc;
          return {
            ...acc,
            facebook_pages: [...existingPages, { ...pageData as FacebookPage, manual_connected: true }]
          };
        } else {
          const existingProfiles = acc.instagram_pages || [];
          const alreadyExists = existingProfiles.some(p => p.id === pageId);
          if (alreadyExists) return acc;
          return {
            ...acc,
            instagram_pages: [...existingProfiles, { ...pageData as InstagramProfile, manual_connected: true }]
          };
        }
      });
      
      setAdAccounts(updatedAccounts);
    }
    
    setConnectingId(null);
  };

  const handleRemove = async (pageId: string, pageType: 'facebook' | 'instagram') => {
    if (!selectedAccountId) return;
    
    setRemovingId(pageId);
    
    // Update mock database
    const result = await disconnectPageFromAdAccount(pageId, selectedAccountId, pageType);
    
    if (result.success) {
      // Update local store
      const updatedAccounts = adAccounts.map(acc => {
        if (acc.ad_account_id !== selectedAccountId) return acc;
        
        if (pageType === 'facebook') {
          return {
            ...acc,
            facebook_pages: (acc.facebook_pages || []).filter(p => p.id !== pageId)
          };
        } else {
          return {
            ...acc,
            instagram_pages: (acc.instagram_pages || []).filter(p => p.id !== pageId)
          };
        }
      });
      
      setAdAccounts(updatedAccounts);
    }
    
    setRemovingId(null);
  };

  return (
    <div style={{ 
      minHeight: '100vh',
      backgroundColor: '#0a0a0a',
      color: '#fafafa',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    }}>
      <div style={{
        maxWidth: '900px',
        margin: '0 auto',
        padding: '3rem 2rem',
      }}>
        <header style={{ marginBottom: '2.5rem' }}>
          <h1 style={{ 
            fontSize: '1.75rem', 
            fontWeight: '600', 
            marginBottom: '0.5rem',
            letterSpacing: '-0.02em'
          }}>
            Ad Accounts
          </h1>
          <p style={{ color: '#888', fontSize: '0.9rem' }}>
            Select an ad account to view its connected pages
          </p>
        </header>

        {/* Fetch Button */}
        <button
          onClick={() => fetchAdAccounts(adAccounts.length > 0)}
          disabled={isLoading}
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: isLoading ? '#333' : '#fff',
            color: isLoading ? '#666' : '#0a0a0a',
            border: 'none',
            borderRadius: '8px',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            fontWeight: '500',
            fontSize: '0.9rem',
            transition: 'all 0.15s ease',
          }}
        >
          {isLoading ? 'Loading...' : adAccounts.length > 0 ? 'Refresh Ad Accounts' : 'Fetch Ad Accounts'}
        </button>

        {/* Error */}
        {error && (
          <div style={{ 
            padding: '1rem', 
            backgroundColor: 'rgba(239, 68, 68, 0.1)', 
            border: '1px solid rgba(239, 68, 68, 0.3)', 
            borderRadius: '8px',
            marginBottom: '1.5rem',
            color: '#f87171',
            fontSize: '0.9rem'
          }}>
            {error}
          </div>
        )}

        {/* Main Content */}
        <div style={{ display: 'flex', gap: '2rem' }}>
          
          {/* Ad Accounts List */}
          {adAccounts.length > 0 && (
            <div style={{ flex: '0 0 280px', marginTop: '2rem'}}>
              <div style={{ 
                fontSize: '0.75rem', 
                textTransform: 'uppercase', 
                letterSpacing: '0.05em',
                color: '#666',
                marginBottom: '0.75rem',
                fontWeight: '500'
              }}>
                Accounts
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {adAccounts.map(account => (
                  <div
                    key={account.ad_account_id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <button
                      onClick={() => setSelectedAccount(account.ad_account_id)}
                      style={{
                        flex: 1,
                        padding: '0.875rem 1rem',
                        backgroundColor: selectedAccountId === account.ad_account_id ? '#1a1a1a' : 'transparent',
                        border: selectedAccountId === account.ad_account_id ? '1px solid #333' : '1px solid transparent',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.15s ease',
                        color: selectedAccountId === account.ad_account_id ? '#fff' : '#aaa',
                      }}
                    >
                      <div style={{ 
                        fontWeight: '500', 
                        fontSize: '0.9rem',
                        marginBottom: '0.25rem'
                      }}>
                        {account.ad_account_name}
                      </div>
                      <div style={{ 
                        fontSize: '0.75rem', 
                        color: '#666'
                      }}>
                        {account.currency} · {account.ad_account_id}
                      </div>
                    </button>
                    <button
                      onClick={() => openConnectModal(account.ad_account_id)}
                      style={{
                        padding: '0.5rem 0.75rem',
                        backgroundColor: '#222',
                        border: '1px solid #333',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        color: '#888',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        transition: 'all 0.15s ease',
                      }}
                      title="Connect pages"
                    >
                      + Pages
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Selected Account Pages */}
          {selectedAccount && (
            <div style={{ flex: 1, marginTop: '2rem' }}>
              {/* Facebook Pages */}
              <div style={{ marginBottom: '2rem' }}>
                <div style={{ 
                  fontSize: '0.75rem', 
                  textTransform: 'uppercase', 
                  letterSpacing: '0.05em',
                  color: '#666',
                  marginBottom: '0.75rem',
                  fontWeight: '500'
                }}>
                  Facebook Pages
                </div>
                
                {selectedAccount.facebook_pages && selectedAccount.facebook_pages.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {selectedAccount.facebook_pages.map(page => (
                      <div 
                        key={page.id}
                        style={{ 
                          padding: '1rem',
                          backgroundColor: '#111',
                          borderRadius: '8px',
                          border: '1px solid #222',
                        }}
                      >
                        <div style={{ 
                          fontWeight: '500', 
                          marginBottom: '0.25rem',
                          fontSize: '0.9rem'
                        }}>
                          {page.name}
                        </div>
                        <div style={{ 
                          color: '#666', 
                          fontSize: '0.8rem' 
                        }}>
                          {page.category} · {page.id}
                        </div>
                        {page.manual_connected && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                            <span style={{ 
                              padding: '0.2rem 0.5rem',
                              backgroundColor: 'rgba(59, 130, 246, 0.15)',
                              color: '#60a5fa',
                              borderRadius: '4px',
                              fontSize: '0.7rem',
                              fontWeight: '500'
                            }}>
                              Manually connected
                            </span>
                            <button
                              onClick={() => handleRemove(page.id, 'facebook')}
                              disabled={removingId === page.id}
                              style={{
                                padding: '0.2rem 0.5rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                                color: '#f87171',
                                border: 'none',
                                borderRadius: '4px',
                                fontSize: '0.7rem',
                                fontWeight: '500',
                                cursor: removingId === page.id ? 'not-allowed' : 'pointer',
                              }}
                            >
                              {removingId === page.id ? 'Removing...' : 'Remove'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    
                    {/* Ghost pages - missing FB pages */}
                    {missingFb.map(name => (
                      <div 
                        key={`ghost-fb-${name}`}
                        style={{ 
                          padding: '1rem',
                          backgroundColor: 'rgba(234, 179, 8, 0.08)',
                          borderRadius: '8px',
                          border: '1px dashed rgba(234, 179, 8, 0.4)',
                        }}
                      >
                        <div style={{ 
                          fontWeight: '500', 
                          marginBottom: '0.25rem',
                          fontSize: '0.9rem',
                          color: '#eab308'
                        }}>
                          {name}
                        </div>
                        <div style={{ 
                          color: 'rgba(234, 179, 8, 0.6)', 
                          fontSize: '0.8rem' 
                        }}>
                          ⚠️ Missing - needs to be connected
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {/* Ghost pages when no FB pages connected */}
                    {missingFb.length > 0 ? missingFb.map(name => (
                      <div 
                        key={`ghost-fb-${name}`}
                        style={{ 
                          padding: '1rem',
                          backgroundColor: 'rgba(234, 179, 8, 0.08)',
                          borderRadius: '8px',
                          border: '1px dashed rgba(234, 179, 8, 0.4)',
                        }}
                      >
                        <div style={{ 
                          fontWeight: '500', 
                          marginBottom: '0.25rem',
                          fontSize: '0.9rem',
                          color: '#eab308'
                        }}>
                          {name}
                        </div>
                        <div style={{ 
                          color: 'rgba(234, 179, 8, 0.6)', 
                          fontSize: '0.8rem' 
                        }}>
                          ⚠️ Missing - needs to be connected
                        </div>
                      </div>
                    )) : (
                      <div style={{ color: '#555', fontSize: '0.9rem' }}>
                        No Facebook pages connected
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Instagram Profiles */}
              <div>
                <div style={{ 
                  fontSize: '0.75rem', 
                  textTransform: 'uppercase', 
                  letterSpacing: '0.05em',
                  color: '#666',
                  marginBottom: '0.75rem',
                  fontWeight: '500'
                }}>
                  Instagram Profiles
                </div>
                
                {selectedAccount.instagram_pages && selectedAccount.instagram_pages.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {selectedAccount.instagram_pages.map(profile => (
                      <div 
                        key={profile.id}
                        style={{ 
                          padding: '1rem',
                          backgroundColor: '#111',
                          borderRadius: '8px',
                          border: '1px solid #222',
                        }}
                      >
                        <div style={{ 
                          fontWeight: '500', 
                          marginBottom: '0.25rem',
                          fontSize: '0.9rem'
                        }}>
                          @{profile.username}
                        </div>
                        <div style={{ 
                          color: '#666', 
                          fontSize: '0.8rem' 
                        }}>
                          {profile.followersCount?.toLocaleString()} followers · {profile.id}
                        </div>
                        {profile.manual_connected && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                            <span style={{ 
                              padding: '0.2rem 0.5rem',
                              backgroundColor: 'rgba(59, 130, 246, 0.15)',
                              color: '#60a5fa',
                              borderRadius: '4px',
                              fontSize: '0.7rem',
                              fontWeight: '500'
                            }}>
                              Manually connected
                            </span>
                            <button
                              onClick={() => handleRemove(profile.id, 'instagram')}
                              disabled={removingId === profile.id}
                              style={{
                                padding: '0.2rem 0.5rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                                color: '#f87171',
                                border: 'none',
                                borderRadius: '4px',
                                fontSize: '0.7rem',
                                fontWeight: '500',
                                cursor: removingId === profile.id ? 'not-allowed' : 'pointer',
                              }}
                            >
                              {removingId === profile.id ? 'Removing...' : 'Remove'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    
                    {/* Ghost pages - missing IG profiles */}
                    {missingIg.map(username => (
                      <div 
                        key={`ghost-ig-${username}`}
                        style={{ 
                          padding: '1rem',
                          backgroundColor: 'rgba(234, 179, 8, 0.08)',
                          borderRadius: '8px',
                          border: '1px dashed rgba(234, 179, 8, 0.4)',
                        }}
                      >
                        <div style={{ 
                          fontWeight: '500', 
                          marginBottom: '0.25rem',
                          fontSize: '0.9rem',
                          color: '#eab308'
                        }}>
                          {username}
                        </div>
                        <div style={{ 
                          color: 'rgba(234, 179, 8, 0.6)', 
                          fontSize: '0.8rem' 
                        }}>
                          ⚠️ Missing - needs to be connected
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {/* Ghost pages when no IG profiles connected */}
                    {missingIg.length > 0 ? missingIg.map(username => (
                      <div 
                        key={`ghost-ig-${username}`}
                        style={{ 
                          padding: '1rem',
                          backgroundColor: 'rgba(234, 179, 8, 0.08)',
                          borderRadius: '8px',
                          border: '1px dashed rgba(234, 179, 8, 0.4)',
                        }}
                      >
                        <div style={{ 
                          fontWeight: '500', 
                          marginBottom: '0.25rem',
                          fontSize: '0.9rem',
                          color: '#eab308'
                        }}>
                          {username}
                        </div>
                        <div style={{ 
                          color: 'rgba(234, 179, 8, 0.6)', 
                          fontSize: '0.8rem' 
                        }}>
                          ⚠️ Missing - needs to be connected
                        </div>
                      </div>
                    )) : (
                      <div style={{ color: '#555', fontSize: '0.9rem' }}>
                        No Instagram profiles connected
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Empty state when accounts loaded but none selected */}
          {adAccounts.length > 0 && !selectedAccount && (
            <div style={{ 
              flex: 1, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              color: '#555',
              fontSize: '0.9rem',
              minHeight: '200px',
              marginTop: '2rem'
            }}>
              Select an ad account to view pages
            </div>
          )}
        </div>
      </div>

      {/* Connect Pages Modal */}
      {modalOpen && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setModalOpen(false)}
        >
          <div 
            style={{
              backgroundColor: '#111',
              borderRadius: '12px',
              border: '1px solid #333',
              width: '90%',
              maxWidth: '600px',
              maxHeight: '80vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.5rem',
              borderBottom: '1px solid #222',
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
              }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.25rem' }}>
                    Connect Pages
                  </h2>
                  <p style={{ color: '#666', fontSize: '0.85rem' }}>
                    {modalAccount?.ad_account_name}
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  style={{
                    padding: '0.5rem',
                    backgroundColor: 'transparent',
                    border: 'none',
                    color: '#666',
                    cursor: 'pointer',
                    fontSize: '1.5rem',
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </div>
              <input
                type="text"
                placeholder="Search pages..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '90%',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#0a0a0a',
                  border: '1px solid #333',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
            </div>

            {/* Modal Content */}
            <div style={{
              padding: '1.5rem',
              overflow: 'auto',
              flex: 1,
            }}>
              {loadingPages ? (
                <div style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
                  Loading available pages...
                </div>
              ) : (
                <>
                  {/* Facebook Pages */}
                  <div style={{ marginBottom: '2rem' }}>
                    <div style={{ 
                      fontSize: '0.75rem', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.05em',
                      color: '#666',
                      marginBottom: '0.75rem',
                      fontWeight: '500'
                    }}>
                      Facebook Pages ({filteredFacebookPages.length})
                    </div>
                    {filteredFacebookPages.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {filteredFacebookPages.map(page => (
                          <div 
                            key={page.id}
                            style={{ 
                              padding: '0.875rem 1rem',
                              backgroundColor: '#0a0a0a',
                              borderRadius: '8px',
                              border: '1px solid #222',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: '500', fontSize: '0.9rem' }}>
                                {page.name}
                              </div>
                              <div style={{ color: '#666', fontSize: '0.75rem' }}>
                                {page.category} · {page.id}
                              </div>
                            </div>
                            <button
                              onClick={() => handleConnect(page.id, 'facebook', page)}
                              disabled={connectingId === page.id}
                              style={{
                                padding: '0.375rem 0.75rem',
                                backgroundColor: connectingId === page.id ? '#333' : '#fff',
                                color: connectingId === page.id ? '#666' : '#0a0a0a',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: connectingId === page.id ? 'not-allowed' : 'pointer',
                                fontSize: '0.75rem',
                                fontWeight: '500',
                              }}
                            >
                              {connectingId === page.id ? 'Connecting...' : 'Connect'}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ color: '#555', fontSize: '0.85rem' }}>
                        All Facebook pages are connected
                      </div>
                    )}
                  </div>

                  {/* Instagram Profiles */}
                  <div>
                    <div style={{ 
                      fontSize: '0.75rem', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.05em',
                      color: '#666',
                      marginBottom: '0.75rem',
                      fontWeight: '500'
                    }}>
                      Instagram Profiles ({filteredInstagramProfiles.length})
                    </div>
                    {filteredInstagramProfiles.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {filteredInstagramProfiles.map(profile => (
                          <div 
                            key={profile.id}
                            style={{ 
                              padding: '0.875rem 1rem',
                              backgroundColor: '#0a0a0a',
                              borderRadius: '8px',
                              border: '1px solid #222',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: '500', fontSize: '0.9rem' }}>
                                @{profile.username}
                              </div>
                              <div style={{ color: '#666', fontSize: '0.75rem' }}>
                                {profile.followersCount?.toLocaleString()} followers · {profile.id}
                              </div>
                            </div>
                            <button
                              onClick={() => handleConnect(profile.id, 'instagram', profile)}
                              disabled={connectingId === profile.id}
                              style={{
                                padding: '0.375rem 0.75rem',
                                backgroundColor: connectingId === profile.id ? '#333' : '#fff',
                                color: connectingId === profile.id ? '#666' : '#0a0a0a',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: connectingId === profile.id ? 'not-allowed' : 'pointer',
                                fontSize: '0.75rem',
                                fontWeight: '500',
                              }}
                            >
                              {connectingId === profile.id ? 'Connecting...' : 'Connect'}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ color: '#555', fontSize: '0.85rem' }}>
                        All Instagram profiles are connected
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

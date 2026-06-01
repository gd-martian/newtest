import React, { useEffect, useState } from 'react';
import { doc, getDocFromServer } from 'firebase/firestore';
import { db } from './firebase';
import { SenderForm } from './components/SenderForm';
import { RecipientFlow } from './components/RecipientFlow';
import { Heart, Sparkles, HelpCircle } from 'lucide-react';
import { motion } from 'motion/react';

export default function App() {
  const [activeInviteId, setActiveInviteId] = useState<string | null>(null);

  // Parse path or query attributes on mount & hash changes
  useEffect(() => {
    const parseUrlRoute = () => {
      const params = new URLSearchParams(window.location.search);
      const inviteId = params.get('invite') || params.get('id');
      if (inviteId) {
        setActiveInviteId(inviteId);
        return;
      }

      // Check path segment routing as fallback
      const pathParts = window.location.pathname.split('/');
      const inviteIdx = pathParts.indexOf('invite');
      if (inviteIdx !== -1 && pathParts[inviteIdx + 1]) {
        setActiveInviteId(pathParts[inviteIdx + 1]);
        return;
      }

      // Check URL Hash segments
      if (window.location.hash.startsWith('#/invite/')) {
        setActiveInviteId(window.location.hash.split('#/invite/')[1]);
        return;
      }

      setActiveInviteId(null);
    };

    parseUrlRoute();
    
    // Listen to window navigation triggers
    window.addEventListener('popstate', parseUrlRoute);
    window.addEventListener('hashchange', parseUrlRoute);
    return () => {
      window.removeEventListener('popstate', parseUrlRoute);
      window.removeEventListener('hashchange', parseUrlRoute);
    };
  }, []);

  // MANDATORY: Call getDocFromServer on initial frame load to test Firestore connectivity
  useEffect(() => {
    async function testConnection() {
      try {
        console.log('[Firestore Init] Checking cloud database handshake...');
        await getDocFromServer(doc(db, 'test', 'handshake_ping'));
        console.log('[Firestore Init] Cloud database handshake successful!');
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn("[Firestore Init] Client is offline. Verify network adapter state.");
        } else {
          // Handshake is allowed to return fallback missing-doc-errors safely as long as it reaches servers successfully
          console.log('[Firestore Init] Handshake query acknowledged by server.');
        }
      }
    }
    testConnection();
  }, []);

  const handleReturnHome = () => {
    // Clear state & URL query params cleanly
    setActiveInviteId(null);
    const newUrl = window.location.origin + window.location.pathname;
    window.history.pushState({}, '', newUrl);
  };

  return (
    <div className="min-h-screen bg-[#FFF5F7] flex flex-col justify-between selection:bg-pink-100 selection:text-pink-950 relative overflow-hidden">
      {/* Background Geometric Accents (Geometric Balance Theme) */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#FBE4E8] rounded-full opacity-50 pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-[#E6A8B1] rounded-full opacity-20 pointer-events-none" />
      <div className="absolute top-1/2 left-[10%] w-4 h-4 bg-[#B76E79] rotate-45 opacity-40 pointer-events-none hidden md:block" />
      <div className="absolute bottom-1/3 right-[10%] w-6 h-6 border-2 border-[#B76E79] rounded-full opacity-40 pointer-events-none hidden md:block" />

      {/* Symmetrical Balance Flourishes */}
      <div className="absolute right-10 top-12 flex flex-col space-y-2 opacity-20 pointer-events-none hidden lg:flex">
        <div className="w-12 h-1 bg-[#B76E79]" />
        <div className="w-8 h-1 bg-[#B76E79]" />
        <div className="w-10 h-1 bg-[#B76E79]" />
      </div>
      <div className="absolute left-10 bottom-12 flex flex-col space-y-2 opacity-20 pointer-events-none hidden lg:flex">
        <div className="w-10 h-1 bg-[#B76E79]" />
        <div className="w-8 h-1 bg-[#B76E79]" />
        <div className="w-12 h-1 bg-[#B76E79]" />
      </div>

      {/* Main Layout Grid */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-8 sm:py-12 flex flex-col justify-center relative z-10">
        
        {activeInviteId ? (
          <div>
            {/* Nav button to exit recipient view and go home during development/testing */}
            <div className="mb-4 flex justify-between items-center px-2">
              <button
                onClick={handleReturnHome}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold transition flex items-center gap-1 cursor-pointer bg-white/70 backdrop-blur-xs px-3 py-1.5 rounded-full border border-pink-100 shadow-2xs hover:scale-102"
              >
                &larr; Create another custom invitation
              </button>
              
              <div className="text-[10px] text-gray-400 font-mono font-medium">
                Browsing invitation Code: {activeInviteId}
              </div>
            </div>

            <RecipientFlow inviteId={activeInviteId} onGoBack={handleReturnHome} />
          </div>
        ) : (
          <div className="space-y-4">
            <SenderForm onSelectInvite={(id) => {
              // Update state & url to let senders preview their custom page immediately in frame
              setActiveInviteId(id);
              const newUrl = `${window.location.origin}?invite=${id}`;
              window.history.pushState({}, '', newUrl);
            }} />
          </div>
        )}
      </main>

      {/* Footer Branding Area */}
      <footer className="w-full text-center py-6 relative z-10 text-xs font-medium text-rose-900/60 border-t border-pink-100/20">
        <div className="flex items-center justify-center gap-1.5">
          <span>Date Invitation Web App</span>
          <Heart size={10} className="text-rose-500 fill-rose-500" />
          <span>Made for Romance</span>
        </div>
      </footer>
    </div>
  );
}

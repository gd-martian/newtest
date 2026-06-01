import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CelebrationEffects } from './CelebrationEffects';
import { Heart, Calendar, MapPin, Sparkles, AlertCircle, RefreshCw, Mail, CheckCircle, Flame } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Invitation } from '../types';

interface RecipientFlowProps {
  inviteId: string;
  onGoBack?: () => void;
}

export function RecipientFlow({ inviteId, onGoBack }: RecipientFlowProps) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Flow State
  // 1: Proposal Screen, 2: Select Day, 3: Select Venue, 4: Final Celebration
  const [step, setStep] = useState(1);
  const [proposalAccepted, setProposalAccepted] = useState(false);

  // Choices State
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedVenue, setSelectedVenue] = useState<string | null>(null);

  // Submission / Email response tracking
  const [submitting, setSubmitting] = useState(false);
  const [notified, setNotified] = useState(false);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [notifyTestLink, setNotifyTestLink] = useState<string | null>(null);

  // Dodging state for NO Button
  const [noPosition, setNoPosition] = useState({ left: '60%', top: '65%' });
  const [isDodging, setIsDodging] = useState(false);

  // Match and load the invitation
  useEffect(() => {
    async function loadInvitation() {
      setLoading(true);
      setError(null);
      try {
        console.log(`[Firestore] Fetching invitation detail: invitations/${inviteId}`);
        const snap = await getDoc(doc(db, 'invitations', inviteId));
        if (snap.exists()) {
          setInvitation(snap.data() as Invitation);
        } else {
          setError('We could not find this invitation. Standard reason: The code in the URL is incorrect, or the sender removed it.');
        }
      } catch (err) {
        console.error("Firestore Invitation Fetch Failed:", err);
        setError('Error connecting to Server Firestore. Please verify internet connection.');
      } finally {
        setLoading(false);
      }
    }
    loadInvitation();
  }, [inviteId]);

  // Handle Playful Escaping No Button
  const dodgeNoButton = () => {
    setIsDodging(true);
    // Move inside the container (e.g. left: 10%-80%, top: 40%-80%)
    const randomLeft = Math.floor(Math.random() * 70 + 10);
    const randomTop = Math.floor(Math.random() * 45 + 35);
    
    setNoPosition({
      left: `${randomLeft}%`,
      top: `${randomTop}%`
    });
  };

  const handleAcceptProposal = () => {
    setProposalAccepted(true);
    // Transition after celebration animation
    setTimeout(() => {
      setStep(2);
    }, 2800);
  };

  const handleSelectDay = (day: string) => {
    setSelectedDay(day);
    // Proceed automatically
    setTimeout(() => {
      setStep(3);
    }, 800);
  };

  const handleSelectVenue = async (venue: string) => {
    setSelectedVenue(venue);
    setSubmitting(true);
    setStep(4);

    const resId = `res_${Math.random().toString(36).substr(2, 9)}`;
    const acceptTime = new Date().toISOString();

    const responsePayload = {
      id: resId,
      invitationId: inviteId,
      girlName: invitation?.girlName || 'Someone special',
      selectedDay: selectedDay || '',
      selectedVenue: venue,
      acceptedAt: acceptTime
    };

    try {
      // 1. Submit response to Firestore responses collection
      console.log(`[Firestore] Writing acceptance response to responses/${resId}`);
      await setDoc(doc(db, 'responses', resId), responsePayload);

      // 2. Transmit results via Email api route
      console.log(`[Email Gateway] Transmitting results to sender: ${invitation?.senderEmail}`);
      const notifyResponse = await fetch('/api/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          girlName: invitation?.girlName || '',
          selectedDay: selectedDay || '',
          selectedVenue: venue,
          senderEmail: invitation?.senderEmail,
          invitationId: inviteId
        })
      });

      if (notifyResponse.ok) {
        const notifyData = await notifyResponse.json();
        setNotified(true);
        if (notifyData.previewUrl) {
          setNotifyTestLink(notifyData.previewUrl);
        }
      } else {
        console.error('[Email Gateway] Notification returned bad status');
      }
    } catch (err) {
      console.error('[Recipient Submission Error]', err);
      setResponseError('Response saved successfully in database, however notifications service returned offline mode.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 min-h-[350px] space-y-4 text-center">
        <motion.div
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
          className="text-pink-500"
        >
          <Heart size={48} className="fill-pink-500" />
        </motion.div>
        <span className="text-sm font-sans font-medium text-pink-700 animate-pulse">Loading Date Invitation...</span>
      </div>
    );
  }

  if (error || !invitation) {
    return (
      <div className="bg-white rounded-[40px] p-8 border border-[#FDE7E9] text-center space-y-5 shadow-[0_20px_50px_rgba(183,110,121,0.15)] max-w-lg mx-auto">
        <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle size={24} />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold font-sans tracking-tight text-gray-900">Oops, No Invitation found</h2>
          <p className="text-sm text-gray-500">{error || 'An error occurred while load data.'}</p>
        </div>
        {onGoBack && (
          <button
            onClick={onGoBack}
            className="px-5 py-2.5 bg-[#B76E79] text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-[#8C5B5B] transition flex items-center gap-2 mx-auto cursor-pointer"
          >
            Create Your Own Invitation
          </button>
        )}
      </div>
    );
  }

  const girlNameDisplay = invitation.girlName ? invitation.girlName : '';

  return (
    <div className="relative min-h-[440px] flex items-center justify-center py-4">
      <AnimatePresence mode="wait">
        
        {/* Step 1: Proposal Screen */}
        {step === 1 && (
          <motion.div
            key="proposal-step"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="w-full max-w-md bg-white rounded-[40px] border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.15)] relative overflow-hidden min-h-[420px] flex flex-col justify-between"
          >
            {/* Status Bar / Progress inside Geometric Balance Card */}
            <div className="px-8 pt-8 pb-3 flex justify-between items-center select-none border-b border-[#FDE7E9]/50">
              <div className="flex space-x-2">
                <div className="w-2 h-2 rounded-full bg-[#B76E79]"></div>
                <div className="w-2 h-2 rounded-full bg-[#F3D1D6]"></div>
                <div className="w-2 h-2 rounded-full bg-[#F3D1D6]"></div>
              </div>
              <span className="text-[10px] uppercase tracking-widest text-[#B76E79] font-bold">
                {girlNameDisplay ? `Inviting ${girlNameDisplay}` : 'Private Invitation'}
              </span>
            </div>
            
            <div className="text-center px-8 pt-6 pb-2 flex-grow flex flex-col justify-center items-center">
              {/* Decorative Icon */}
              <div className="w-16 h-16 bg-[#FFF0F2] rounded-3xl flex items-center justify-center mb-6">
                <Heart size={28} className="text-[#B76E79] fill-[#B76E79]/20" />
              </div>

              <h2 className="text-[12px] uppercase tracking-[0.25em] text-[#C58D8D] mb-3 font-semibold">
                You have a new message
              </h2>
              
              <h1 className="text-[30px] sm:text-[32px] leading-tight font-serif text-[#4A3B3B] mb-4 font-normal">
                {girlNameDisplay ? (
                  <>
                    {girlNameDisplay}, will you go out on a <span className="italic">date</span> with me?
                  </>
                ) : (
                  <>
                    Will you go out on a <span className="italic">date</span> with me?
                  </>
                )}
              </h1>

              {invitation.message && (
                <div className="mt-2 mb-6 p-4 bg-[#FFF0F2]/50 border border-[#FDE7E9] rounded-2xl text-[#8C5B5B] text-sm italic relative w-full text-center">
                  <span className="absolute -top-3 left-6 text-2xl text-[#B76E79] opacity-40">“</span>
                  <p className="px-2 leading-relaxed font-sans">{invitation.message}</p>
                </div>
              )}
            </div>

            {/* Proposal buttons container */}
            <div className="relative h-44 px-8 pb-8 flex flex-col justify-end">
              <AnimatePresence>
                {proposalAccepted ? (
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="absolute inset-x-8 bottom-8 flex flex-col items-center justify-center space-y-3"
                  >
                    <div className="text-4xl animate-bounce">💖</div>
                    <h3 className="text-2xl font-normal text-[#B76E79] font-serif">Yay! Let's plan our date ❤️</h3>
                    <p className="text-[10px] uppercase tracking-wider text-[#C58D8D] animate-pulse">Scheduling calendar loading...</p>
                  </motion.div>
                ) : (
                  <>
                    {/* YES BUTTON: Stays fixed and clickable */}
                    <button
                      onClick={handleAcceptProposal}
                      type="button"
                      className="absolute left-1/2 -translate-x-[110%] bottom-10 w-28 py-4 bg-[#B76E79] hover:bg-[#8C5B5B] text-white rounded-2xl font-bold text-xs tracking-widest uppercase transition-all flex items-center justify-center gap-1 hover:scale-105 cursor-pointer shadow-lg shadow-[#B76E79]/20"
                    >
                      YES ❤️
                    </button>

                    {/* ESCAPING NO BUTTON: Moves around dynamically */}
                    <motion.button
                      layout
                      onMouseEnter={dodgeNoButton}
                      onTouchStart={dodgeNoButton}
                      onClick={dodgeNoButton}
                      style={{
                        position: isDodging ? 'absolute' : 'absolute',
                        left: isDodging ? noPosition.left : '54%',
                        top: isDodging ? noPosition.top : '60%',
                        transform: isDodging ? 'translate(-50%, -50%)' : 'none'
                      }}
                      transition={{ type: 'spring', stiffness: 220, damping: 14 }}
                      type="button"
                      className="w-28 py-4 bg-white border-2 border-[#FDE7E9] hover:bg-[#FFF0F2] text-[#B76E79] rounded-2xl font-bold text-xs tracking-widest uppercase block text-center cursor-pointer shadow-xs transition-colors"
                    >
                      NO 🙈
                    </motion.button>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Passive Celebration Effects overlay */}
            <CelebrationEffects active={proposalAccepted} type="hearts" />
          </motion.div>
        )}

        {/* Step 2: Select Day */}
        {step === 2 && (
          <motion.div
            key="day-step"
            initial={{ opacity: 0, x: 25 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -25 }}
            className="w-full max-w-md bg-white rounded-[40px] border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.15)] relative overflow-hidden"
          >
            {/* Status Bar / Progress */}
            <div className="px-8 pt-8 pb-3 flex justify-between items-center select-none border-b border-[#FDE7E9]/50">
              <div className="flex space-x-2">
                <div className="w-2 h-2 rounded-full bg-[#B76E79]"></div>
                <div className="w-2 h-2 rounded-full bg-[#B76E79]"></div>
                <div className="w-2 h-2 rounded-full bg-[#F3D1D6]"></div>
              </div>
              <span className="text-[10px] uppercase tracking-widest text-[#B76E79] font-bold">Select Day Choice</span>
            </div>

            <div className="p-8 sm:p-10 text-center space-y-6">
              <div className="w-16 h-16 bg-[#FFF0F2] text-[#B76E79] rounded-3xl flex items-center justify-center mx-auto">
                <Calendar size={28} />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-normal font-serif text-[#4A3B3B]">Which day works best?</h3>
                <p className="text-xs uppercase tracking-widest text-[#C58D8D] font-semibold">Select your preferred day</p>
              </div>

              <div className="space-y-3">
                {invitation.dates.map((day, idx) => (
                  <button
                    key={`${day}_${idx}`}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={`w-full py-4 px-5 text-xs font-bold uppercase tracking-widest rounded-2xl border transition-all cursor-pointer ${
                      selectedDay === day
                        ? 'bg-[#FFF0F2] border-[#B76E79] text-[#8C5B5B] font-extrabold shadow-sm'
                        : 'bg-white border-[#FDE7E9] text-[#C58D8D] hover:border-[#B76E79] hover:bg-[#FFF5F7]/30'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 3: Select Venue */}
        {step === 3 && (
          <motion.div
            key="venue-step"
            initial={{ opacity: 0, x: 25 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -25 }}
            className="w-full max-w-md bg-white rounded-[40px] border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.15)] relative overflow-hidden"
          >
            {/* Status Bar / Progress */}
            <div className="px-8 pt-8 pb-3 flex justify-between items-center select-none border-b border-[#FDE7E9]/50">
              <div className="flex space-x-2">
                <div className="w-2 h-2 rounded-full bg-[#B76E79]"></div>
                <div className="w-2 h-2 rounded-full bg-[#B76E79]"></div>
                <div className="w-2 h-2 rounded-full bg-[#B76E79]"></div>
              </div>
              <span className="text-[10px] uppercase tracking-widest text-[#B76E79] font-bold">Select Venue Choice</span>
            </div>

            <div className="p-8 sm:p-10 text-center space-y-6">
              <div className="w-16 h-16 bg-[#FFF0F2] text-[#B76E79] rounded-3xl flex items-center justify-center mx-auto">
                <MapPin size={28} />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-normal font-serif text-[#4A3B3B]">Where would you like us to go?</h3>
                <p className="text-xs uppercase tracking-widest text-[#C58D8D] font-semibold">Select your preferred venue choice</p>
              </div>

              <div className="space-y-3">
                {invitation.venues.map((venue, idx) => (
                  <button
                    key={`${venue}_${idx}`}
                    type="button"
                    onClick={() => handleSelectVenue(venue)}
                    className="w-full py-4 px-5 text-sm font-semibold rounded-2xl border bg-white border-[#FDE7E9] text-[#8C5B5B] hover:border-[#B76E79] hover:bg-[#FFF0F2] transition text-left flex items-center gap-2.5 shadow-2xs cursor-pointer"
                  >
                    <span className="w-2 h-2 bg-[#B76E79] rounded-full shrink-0 animate-pulse" />
                    <span className="flex-1 text-[#4A3B3B]">{venue}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 4: Final Celebration */}
        {step === 4 && (
          <motion.div
            key="final-step"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md bg-white rounded-[40px] p-6 sm:p-10 border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.15)] text-center space-y-6 relative overflow-hidden"
          >
            <CelebrationEffects active={true} type="full" />

            <div className="space-y-3 relative z-10 pt-4">
              <span className="inline-block animate-pulse text-4xl mb-2">🎉 ❤️ 🎉</span>
              <h2 className="text-[34px] font-normal font-serif text-[#B76E79] leading-tight">It's a Date! ❤️</h2>
              <p className="text-xs uppercase tracking-widest text-[#C58D8D] font-semibold">
                An email alert is flying out to let him know.
              </p>
            </div>

            {/* Selection Card Recap */}
            <div className="bg-[#FFF0F2]/80 border border-dashed border-[#FDE7E9] rounded-2xl p-5 relative z-10 space-y-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#B76E79]">Date Plan Confirmed</p>
              
              <div className="grid grid-cols-2 divide-x divide-[#FDE7E9] font-sans text-left">
                <div className="px-3">
                  <span className="text-[9px] uppercase tracking-wider text-gray-400 font-semibold">Day Selected</span>
                  <div className="text-sm font-bold text-[#4A3B3B] mt-1 flex items-center gap-1.5">
                    <Calendar size={14} className="text-[#B76E79]" /> {selectedDay}
                  </div>
                </div>
                <div className="px-3">
                  <span className="text-[9px] uppercase tracking-wider text-gray-400 font-semibold">Confirmed Venue</span>
                  <div className="text-sm font-bold text-[#4A3B3B] mt-1 flex items-center gap-1.5 truncate" title={selectedVenue || ''}>
                    <MapPin size={14} className="text-[#B76E79]" /> {selectedVenue}
                  </div>
                </div>
              </div>
            </div>

            {/* Email send status tracking for local debugging & rich feedback */}
            <div className="relative z-10 text-xs text-sans pt-2 border-t border-[#FDE7E9] text-[#C58D8D] font-medium flex flex-col items-center gap-1.5">
              {submitting ? (
                <div className="flex items-center gap-1.5">
                  <RefreshCw size={12} className="animate-spin text-[#B76E79]" />
                  <span>Submitting selections & alerting sender...</span>
                </div>
              ) : notified ? (
                <div className="flex flex-col items-center gap-2 w-full">
                  <div className="flex items-center gap-1.5 text-green-700 font-bold bg-green-50 px-2.5 py-1 border border-green-100 rounded-lg text-xs justify-center w-full">
                    <CheckCircle size={14} /> Response dispatched to {invitation.senderEmail}!
                  </div>
                  
                  {notifyTestLink && (
                    <a
                      href={notifyTestLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF0F2] hover:bg-[#F3D1D6] text-[#B76E79] font-bold border border-[#FDE7E9] rounded-lg text-xs animate-pulse"
                    >
                      <Mail size={12} /> View Sent Email Inbox <Flame size={12} />
                    </a>
                  )}
                </div>
              ) : responseError ? (
                <span className="text-orange-500 font-bold">{responseError}</span>
              ) : (
                <span className="text-gray-400">Stored in database successfully!</span>
              )}
            </div>

            {onGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                className="relative z-10 text-xs text-[#B76E79] hover:text-[#8C5B5B] font-bold flex items-center justify-center gap-1 mt-2 mx-auto cursor-pointer underline"
              >
                Create another invitation link &rarr;
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

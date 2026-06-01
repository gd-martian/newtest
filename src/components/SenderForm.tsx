import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { setDoc, doc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { Copy, Heart, Check, Plus, Trash2, Mail, Sparkles, Send, ExternalLink, Calendar, MapPin, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const DAYS_OF_WEEK = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];

const PRESET_VENUES = [
  'Cafe Javas',
  'Mediterraneo',
  'Acacia Mall Movie Night',
  'Botanical Gardens',
  'Sushi Dinner',
  'Sunset Picnic'
];

interface SavedInvitation {
  id: string;
  girlName: string;
  senderEmail: string;
  createdAt: string;
  selectedDay?: string;
  selectedVenue?: string;
  status: 'Pending' | 'Accepted';
}

export function SenderForm({ onSelectInvite }: { onSelectInvite: (id: string) => void }) {
  const [girlName, setGirlName] = useState('');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Friday', 'Saturday', 'Sunday']);
  const [venues, setVenues] = useState<string[]>(['Cafe Javas']);
  const [senderEmail, setSenderEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Success state
  const [createdInviteId, setCreatedInviteId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Sent invitations tracking state (saved in local storage)
  const [sentInvites, setSentInvites] = useState<SavedInvitation[]>([]);

  // Load sent invites from local storage and poll status
  useEffect(() => {
    const saved = localStorage.getItem('my_date_invites');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as SavedInvitation[];
        setSentInvites(parsed);
        
        // Listen to live updates of responses for each sent invitation
        parsed.forEach((invite) => {
          const q = query(
            collection(db, 'responses'),
            where('invitationId', '==', invite.id)
          );
          
          const unsubscribe = onSnapshot(q, (snapshot) => {
            if (!snapshot.empty) {
              const responseData = snapshot.docs[0].data();
              setSentInvites((current) =>
                current.map((item) =>
                  item.id === invite.id
                    ? {
                        ...item,
                        status: 'Accepted',
                        selectedDay: responseData.selectedDay,
                        selectedVenue: responseData.selectedVenue
                      }
                    : item
                )
              );
            }
          }, (err) => {
            console.error("Error updates:", err);
          });
          
          return () => unsubscribe();
        });
      } catch (e) {
        console.error('Failed to parse local invites storage', e);
      }
    }
  }, []);

  // Sync to local storage when list updates
  useEffect(() => {
    if (sentInvites.length > 0) {
      localStorage.setItem('my_date_invites', JSON.stringify(sentInvites));
    }
  }, [sentInvites]);

  // Handle preset emails
  useEffect(() => {
    // Attempt to prefill default email from workspace metadata if logical
    setSenderEmail('marting.tagera@gmail.com');
  }, []);

  const handleAddVenue = () => {
    setVenues([...venues, '']);
  };

  const handleRemoveVenue = (index: number) => {
    if (venues.length === 1) return;
    setVenues(venues.filter((_, i) => i !== index));
  };

  const handleVenueChange = (index: number, val: string) => {
    const next = [...venues];
    next[index] = val;
    setVenues(next);
  };

  const handleToggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length === 1) return; // Must have at least 1
      setSelectedDays(selectedDays.filter(d => d !== day));
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  const generateInviteCode = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Basic Validations
    if (!senderEmail.trim() || !senderEmail.includes('@')) {
      setError('Please provide a valid sender email for accepting updates');
      setLoading(false);
      return;
    }

    const filteredVenues = venues.map(v => v.trim()).filter(v => v !== '');
    if (filteredVenues.length === 0) {
      setError('Please supply at least one venue choice');
      setLoading(false);
      return;
    }

    if (selectedDays.length === 0) {
      setError('Please select at least one day choice');
      setLoading(false);
      return;
    }

    const inviteId = generateInviteCode();
    const cleanEmail = senderEmail.trim();
    const cleanGirlName = girlName.trim();
    const cleanMsg = message.trim();

    const docPayload = {
      id: inviteId,
      girlName: cleanGirlName,
      dates: selectedDays,
      venues: filteredVenues,
      senderEmail: cleanEmail,
      message: cleanMsg,
      createdAt: new Date().toISOString()
    };

    try {
      console.log(`[Firestore] Attempting to write invitation with ID: ${inviteId}`);
      await setDoc(doc(db, 'invitations', inviteId), docPayload);
      
      // Update success state
      setCreatedInviteId(inviteId);
      
      // Append to tracking list
      const newSavedItem: SavedInvitation = {
        id: inviteId,
        girlName: cleanGirlName,
        senderEmail: cleanEmail,
        createdAt: docPayload.createdAt,
        status: 'Pending'
      };
      setSentInvites((prev) => [newSavedItem, ...prev]);

      // Zero out form inputs for future invites
      setGirlName('');
      setVenues(['Cafe Javas']);
      setMessage('');
    } catch (err) {
      console.error("Firestore Invitation Create Failed:", err);
      try {
        handleFirestoreError(err, OperationType.CREATE, `invitations/${inviteId}`);
      } catch (detailedError: any) {
        setError(detailedError.message || 'Database write denied. Review security rules.');
      }
    } finally {
      setLoading(false);
    }
  };

  const shareUrl = createdInviteId 
    ? `${window.location.origin}?invite=${createdInviteId}` 
    : '';

  const copyToClipboard = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const getWhatsAppLink = () => {
    const text = createdInviteId 
      ? `Hey! I made a personalized webpage just for you... Will you check it out? ❤️ ${shareUrl}`
      : '';
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-12">
      <AnimatePresence mode="wait">
        {!createdInviteId ? (
          <motion.div
            key="invite-form"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-white rounded-[40px] p-6 sm:p-10 border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.15)]"
          >
            <div className="text-center mb-8">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest text-[#B76E79] bg-[#FFF0F2] border border-[#FDE7E9] mb-3">
                <Heart size={10} className="fill-[#B76E79] text-[#B76E79]" /> Date invitation Generator
              </span>
              <h1 className="text-[32px] font-normal font-serif text-[#4A3B3B] leading-tight">
                Ask Her Out on a <span className="italic">Date</span> ✨
              </h1>
              <p className="text-xs uppercase tracking-widest text-[#C58D8D] mt-2 font-semibold">
                Configure a beautiful, interactive, and playful date proposal link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Girl Name */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#C58D8D] mb-2">
                  Her Name <span className="text-gray-400 font-normal lowercase">(Optional, but recommended)</span>
                </label>
                <input
                  type="text"
                  value={girlName}
                  onChange={(e) => setGirlName(e.target.value)}
                  placeholder="e.g. Amanda"
                  className="w-full px-4 py-3 rounded-xl border border-[#FDE7E9] focus:ring-2 focus:ring-[#F3D1D6] focus:border-[#B76E79] outline-hidden transition text-sm text-[#4A3B3B]"
                />
              </div>

              {/* Day Choices */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#C58D8D] mb-2">
                  Which Days can She Choose From? <span className="text-[#B76E79]">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const isSelected = selectedDays.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => handleToggleDay(day)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border transition ${
                          isSelected
                            ? 'bg-[#FFF0F2] border-[#B76E79] text-[#8C5B5B] font-bold'
                            : 'bg-white border-[#FDE7E9] text-[#C58D8D] hover:border-[#B76E79]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Venue Options */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#C58D8D]">
                    Venue Options <span className="text-[#B76E79]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddVenue}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#B76E79] hover:text-[#8C5B5B] transition"
                  >
                    <Plus size={14} /> Add Choice
                  </button>
                </div>
                <div className="space-y-3">
                  {venues.map((venue, idx) => (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={idx}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={venue}
                        onChange={(e) => handleVenueChange(idx, e.target.value)}
                        placeholder={`Venue Choice #${idx + 1} (e.g. Cafe Javas)`}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-[#FDE7E9] focus:ring-2 focus:ring-[#F3D1D6] focus:border-[#B76E79] outline-hidden transition text-sm text-[#4A3B3B]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveVenue(idx)}
                        disabled={venues.length === 1}
                        className="px-3 rounded-xl border border-[#FDE7E9] text-gray-400 hover:text-[#B76E79] disabled:opacity-40 hover:bg-[#FFF0F2] transition"
                      >
                        <Trash2 size={16} />
                      </button>
                    </motion.div>
                  ))}
                </div>

                {/* Preset Suggestions */}
                <div className="mt-2.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 block mb-1.5">Preset suggestions:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_VENUES.map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => {
                          const emptyIdx = venues.indexOf('');
                          if (emptyIdx !== -1) {
                            handleVenueChange(emptyIdx, preset);
                          } else if (!venues.includes(preset)) {
                            setVenues([...venues, preset]);
                          }
                        }}
                        className="px-2 py-1 bg-white border border-[#FDE7E9] rounded-md text-[11px] text-[#C58D8D] hover:bg-[#FFF0F2] hover:border-[#B76E79] transition cursor-pointer"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sender Email */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#C58D8D] mb-2">
                  Your Email Address <span className="text-[#B76E79]">*</span>
                  <span className="text-gray-400 text-[10px] normal-case block font-normal mt-0.5">Used to immediately relay her day/venue selections</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 text-gray-400" size={18} />
                  <input
                    type="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#FDE7E9] focus:ring-2 focus:ring-[#F3D1D6] focus:border-[#B76E79] outline-hidden transition text-sm text-[#4A3B3B]"
                    required
                  />
                </div>
              </div>

              {/* Optional Custom Message */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#C58D8D] mb-2">
                  Personal Message <span className="text-gray-400 font-normal lowercase">(Optional)</span>
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Add a sweet personalized touch e.g., Let's grab dinner! I genuinely enjoy spend time with you."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-[#FDE7E9] focus:ring-2 focus:ring-[#F3D1D6] focus:border-[#B76E79] outline-hidden transition text-sm text-[#4A3B3B] resize-none"
                />
              </div>

              {/* Error messages */}
              {error && (
                <div className="p-3.5 bg-[#FFF0F2] border border-[#FDE7E9] text-[#8C5B5B] text-xs rounded-xl font-semibold">
                  ⚠️ {error}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#B76E79] text-white py-4 px-6 rounded-2xl text-sm font-bold tracking-widest shadow-lg shadow-[#B76E79]/20 hover:translate-y-[-2px] hover:bg-[#8C5B5B] active:translate-y-[0px] active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Sparkles size={18} /> GENERATE DATE INVITATION
                  </>
                )}
              </button>
            </form>
          </motion.div>
        ) : (
          <motion.div
            key="success-card"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-[40px] p-6 sm:p-10 border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.15)] text-center space-y-6"
          >
            <div className="w-20 h-20 bg-[#FFF0F2] rounded-3xl flex items-center justify-center mx-auto text-[#B76E79] animate-bounce mb-4">
              <Heart size={36} className="fill-[#B76E79] text-[#B76E79]" />
            </div>

            <div className="space-y-2">
              <h2 className="text-[32px] font-serif text-[#4A3B3B] leading-tight font-normal">Your Invitation is Live! 🥳</h2>
              <p className="text-xs uppercase tracking-widest text-[#C58D8D] mt-2 font-semibold">
                Send this beautiful, personalized URL to her.
              </p>
            </div>

            {/* Link Box */}
            <div className="p-3 bg-white border border-[#FDE7E9] rounded-xl flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 bg-transparent border-0 outline-hidden select-all text-xs font-mono text-gray-600 font-medium px-1 overflow-x-auto"
              />
              <button
                onClick={copyToClipboard}
                className="shrink-0 p-2 bg-white hover:bg-[#FFF0F2] border border-[#FDE7E9] hover:border-[#B76E79] text-[#B76E79] rounded-lg transition active:scale-95 text-xs font-bold uppercase tracking-widest flex items-center gap-1.5"
              >
                {copiedLink ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>

            {/* Sharing Helpers */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <a
                href={getWhatsAppLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-3 bg-green-500 hover:bg-green-600 text-white rounded-xl text-xs font-bold tracking-widest uppercase transition flex items-center justify-center gap-2"
              >
                WhatsApp
              </a>
              <button
                onClick={() => onSelectInvite(createdInviteId)}
                className="px-4 py-3 border border-[#FDE7E9] bg-[#FFF0F2] hover:bg-[#F3D1D6] text-[#B76E79] rounded-xl text-xs font-bold tracking-widest uppercase transition flex items-center justify-center gap-2"
              >
                Preview Mode
              </button>
            </div>

            <button
              onClick={() => setCreatedInviteId(null)}
              className="text-xs text-[#C58D8D] hover:text-[#B76E79] font-semibold underline block mx-auto pt-2"
            >
              Create another date invitation
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Invitations Tracker Admin Console Section */}
      <div className="bg-white rounded-[40px] p-6 sm:p-8 border border-[#FDE7E9] shadow-[0_20px_50px_rgba(183,110,121,0.06)] space-y-4">
        <h3 className="text-lg font-bold font-sans tracking-tight text-[#4A3B3B] flex items-center gap-2">
          <Calendar size={18} className="text-[#B76E79]" /> My Invitations Status Tracker
        </h3>
        <p className="text-xs text-[#C58D8D]">
          This system uses real-time WebSockets to monitor if she opens and accepts your proposal.
        </p>

        {sentInvites.length === 0 ? (
          <div className="text-center py-8 bg-[#FFF5F7]/30 border border-dashed border-[#FDE7E9] rounded-2xl text-gray-400 text-xs text-sans">
            Created invitations will show up here in real-time.
          </div>
        ) : (
          <div className="divide-y divide-[#FDE7E9] max-h-[300px] overflow-y-auto pr-1">
            {sentInvites.map((invite) => (
              <div key={invite.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sans">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#4A3B3B]">To: {invite.girlName || 'Someone Special'}</span>
                    <span className="text-[10px] bg-[#FFF0F2] px-1.5 py-0.5 rounded-md font-mono font-medium text-[#B76E79]">ID: {invite.id}</span>
                  </div>
                  <div className="text-xs text-sans mt-1 flex flex-col gap-1 text-[#8C5B5B]">
                    <span>Created: {new Date(invite.createdAt).toLocaleDateString()}</span>
                    {invite.status === 'Accepted' && (
                      <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded-md">
                          <Calendar size={10} /> {invite.selectedDay}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FFF0F2] text-[#B76E79] border border-[#FDE7E9] rounded-md">
                          <MapPin size={10} /> {invite.selectedVenue}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                    invite.status === 'Accepted'
                      ? 'bg-green-50 text-green-700 border-green-200'
                      : 'bg-yellow-50 text-yellow-700 border-yellow-200 animate-pulse'
                  }`}>
                    {invite.status === 'Accepted' ? 'Accepted ❤️' : 'Pending...'}
                  </span>
                  
                  <button
                    onClick={() => onSelectInvite(invite.id)}
                    className="p-2 border border-[#FDE7E9] hover:border-[#B76E79] hover:bg-[#FFF5F7]/30 rounded-lg text-gray-500 hover:text-[#B76E79] transition cursor-pointer"
                    title="View invitation"
                    type="button"
                  >
                    <Eye size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

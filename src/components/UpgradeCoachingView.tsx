import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  PlusCircle,
  Receipt,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STUDIO_IMAGES } from '../data/seedData';
import { TRAINER_WHATSAPP_NUMBER } from '../firebase';
import {
  DAYS_OF_WEEK,
  DayOfWeek,
  GOAL_LABELS,
  PREFERRED_TIME_SLOTS,
  PreferredTimeSlot,
} from '../types';
import {
  buildEnquiryAcknowledgementMessage,
  formatDisplayDate,
  formatEnquiryReferenceId,
  normalizeWhatsAppDigits,
} from '../utils/acknowledgement';
import { getApiUrl } from '../utils/nativeBridge';

type AcknowledgementDeliveryStatus =
  | 'idle'
  | 'sending'
  | 'sent'
  | 'not_configured'
  | 'error';

interface SubmittedEnquiryConfirmation {
  enquiryId: string;
  referenceId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  primaryGoal: string;
  message: string;
  preferredDays: DayOfWeek[];
  preferredTimeSlots: PreferredTimeSlot[];
  preferredStartDate: string;
  availabilityNotes: string;
  submittedAt: string;
  preparedMessage: string;
  deliveryStatus: AcknowledgementDeliveryStatus;
  deliveryError?: string;
}

interface AcknowledgeApiResponse {
  status?: 'sent' | 'not_configured' | 'failed' | 'error';
  channel?: string;
  referenceId?: string;
  messageId?: string;
  preparedMessage?: string;
  alreadyProcessed?: boolean;
  error?: string;
}

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function UpgradeCoachingView() {
  const { firebaseUser, profile, submitCoachingInquiry, coachingInquiries, showToast } = useApp();

  const todayIsoDate = useMemo(() => getLocalTodayIsoDate(), []);

  const [fullName, setFullName] = useState(profile?.displayName || '');
  const [email, setEmail] = useState(
    profile?.email && profile.email !== 'user@fitjourney.app' ? profile.email : ''
  );
  const [whatsapp, setWhatsapp] = useState(profile?.whatsappNumber || '');
  const [primaryGoal, setPrimaryGoal] = useState(
    profile ? GOAL_LABELS[profile.goal] : 'Fat Loss & Conditioning'
  );
  const [message, setMessage] = useState('');

  // Feature 1: Preferred Training Availability state
  const [preferredDays, setPreferredDays] = useState<DayOfWeek[]>([]);
  const [preferredTimeSlots, setPreferredTimeSlots] = useState<PreferredTimeSlot[]>([]);
  const [preferredStartDate, setPreferredStartDate] = useState('');
  const [availabilityNotes, setAvailabilityNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<SubmittedEnquiryConfirmation | null>(null);
  const [copiedAck, setCopiedAck] = useState(false);

  // Synchronous guards to strictly prevent duplicate submissions and duplicate acknowledgement triggers
  const submittingRef = useRef(false);
  const acknowledgedIdsRef = useRef<Set<string>>(new Set());
  const recentSubmissionFingerprintsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (!profile) return;
    setFullName((prev) => prev || profile.displayName || '');
    setEmail((prev) =>
      prev || (profile.email && profile.email !== 'user@fitjourney.app' ? profile.email : '')
    );
    setWhatsapp((prev) => prev || profile.whatsappNumber || '');
  }, [profile]);

  const myInquiries = coachingInquiries.filter((inq) => inq.userId === profile?.uid);

  const directWhatsappText = encodeURIComponent(
    `Hi Coach Raj, I would like to enquire about 1-on-1 Personal Training on FIT JOURNEY. My main goal is ${primaryGoal || 'getting fit'}.`
  );
  const directWhatsappHref = `https://wa.me/${TRAINER_WHATSAPP_NUMBER}?text=${directWhatsappText}`;

  const togglePreferredDay = (day: DayOfWeek) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const togglePreferredTimeSlot = (slot: PreferredTimeSlot) => {
    setPreferredTimeSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  };

  const handleCopyAcknowledgement = async () => {
    if (!confirmation) return;
    try {
      await navigator.clipboard.writeText(confirmation.preparedMessage);
      setCopiedAck(true);
      showToast('Acknowledgement message copied.');
      window.setTimeout(() => setCopiedAck(false), 2400);
    } catch {
      showToast('Could not copy message automatically.');
    }
  };

  const triggerAcknowledgementProcess = async (record: SubmittedEnquiryConfirmation) => {
    // Strictly prevent duplicate acknowledgement API calls for the same enquiry
    if (acknowledgedIdsRef.current.has(record.enquiryId)) {
      return;
    }
    acknowledgedIdsRef.current.add(record.enquiryId);

    // If not signed in with a live Firebase session (e.g. preview mode), fall back honestly without calling backend
    if (!firebaseUser) {
      setConfirmation((curr) =>
        curr && curr.enquiryId === record.enquiryId
          ? { ...curr, deliveryStatus: 'not_configured' }
          : curr
      );
      return;
    }

    setConfirmation((curr) =>
      curr && curr.enquiryId === record.enquiryId
        ? { ...curr, deliveryStatus: 'sending', deliveryError: undefined }
        : curr
    );

    try {
      const idToken = await firebaseUser.getIdToken();
      const response = await fetch(getApiUrl('/api/enquiries/acknowledge'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          enquiryId: record.enquiryId,
          fullName: record.fullName,
          whatsapp: record.whatsapp,
          primaryGoal: record.primaryGoal,
          message: record.message,
          preferredDays: record.preferredDays,
          preferredTimeSlots: record.preferredTimeSlots,
          preferredStartDate: record.preferredStartDate,
          availabilityNotes: record.availabilityNotes,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as AcknowledgeApiResponse;

      if (response.ok && data.status === 'sent') {
        setConfirmation((curr) =>
          curr && curr.enquiryId === record.enquiryId
            ? {
                ...curr,
                preparedMessage: data.preparedMessage || curr.preparedMessage,
                deliveryStatus: 'sent',
              }
            : curr
        );
        return;
      }

      if (response.ok && data.status === 'not_configured') {
        setConfirmation((curr) =>
          curr && curr.enquiryId === record.enquiryId
            ? {
                ...curr,
                preparedMessage: data.preparedMessage || curr.preparedMessage,
                deliveryStatus: 'not_configured',
              }
            : curr
        );
        return;
      }

      setConfirmation((curr) =>
        curr && curr.enquiryId === record.enquiryId
          ? {
              ...curr,
              deliveryStatus: 'error',
              deliveryError:
                data.error ||
                'Automated WhatsApp delivery could not be completed. You can copy your acknowledgement message below.',
            }
          : curr
      );
    } catch {
      setConfirmation((curr) =>
        curr && curr.enquiryId === record.enquiryId
          ? {
              ...curr,
              deliveryStatus: 'not_configured',
            }
          : curr
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Synchronous lock prevents rapid double-taps or duplicate form submissions
    if (submittingRef.current) return;

    setSubmitError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedWhatsapp = whatsapp.trim();
    const trimmedGoal = primaryGoal.trim();
    const trimmedNotes = message.trim();
    const trimmedStartDate = preferredStartDate.trim();
    const trimmedAvailabilityNotes = availabilityNotes.trim();

    if (trimmedName.length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setSubmitError('Please enter a valid email address.');
      return;
    }

    const normalizedDigits = normalizeWhatsAppDigits(trimmedWhatsapp);
    if (normalizedDigits.length < 10 || normalizedDigits.length > 15) {
      setSubmitError('Please enter a valid WhatsApp number (10 to 15 digits).');
      return;
    }
    if (trimmedGoal.length < 2) {
      setSubmitError('Please enter your primary fitness goal.');
      return;
    }
    if (trimmedStartDate && trimmedStartDate < todayIsoDate) {
      setSubmitError('Preferred start date cannot be in the past. Please choose today or a future date.');
      return;
    }

    // Order days consistently Mon -> Sun
    const orderedDays = DAYS_OF_WEEK.filter((d) => preferredDays.includes(d));
    const orderedTimeSlots = PREFERRED_TIME_SLOTS.filter((s) => preferredTimeSlots.includes(s));

    // Duplicate submission fingerprint check (prevents resubmitting identical details within 5 minutes)
    const fingerprint = [
      normalizedDigits,
      trimmedGoal.toLowerCase(),
      trimmedNotes.toLowerCase(),
      orderedDays.join(','),
      orderedTimeSlots.join(','),
      trimmedStartDate,
      trimmedAvailabilityNotes.toLowerCase(),
    ].join('|');

    const lastSubmittedAt = recentSubmissionFingerprintsRef.current.get(fingerprint);
    if (lastSubmittedAt && Date.now() - lastSubmittedAt < 5 * 60 * 1000) {
      setSubmitError(
        'This exact Personal Training enquiry was already submitted. Please wait before submitting the same request again or update your details.'
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      // 1. Save enquiry in existing Firestore coachingInquiries collection
      const created = await submitCoachingInquiry({
        fullName: trimmedName,
        email: trimmedEmail,
        whatsapp: trimmedWhatsapp,
        selectedPackage: 'personal_training',
        primaryGoal: trimmedGoal,
        message: trimmedNotes,
        preferredDays: orderedDays,
        preferredTimeSlots: orderedTimeSlots,
        preferredStartDate: trimmedStartDate,
        availabilityNotes: trimmedAvailabilityNotes,
      });

      recentSubmissionFingerprintsRef.current.set(fingerprint, Date.now());

      const referenceId = formatEnquiryReferenceId(created.id);
      const submittedAt = new Date().toLocaleString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      // 2. Automatically prepare acknowledgement message containing client details & next steps
      const preparedMessage = buildEnquiryAcknowledgementMessage({
        enquiryId: created.id,
        fullName: created.fullName,
        whatsapp: created.whatsapp,
        primaryGoal: created.primaryGoal,
        message: created.message,
        preferredDays: orderedDays,
        preferredTimeSlots: orderedTimeSlots,
        preferredStartDate: trimmedStartDate,
        availabilityNotes: trimmedAvailabilityNotes,
        submittedAt,
      });

      const confirmationRecord: SubmittedEnquiryConfirmation = {
        enquiryId: created.id,
        referenceId,
        fullName: created.fullName,
        email: created.email,
        whatsapp: created.whatsapp,
        primaryGoal: created.primaryGoal,
        message: created.message,
        preferredDays: orderedDays,
        preferredTimeSlots: orderedTimeSlots,
        preferredStartDate: trimmedStartDate,
        availabilityNotes: trimmedAvailabilityNotes,
        submittedAt,
        preparedMessage,
        deliveryStatus: 'sending',
      };

      // 3. Immediately display the success confirmation screen
      setConfirmation(confirmationRecord);
      setMessage('');
      setPreferredDays([]);
      setPreferredTimeSlots([]);
      setPreferredStartDate('');
      setAvailabilityNotes('');

      // 4. Automatically trigger server acknowledgement check / WhatsApp Business API dispatch
      void triggerAcknowledgementProcess(confirmationRecord);
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Unable to submit your enquiry right now. Please try again or tap WhatsApp Directly below.';
      setSubmitError(msg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleStartNewEnquiry = () => {
    setConfirmation(null);
    setSubmitError(null);
    setCopiedAck(false);
  };

  return (
    <div className="space-y-6">
      {/* Compact Header Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-[#141418] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="text-xs font-medium text-[#C9A45C]">
              1-on-1 Personal Training · Coach Raj Ghosh
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white leading-tight [text-wrap:balance]">
              Enquire for Personal Training
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
              Want custom weekly workouts, personalized diet guidance, and direct check-ins with Coach Raj? Submit your details below to receive an instant acknowledgement and onboarding next steps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={directWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Coach Raj
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 relative aspect-[3/4] sm:aspect-[4/3] lg:aspect-auto lg:min-h-[340px] bg-[#0B0B0D]">
          <img
            src={STUDIO_IMAGES.trainerPortrait}
            alt="Coach Raj Ghosh — Certified Personal Trainer"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141418]/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#141418]/80 lg:via-transparent lg:to-transparent" />
        </div>
      </section>

      {/* Personal Training Enquiry Form OR Dedicated Success Confirmation Screen */}
      <section
        id="personal-training-enquiry"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        <div className="lg:col-span-7">
          {confirmation ? (
            <div
              role="status"
              aria-live="polite"
              className="bg-[#141418] border border-[#C9A45C]/45 rounded-2xl p-6 sm:p-7 space-y-5"
            >
              {/* Success Confirmation Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#C9A45C] flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5" />
                      Enquiry Submitted · Ref {confirmation.referenceId}
                    </div>
                    <h2 className="font-display text-xl font-semibold text-white">
                      Personal Training Enquiry Confirmed
                    </h2>
                  </div>
                </div>
                <span className="font-mono text-xs text-zinc-400 shrink-0 hidden sm:inline">
                  {confirmation.submittedAt}
                </span>
              </div>

              {/* Exact Required Confirmation Message */}
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-sm text-emerald-100 leading-relaxed">
                Thank you! Your Personal Training Enquiry has been successfully submitted. Our fitness coach will review your details and contact you shortly.
              </div>

              {/* Submitted Details & Preferred Training Availability Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#0B0B0D] border border-white/[0.08] text-xs">
                <div>
                  <div className="text-zinc-500">Client Name</div>
                  <div className="text-white font-medium mt-0.5">{confirmation.fullName}</div>
                </div>
                <div>
                  <div className="text-zinc-500">WhatsApp Number</div>
                  <div className="text-white font-mono mt-0.5">{confirmation.whatsapp}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Primary Fitness Goal</div>
                  <div className="text-white font-medium mt-0.5">{confirmation.primaryGoal}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Email</div>
                  <div className="text-zinc-300 mt-0.5 truncate">{confirmation.email}</div>
                </div>

                {(confirmation.preferredDays.length > 0 ||
                  confirmation.preferredTimeSlots.length > 0 ||
                  confirmation.preferredStartDate ||
                  confirmation.availabilityNotes) && (
                  <div className="sm:col-span-2 pt-3 mt-1 border-t border-white/[0.08] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A45C]">
                        Preferred Training Availability
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        Preferences only · Not a confirmed appointment
                      </span>
                    </div>

                    {confirmation.preferredDays.length > 0 && (
                      <div>
                        <div className="text-zinc-500">Preferred Training Days</div>
                        <div className="text-white font-medium mt-0.5">
                          {confirmation.preferredDays.join(', ')}
                        </div>
                      </div>
                    )}

                    {confirmation.preferredTimeSlots.length > 0 && (
                      <div>
                        <div className="text-zinc-500">Preferred Training Time</div>
                        <div className="text-white font-medium mt-0.5">
                          {confirmation.preferredTimeSlots.join(', ')}
                        </div>
                      </div>
                    )}

                    {confirmation.preferredStartDate && (
                      <div>
                        <div className="text-zinc-500">Preferred Start Date</div>
                        <div className="text-white font-mono mt-0.5">
                          {formatDisplayDate(confirmation.preferredStartDate)}
                        </div>
                      </div>
                    )}

                    {confirmation.availabilityNotes && (
                      <div>
                        <div className="text-zinc-500">Additional Availability Notes</div>
                        <div className="text-zinc-300 mt-0.5">{confirmation.availabilityNotes}</div>
                      </div>
                    )}
                  </div>
                )}

                {confirmation.message && (
                  <div className="sm:col-span-2 pt-2 border-t border-white/[0.06]">
                    <div className="text-zinc-500">Training Notes</div>
                    <div className="text-zinc-300 mt-0.5">{confirmation.message}</div>
                  </div>
                )}
              </div>

              {/* Honest WhatsApp Acknowledgement Delivery State */}
              <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C9A45C]">
                    Acknowledgement Summary
                  </span>
                  {confirmation.deliveryStatus === 'sending' && (
                    <span className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A45C]" />
                      Processing...
                    </span>
                  )}
                  {confirmation.deliveryStatus === 'sent' && (
                    <span className="text-xs font-medium text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Sent via WhatsApp API
                    </span>
                  )}
                  {(confirmation.deliveryStatus === 'not_configured' ||
                    confirmation.deliveryStatus === 'error') && (
                    <span className="text-xs text-zinc-400">Saved &amp; Ready</span>
                  )}
                </div>

                {confirmation.deliveryStatus === 'sending' && (
                  <p className="text-xs text-zinc-400">
                    Preparing your acknowledgement and checking automated WhatsApp delivery...
                  </p>
                )}

                {confirmation.deliveryStatus === 'sent' && (
                  <p className="text-xs text-emerald-300 leading-relaxed">
                    An automated WhatsApp acknowledgement has been sent to{' '}
                    <span className="font-mono font-medium text-white">{confirmation.whatsapp}</span>.
                  </p>
                )}

                {confirmation.deliveryStatus === 'not_configured' && (
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Your acknowledgement summary is ready below. You can copy it for your records while Coach Raj reviews your enquiry.
                  </p>
                )}

                {confirmation.deliveryStatus === 'error' && (
                  <div className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-lg p-3">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                    <span>
                      {confirmation.deliveryError ||
                        'Automated WhatsApp delivery could not be completed. You can copy your acknowledgement message below.'}
                    </span>
                  </div>
                )}

                {/* Prepared Acknowledgement Preview */}
                <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-300 leading-relaxed bg-[#141418] border border-white/[0.06] rounded-xl p-3.5 max-h-56 overflow-y-auto">
                  {confirmation.preparedMessage}
                </pre>
              </div>

              {/* Action Buttons (Gold WhatsApp Acknowledgement button removed per request) */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyAcknowledgement()}
                  className="min-h-[48px] px-4 py-3 rounded-xl bg-[#1B1B21] border border-white/10 text-sm font-medium text-zinc-200 hover:text-white flex items-center gap-2 whitespace-nowrap"
                >
                  {copiedAck ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copiedAck ? 'Message Copied' : 'Copy Acknowledgement'}
                </button>
                <button
                  type="button"
                  onClick={handleStartNewEnquiry}
                  className="min-h-[48px] px-4 py-3 rounded-xl border border-white/10 text-sm font-medium text-zinc-400 hover:text-white flex items-center gap-2 whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" />
                  Submit Another Enquiry
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="bg-[#141418] border border-white/[0.08] rounded-2xl p-6 space-y-6"
            >
              <div>
                <h2 className="font-display text-xl font-semibold text-white">
                  Personal Training Enquiry Form
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Share your goal, contact details, and preferred schedule — Coach Raj will connect with you personally.
                </p>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
                  <div>{submitError}</div>
                </div>
              )}

              {/* Client Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Full Name</label>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    disabled={submitting}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Email</label>
                  <input
                    type="email"
                    required
                    maxLength={150}
                    disabled={submitting}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">WhatsApp Number</label>
                  <input
                    type="tel"
                    required
                    maxLength={30}
                    disabled={submitting}
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Primary Goal</label>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    disabled={submitting}
                    value={primaryGoal}
                    onChange={(e) => setPrimaryGoal(e.target.value)}
                    placeholder="e.g. Fat Loss, Muscle Gain, Strength"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-300">
                    Training History, Injuries &amp; Notes (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    disabled={submitting}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your available equipment, past training experience, or injuries..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                  />
                </div>
              </div>

              {/* FEATURE 1: Preferred Training Availability */}
              <div className="pt-5 border-t border-white/[0.08] space-y-5">
                <div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#C9A45C]" />
                    <h3 className="font-display text-base font-semibold text-white">
                      Preferred Training Availability
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Select your preferred days, time windows, and start date. These are preferred availability details, not confirmed appointments.
                  </p>
                </div>

                {/* 1. Preferred Training Days */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Preferred Training Days
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DAYS_OF_WEEK.map((day) => {
                      const active = preferredDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          disabled={submitting}
                          onClick={() => togglePreferredDay(day)}
                          aria-pressed={active}
                          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center justify-center gap-1.5 ${
                            active
                              ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C] font-semibold'
                              : 'bg-[#0B0B0D] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                          } disabled:opacity-60`}
                        >
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{day}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Preferred Training Time */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C9A45C]" />
                    Preferred Training Time
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PREFERRED_TIME_SLOTS.map((slot) => {
                      const active = preferredTimeSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={submitting}
                          onClick={() => togglePreferredTimeSlot(slot)}
                          aria-pressed={active}
                          className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-medium border text-left transition-colors flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#C9A45C] font-semibold'
                              : 'bg-[#0B0B0D] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                          } disabled:opacity-60`}
                        >
                          <span>{slot}</span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Preferred Start Date & 4. Additional Availability Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="preferred-start-date"
                      className="text-xs font-medium text-zinc-300 block"
                    >
                      Preferred Start Date
                    </label>
                    <input
                      id="preferred-start-date"
                      type="date"
                      min={todayIsoDate}
                      disabled={submitting}
                      value={preferredStartDate}
                      onChange={(e) => setPreferredStartDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white [color-scheme:dark] focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label
                      htmlFor="availability-notes"
                      className="text-xs font-medium text-zinc-300 block"
                    >
                      Additional Availability Notes (optional)
                    </label>
                    <textarea
                      id="availability-notes"
                      rows={2}
                      maxLength={500}
                      disabled={submitting}
                      value={availabilityNotes}
                      onChange={(e) => setAvailabilityNotes(e.target.value)}
                      placeholder="Any specific timing preferences or scheduling requirements?"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C] disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] disabled:opacity-60 flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {submitting ? 'Submitting Enquiry...' : 'Submit Personal Training Enquiry'}
                </button>
                <a
                  href={directWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-5 py-3 rounded-xl border border-white/10 text-sm font-medium text-zinc-200 hover:border-[#C9A45C]/60 hover:text-[#C9A45C] flex items-center gap-2 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Directly
                </a>
              </div>
            </form>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl overflow-hidden">
            <img
              src={STUDIO_IMAGES.coachingSession}
              alt="Coach Raj Ghosh physique and personal training results"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover object-top"
            />
            <div className="p-5 space-y-2">
              <h3 className="font-display text-base font-semibold text-white">
                What happens after you enquire?
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                1. You receive an instant FIT JOURNEY enquiry confirmation and reference ID.
                <br />
                2. Coach Raj reviews your goal, preferred availability, and training history.
                <br />
                3. Once onboarded, your custom workouts and diet plan appear right inside FIT JOURNEY.
              </p>
            </div>
          </div>

          {myInquiries.length > 0 && (
            <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-white">Your Recent Enquiries</h3>
              <div className="divide-y divide-white/[0.06]">
                {myInquiries.map((inq) => {
                  const refId = formatEnquiryReferenceId(inq.id);
                  const preparedAck = buildEnquiryAcknowledgementMessage({
                    enquiryId: inq.id,
                    fullName: inq.fullName,
                    whatsapp: inq.whatsapp,
                    primaryGoal: inq.primaryGoal,
                    message: inq.message,
                    preferredDays: inq.preferredDays,
                    preferredTimeSlots: inq.preferredTimeSlots,
                    preferredStartDate: inq.preferredStartDate,
                    availabilityNotes: inq.availabilityNotes,
                  });
                  const itemReceiptHref = `https://wa.me/${TRAINER_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    preparedAck
                  )}`;
                  return (
                    <div key={inq.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{inq.primaryGoal}</div>
                        <div className="text-zinc-400 font-mono">
                          {refId} · {inq.status}
                        </div>
                        {inq.preferredStartDate && (
                          <div className="text-zinc-500 mt-0.5">
                            Start: {formatDisplayDate(inq.preferredStartDate)}
                          </div>
                        )}
                      </div>
                      <a
                        href={itemReceiptHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] px-3 rounded-lg bg-emerald-500/15 text-emerald-300 font-medium flex items-center gap-1.5 shrink-0 hover:bg-emerald-500/25"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

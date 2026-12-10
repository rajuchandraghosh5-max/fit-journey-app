export interface EnquiryAcknowledgementInput {
  enquiryId: string;
  fullName?: string;
  whatsapp: string;
  primaryGoal: string;
  message?: string;
  preferredDays?: string[];
  preferredTimeSlots?: string[];
  preferredStartDate?: string;
  availabilityNotes?: string;
  submittedAt?: string;
}

export function formatEnquiryReferenceId(enquiryId: string): string {
  const clean = String(enquiryId || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `FJ-${clean.slice(-6) || '000001'}`;
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function formatDisplayDate(isoDate?: string): string {
  const raw = (isoDate || '').trim();
  if (!raw) return '';
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw;
  const dateObj = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(dateObj.getTime())) return raw;
  return dateObj.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function buildEnquiryAcknowledgementMessage(input: EnquiryAcknowledgementInput): string {
  const refId = formatEnquiryReferenceId(input.enquiryId);
  const clientName = (input.fullName || '').trim();
  const greeting = clientName ? `Hi ${clientName},` : 'Hi there,';
  const goal = (input.primaryGoal || 'Personal Training').trim();
  const whatsappDisplay = (input.whatsapp || '').trim();
  const notes = (input.message || '').trim();
  const days = Array.isArray(input.preferredDays) ? input.preferredDays.filter(Boolean) : [];
  const timeSlots = Array.isArray(input.preferredTimeSlots)
    ? input.preferredTimeSlots.filter(Boolean)
    : [];
  const startDate = formatDisplayDate(input.preferredStartDate);
  const availabilityNotes = (input.availabilityNotes || '').trim();

  const hasAvailability =
    days.length > 0 || timeSlots.length > 0 || Boolean(startDate) || Boolean(availabilityNotes);

  const lines = [
    `FIT JOURNEY — Personal Training Enquiry Acknowledgement (${refId})`,
    '',
    greeting,
    'Thank you for submitting your Personal Training Enquiry with FIT JOURNEY!',
    '',
    'Your Enquiry Summary:',
    ...(clientName ? [`• Name: ${clientName}`] : []),
    `• WhatsApp Number: ${whatsappDisplay}`,
    `• Primary Fitness Goal: ${goal}`,
    ...(notes ? [`• Notes: ${notes}`] : []),
    ...(hasAvailability
      ? [
          '',
          'Preferred Training Availability (preferences only, not confirmed appointments):',
          ...(days.length > 0 ? [`• Preferred Days: ${days.join(', ')}`] : []),
          ...(timeSlots.length > 0 ? [`• Preferred Time Slots: ${timeSlots.join(', ')}`] : []),
          ...(startDate ? [`• Preferred Start Date: ${startDate}`] : []),
          ...(availabilityNotes ? [`• Scheduling Notes: ${availabilityNotes}`] : []),
        ]
      : []),
    '',
    'Next Steps in Your Coaching Onboarding:',
    '1. Coach Raj will review your fitness goal, preferred schedule, and training background.',
    '2. You will receive a personal follow-up on WhatsApp shortly to discuss your tailored training and nutrition approach.',
    '3. Once onboarded, your personalized workout program and diet plan will unlock directly inside FIT JOURNEY.',
  ];

  return lines.join('\n');
}

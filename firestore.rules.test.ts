/**
 * Phase 0 Security Test Specification for RAJ FIT JOURNEY Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  actor: { uid: string; email: string; email_verified: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Blocks self-elevation to trainer on user profile creation',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    operation: 'create',
    path: '/users/attacker_1',
    payload: {
      uid: 'attacker_1',
      displayName: 'Attacker',
      email: 'attacker@example.com',
      role: 'trainer',
      subscriptionStatus: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Blocks role modification during user profile update',
    actor: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    operation: 'update',
    path: '/users/user_1',
    payload: { role: 'coaching_client' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Blocks shadow field injection via hasOnly key enforcement',
    actor: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    operation: 'update',
    path: '/users/user_1',
    payload: { displayName: 'Legit', ghostPrivilege: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Blocks cross-client coaching program read',
    actor: { uid: 'client_a', email: 'a@example.com', email_verified: true },
    operation: 'get',
    path: '/coachingPrograms/prog_client_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Blocks coaching client from mutating trainer-assigned diet plan',
    actor: { uid: 'client_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/dietPlans/diet_client_a',
    payload: { dailyCalories: 4000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Blocks unverified email spoofing of trainer account',
    actor: { uid: 'spoof_1', email: 'rajuchandraghosh5@gmail.com', email_verified: false },
    operation: 'get',
    path: '/clients/client_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Blocks identity spoofing on workout log creation',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/workoutLogs/log_spoof',
    payload: { userId: 'user_b', workoutTitle: 'Upper Body', status: 'completed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Blocks client-forged backdated createdAt timestamp',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/progressLogs/entry_forged',
    payload: { userId: 'user_a', date: '2026-12-09', weightKg: 75, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Blocks malformed or oversized document ID poisoning',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/selfWorkouts/invalid$id!with*bad^chars',
    payload: { userId: 'user_a', title: 'Push Day' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Blocks oversized Denial-of-Wallet string payload in coaching inquiry',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: '/coachingInquiries/inq_oversized',
    payload: { userId: 'user_a', message: 'A'.repeat(2500), status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Blocks non-trainer updates to achieved personal goals (terminal state)',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: '/personalGoals/goal_achieved',
    payload: { status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Blocks unscoped list queries across user progress logs',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'list',
    path: '/progressLogs',
    expected: 'PERMISSION_DENIED',
  },
];

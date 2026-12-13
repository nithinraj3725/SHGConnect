/**
 * MOCK DEMO USER ACCOUNTS (Frontend-Only Demonstration)
 *
 * SECURITY NOTICE:
 * This file provides static mock credentials strictly for frontend demonstration
 * and UI navigation testing. Do NOT treat frontend role checks or browser storage
 * as production security. Real JWT authentication and server-side RBAC will be
 * implemented with Express and MongoDB in the backend phase.
 */

export const MOCK_USERS = [
  {
    id: 'USR-ADMIN-001',
    role: 'admin',
    roleLabel: 'Group Leader (Admin)',
    name: 'Lakshmi Devi',
    email: 'leader@shgconnect.in',
    phone: '+91 98204 51234',
    password: 'Leader@2026',
    memberId: 'MEM-001',
  },
  {
    id: 'USR-MEM-002',
    role: 'member',
    roleLabel: 'Member',
    name: 'Ananya Sharma',
    email: 'ananya@shgconnect.in',
    phone: '+91 98211 67890',
    password: 'Member@2026',
    memberId: 'MEM-002',
  },
  {
    id: 'USR-MEM-003',
    role: 'member',
    roleLabel: 'Member',
    name: 'Meena Kumari',
    email: 'meena@shgconnect.in',
    phone: '+91 97654 32108',
    password: 'Member@2026',
    memberId: 'MEM-003',
  },
];

export const DEMO_CREDENTIALS_GUIDE = {
  admin: {
    label: 'Group Leader (Admin)',
    email: 'leader@shgconnect.in',
    phone: '+91 98204 51234',
    password: 'Leader@2026',
  },
  member: {
    label: 'Member (Ananya Sharma)',
    email: 'ananya@shgconnect.in',
    phone: '+91 98211 67890',
    password: 'Member@2026',
  },
};

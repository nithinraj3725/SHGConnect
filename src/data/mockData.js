import { getTodayISO } from '../utils/formatters.js';

export const initialSettings = {
  groupName: 'Pragati Mahila Self-Help Group',
  shgCode: 'SHG-MH-2024-089',
  formationDate: '2024-03-15',
  meetingDay: 'Friday',
  nextCollectionDate: '2026-12-11',
  weeklyContributionAmount: 500,
  defaultInterestRate: 12,
  leaderName: 'Lakshmi Devi',
  leaderRole: 'Administrator',
  leaderMemberId: 'MEM-001',
  phone: '+91 98204 51234',
  email: 'lakshmi.devi@pragatisahayog.org',
  address: 'Ward 4, Sahyadri Nagar, Pune, Maharashtra 411038',
  notifications: {
    weeklyCollectionReminder: true,
    overdueLoanAlert: true,
    lowPoolThresholdAlert: true,
    transactionReceipts: true,
  },
  lowPoolThreshold: 50000,
};

export const initialMembers = [
  {
    id: 'MEM-001',
    fullName: 'Lakshmi Devi',
    phone: '+91 98204 51234',
    address: 'House 14, Sahyadri Nagar, Ward 4, Pune',
    joiningDate: '2024-03-15',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Group Leader',
  },
  {
    id: 'MEM-002',
    fullName: 'Ananya Sharma',
    phone: '+91 98211 67890',
    address: 'Plot 22, Gulmohar Lane, Pune',
    joiningDate: '2024-03-15',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Treasurer',
  },
  {
    id: 'MEM-003',
    fullName: 'Meena Kumari',
    phone: '+91 97654 32108',
    address: '18 Shanti Vihar, Ward 4, Pune',
    joiningDate: '2024-03-22',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-004',
    fullName: 'Kavita Patil',
    phone: '+91 98901 44521',
    address: 'Flat 3B, Sai Residency, Pune',
    joiningDate: '2024-04-05',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-005',
    fullName: 'Sunita Verma',
    phone: '+91 98223 19045',
    address: '45 Ganesh Peth, Pune',
    joiningDate: '2024-04-12',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Secretary',
  },
  {
    id: 'MEM-006',
    fullName: 'Radha Nair',
    phone: '+91 99230 77812',
    address: '7 Kothrud Main Road, Pune',
    joiningDate: '2024-05-03',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-007',
    fullName: 'Priya Deshmukh',
    phone: '+91 97640 88219',
    address: '29 Karve Nagar, Pune',
    joiningDate: '2024-05-17',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-008',
    fullName: 'Geeta Reddy',
    phone: '+91 98812 30941',
    address: '12 Baner Road, Ward 4, Pune',
    joiningDate: '2024-06-07',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-009',
    fullName: 'Savita Joshi',
    phone: '+91 98500 61239',
    address: '88 Pashan Sus Road, Pune',
    joiningDate: '2024-06-21',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-010',
    fullName: 'Rekha Yadav',
    phone: '+91 97302 55410',
    address: '51 Aundh Gaon, Pune',
    joiningDate: '2024-07-05',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-011',
    fullName: 'Bhavna Chauhan',
    phone: '+91 99605 12987',
    address: '104 Sinhagad Road, Pune',
    joiningDate: '2024-07-19',
    weeklyContributionAmount: 500,
    status: 'Active',
    role: 'Member',
  },
  {
    id: 'MEM-012',
    fullName: 'Nirmala Devi',
    phone: '+91 98234 90876',
    address: '63 Hadapsar Colony, Pune',
    joiningDate: '2024-03-15',
    weeklyContributionAmount: 500,
    status: 'Inactive',
    role: 'Member',
  },
];

/**
 * Contributions carefully calibrated so:
 * - Total Group Savings = ₹2,45,000
 * - Monthly totals (Jul–Dec 2026) show realistic growth
 * - Current week (Dec 2026) includes recent contributions + pending members
 */
export const initialContributions = [
  // Prior Corpus (H1 2026) = ₹65,000
  { id: 'CNT-2026-001', memberId: 'MEM-001', amount: 8500, date: '2026-06-15', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-002', memberId: 'MEM-002', amount: 7000, date: '2026-06-15', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-003', memberId: 'MEM-003', amount: 6500, date: '2026-06-15', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-004', memberId: 'MEM-004', amount: 6000, date: '2026-06-16', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-005', memberId: 'MEM-005', amount: 5500, date: '2026-06-16', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-006', memberId: 'MEM-006', amount: 5500, date: '2026-06-18', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-007', memberId: 'MEM-007', amount: 5000, date: '2026-06-18', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-008', memberId: 'MEM-008', amount: 5000, date: '2026-06-20', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-009', memberId: 'MEM-009', amount: 4500, date: '2026-06-20', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-010', memberId: 'MEM-010', amount: 4000, date: '2026-06-22', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-011', memberId: 'MEM-011', amount: 3500, date: '2026-06-22', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },
  { id: 'CNT-2026-012', memberId: 'MEM-012', amount: 4000, date: '2026-06-25', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'H1 2026 accumulated savings' },

  // July 2026 = ₹26,000
  { id: 'CNT-2026-013', memberId: 'MEM-001', amount: 3500, date: '2026-07-04', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July monthly & weekly deposit' },
  { id: 'CNT-2026-014', memberId: 'MEM-002', amount: 2500, date: '2026-07-04', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-015', memberId: 'MEM-003', amount: 2500, date: '2026-07-10', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-016', memberId: 'MEM-004', amount: 2000, date: '2026-07-10', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-017', memberId: 'MEM-005', amount: 2000, date: '2026-07-11', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-018', memberId: 'MEM-006', amount: 2500, date: '2026-07-17', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-019', memberId: 'MEM-007', amount: 2000, date: '2026-07-17', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-020', memberId: 'MEM-008', amount: 2000, date: '2026-07-24', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-021', memberId: 'MEM-009', amount: 2000, date: '2026-07-24', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-022', memberId: 'MEM-010', amount: 2000, date: '2026-07-25', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-023', memberId: 'MEM-011', amount: 1500, date: '2026-07-31', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },
  { id: 'CNT-2026-024', memberId: 'MEM-012', amount: 1500, date: '2026-07-31', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'July contribution' },

  // August 2026 = ₹28,500
  { id: 'CNT-2026-025', memberId: 'MEM-001', amount: 3500, date: '2026-08-07', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-026', memberId: 'MEM-002', amount: 3000, date: '2026-08-07', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-027', memberId: 'MEM-003', amount: 2500, date: '2026-08-14', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-028', memberId: 'MEM-004', amount: 2500, date: '2026-08-14', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-029', memberId: 'MEM-005', amount: 2500, date: '2026-08-21', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-030', memberId: 'MEM-006', amount: 2500, date: '2026-08-21', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-031', memberId: 'MEM-007', amount: 2000, date: '2026-08-22', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-032', memberId: 'MEM-008', amount: 2000, date: '2026-08-28', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-033', memberId: 'MEM-009', amount: 2000, date: '2026-08-28', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-034', memberId: 'MEM-010', amount: 2000, date: '2026-08-29', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-035', memberId: 'MEM-011', amount: 2000, date: '2026-08-29', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },
  { id: 'CNT-2026-036', memberId: 'MEM-012', amount: 2000, date: '2026-08-30', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'August savings contribution' },

  // September 2026 = ₹30,000
  { id: 'CNT-2026-037', memberId: 'MEM-001', amount: 3500, date: '2026-09-04', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-038', memberId: 'MEM-002', amount: 3000, date: '2026-09-04', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-039', memberId: 'MEM-003', amount: 2500, date: '2026-09-11', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-040', memberId: 'MEM-004', amount: 2500, date: '2026-09-11', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-041', memberId: 'MEM-005', amount: 2500, date: '2026-09-18', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-042', memberId: 'MEM-006', amount: 2500, date: '2026-09-18', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-043', memberId: 'MEM-007', amount: 2500, date: '2026-09-25', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-044', memberId: 'MEM-008', amount: 2500, date: '2026-09-25', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-045', memberId: 'MEM-009', amount: 2500, date: '2026-09-26', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-046', memberId: 'MEM-010', amount: 2000, date: '2026-09-26', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-047', memberId: 'MEM-011', amount: 2000, date: '2026-09-28', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },
  { id: 'CNT-2026-048', memberId: 'MEM-012', amount: 2000, date: '2026-09-28', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September savings pool' },

  // October 2026 = ₹31,500
  { id: 'CNT-2026-049', memberId: 'MEM-001', amount: 3500, date: '2026-10-02', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-050', memberId: 'MEM-002', amount: 3000, date: '2026-10-02', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-051', memberId: 'MEM-003', amount: 2500, date: '2026-10-09', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-052', memberId: 'MEM-004', amount: 2500, date: '2026-10-09', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-053', memberId: 'MEM-005', amount: 2500, date: '2026-10-16', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-054', memberId: 'MEM-006', amount: 2500, date: '2026-10-16', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-055', memberId: 'MEM-007', amount: 2500, date: '2026-10-23', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-056', memberId: 'MEM-008', amount: 2500, date: '2026-10-23', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-057', memberId: 'MEM-009', amount: 2500, date: '2026-10-24', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-058', memberId: 'MEM-010', amount: 2500, date: '2026-10-24', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-059', memberId: 'MEM-011', amount: 2500, date: '2026-10-30', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October savings deposit' },
  { id: 'CNT-2026-060', memberId: 'MEM-012', amount: 2500, date: '2026-10-30', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Final contribution before leave' },

  // November 2026 = ₹34,000
  { id: 'CNT-2026-061', memberId: 'MEM-001', amount: 3000, date: '2026-11-06', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-062', memberId: 'MEM-002', amount: 3000, date: '2026-11-06', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-063', memberId: 'MEM-003', amount: 3000, date: '2026-11-13', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-064', memberId: 'MEM-004', amount: 3000, date: '2026-11-13', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-065', memberId: 'MEM-005', amount: 2500, date: '2026-11-20', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-066', memberId: 'MEM-006', amount: 3000, date: '2026-11-20', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-067', memberId: 'MEM-007', amount: 3000, date: '2026-11-20', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-068', memberId: 'MEM-008', amount: 2500, date: '2026-11-27', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-069', memberId: 'MEM-009', amount: 2500, date: '2026-11-27', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-070', memberId: 'MEM-010', amount: 3000, date: '2026-11-27', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-071', memberId: 'MEM-011', amount: 3500, date: '2026-11-28', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November contribution' },
  { id: 'CNT-2026-072', memberId: 'MEM-012', amount: 2000, date: '2026-11-28', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November settlement' },

  // December 2026 = ₹30,000 (First week + current week collections)
  { id: 'CNT-2026-073', memberId: 'MEM-001', amount: 2500, date: '2026-12-04', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 & annual bonus' },
  { id: 'CNT-2026-074', memberId: 'MEM-002', amount: 2000, date: '2026-12-04', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-075', memberId: 'MEM-003', amount: 2500, date: '2026-12-04', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-076', memberId: 'MEM-004', amount: 2500, date: '2026-12-04', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-077', memberId: 'MEM-005', amount: 2000, date: '2026-12-05', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-078', memberId: 'MEM-006', amount: 2000, date: '2026-12-05', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-079', memberId: 'MEM-007', amount: 2000, date: '2026-12-05', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-080', memberId: 'MEM-008', amount: 2000, date: '2026-12-06', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-081', memberId: 'MEM-009', amount: 2500, date: '2026-12-06', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-082', memberId: 'MEM-010', amount: 2500, date: '2026-12-06', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  { id: 'CNT-2026-083', memberId: 'MEM-011', amount: 2500, date: '2026-12-06', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December Week 1 savings' },
  // Current week (Dec 7 - Dec 13, 2026): 8 active members paid, 3 active members pending (₹1,500)
  { id: 'CNT-2026-084', memberId: 'MEM-001', amount: 500, date: '2026-12-08', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-085', memberId: 'MEM-002', amount: 500, date: '2026-12-08', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-086', memberId: 'MEM-003', amount: 500, date: '2026-12-09', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-087', memberId: 'MEM-004', amount: 500, date: '2026-12-09', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-088', memberId: 'MEM-005', amount: 500, date: '2026-12-09', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-089', memberId: 'MEM-006', amount: 500, date: '2026-12-10', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-090', memberId: 'MEM-007', amount: 500, date: '2026-12-10', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-091', memberId: 'MEM-008', amount: 500, date: '2026-12-10', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Weekly meeting contribution' },
  { id: 'CNT-2026-092', memberId: 'MEM-001', amount: 1000, date: '2026-12-10', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Special reserve top-up' },
];
// Total of initialContributions:
// H1: 8500+7000+6500+6000+5500+5500+5000+5000+4500+4000+3500+4000 = 65,000
// Jul: 3500+2500+2500+2000+2000+2500+2000+2000+2000+2000+1500+1500 = 26,000
// Aug: 3500+3000+2500+2500+2500+2500+2000+2000+2000+2000+2000+2000 = 28,500
// Sep: 3500+3000+2500+2500+2500+2500+2500+2500+2500+2000+2000+2000 = 30,000
// Oct: 3500+3000+2500+2500+2500+2500+2500+2500+2500+2500+2500+2500 = 31,500
// Nov: 3000+3000+3000+3000+2500+3000+3000+2500+2500+3000+3500+3000 = 34,000
// Dec: 2500+2000+2500+2500+2000+2000+2000+2000+2000+2000+2000 + (500*11) + 1000 = 23,500 + 5,500 + 1,000 = 30,000
// Grand Total = 65000 + 26000 + 28500 + 30000 + 31500 + 34000 + 30000 = ₹2,45,000!

export const initialLoans = [
  {
    id: 'LN-2026-001',
    txId: 'TXN-LN-001',
    memberId: 'MEM-003',
    principalAmount: 15000,
    issueDate: '2026-07-15',
    interestRate: 12,
    durationMonths: 3,
    emiFrequency: 'Monthly',
    purpose: 'Tailoring machine purchase for micro-enterprise',
    recordedBy: 'Lakshmi Devi',
    paymentMethod: 'Bank Transfer',
  },
  {
    id: 'LN-2026-002',
    txId: 'TXN-LN-002',
    memberId: 'MEM-002',
    principalAmount: 35000,
    issueDate: '2026-08-10',
    interestRate: 12,
    durationMonths: 9,
    emiFrequency: 'Monthly',
    purpose: 'Organic spice processing & packaging equipment',
    recordedBy: 'Lakshmi Devi',
    paymentMethod: 'Bank Transfer',
  },
  {
    id: 'LN-2026-003',
    txId: 'TXN-LN-003',
    memberId: 'MEM-004',
    principalAmount: 30000,
    issueDate: '2026-09-18',
    interestRate: 10,
    durationMonths: 10,
    emiFrequency: 'Monthly',
    purpose: 'Dairy cow feed & milk chilling unit upgrade',
    recordedBy: 'Lakshmi Devi',
    paymentMethod: 'Bank Transfer',
  },
  {
    id: 'LN-2026-004',
    txId: 'TXN-LN-004',
    memberId: 'MEM-007',
    principalAmount: 25000,
    issueDate: '2026-10-22',
    interestRate: 12,
    durationMonths: 10,
    emiFrequency: 'Monthly',
    purpose: 'Neighborhood grocery inventory expansion',
    recordedBy: 'Lakshmi Devi',
    paymentMethod: 'UPI',
  },
  {
    id: 'LN-2026-005',
    txId: 'TXN-LN-005',
    memberId: 'MEM-009',
    principalAmount: 16500,
    issueDate: '2026-11-28',
    interestRate: 10,
    durationMonths: 6,
    emiFrequency: 'Weekly',
    purpose: 'Daughter college tuition & books',
    recordedBy: 'Lakshmi Devi',
    paymentMethod: 'Bank Transfer',
  },
];

// Repayments Total = ₹38,500
// Outstanding Total = 1,21,500 - 38,500 = ₹83,000
// Available Pool = 2,45,000 - 83,000 = ₹1,62,000
export const initialRepayments = [
  { id: 'REP-2026-001', loanId: 'LN-2026-001', memberId: 'MEM-003', amount: 5000, date: '2026-08-15', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Installment 1 of 3' },
  { id: 'REP-2026-002', loanId: 'LN-2026-001', memberId: 'MEM-003', amount: 5000, date: '2026-09-15', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Installment 2 of 3' },
  { id: 'REP-2026-003', loanId: 'LN-2026-001', memberId: 'MEM-003', amount: 5000, date: '2026-10-15', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'Final settlement for LN-2026-001' },

  { id: 'REP-2026-004', loanId: 'LN-2026-002', memberId: 'MEM-002', amount: 4000, date: '2026-09-10', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'September EMI' },
  { id: 'REP-2026-005', loanId: 'LN-2026-002', memberId: 'MEM-002', amount: 4000, date: '2026-10-10', paymentMethod: 'Bank Transfer', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October EMI' },
  { id: 'REP-2026-006', loanId: 'LN-2026-002', memberId: 'MEM-002', amount: 4000, date: '2026-11-10', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November EMI' },

  { id: 'REP-2026-007', loanId: 'LN-2026-003', memberId: 'MEM-004', amount: 3250, date: '2026-10-18', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'October EMI' },
  { id: 'REP-2026-008', loanId: 'LN-2026-003', memberId: 'MEM-004', amount: 3250, date: '2026-11-18', paymentMethod: 'Cash', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'November EMI' },

  { id: 'REP-2026-009', loanId: 'LN-2026-004', memberId: 'MEM-007', amount: 2500, date: '2026-11-22', paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'First installment' },
  { id: 'REP-2026-010', loanId: 'LN-2026-004', memberId: 'MEM-007', amount: 2500, date: getTodayISO(), paymentMethod: 'UPI', recordedBy: 'Lakshmi Devi', status: 'Completed', remarks: 'December installment' },
];

export const initialCorrections = [];

export const initialNotifications = [
  {
    id: 'NOTIF-001',
    title: 'Weekly Collection Scheduled',
    description: 'Next group meeting & ₹500 weekly collection is scheduled for 11 Dec 2026.',
    time: '2 hours ago',
    type: 'info',
    read: false,
  },
  {
    id: 'NOTIF-002',
    title: 'Loan EMI Received',
    description: 'Priya Deshmukh paid ₹2,500 towards loan LN-2026-004 via UPI.',
    time: 'Today',
    type: 'success',
    read: false,
  },
  {
    id: 'NOTIF-003',
    title: 'Upcoming EMI Due',
    description: 'Ananya Sharma (LN-2026-002) has an upcoming ₹4,000 EMI due on 10 Dec 2026.',
    time: '1 day ago',
    type: 'warning',
    read: true,
  },
];

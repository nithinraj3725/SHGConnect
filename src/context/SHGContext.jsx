import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  initialContributions,
  initialCorrections,
  initialLoans,
  initialMembers,
  initialNotifications,
  initialRepayments,
  initialSettings,
} from '../data/mockData';
import {
  buildUnifiedLedger,
  getAvailablePool,
  getLoanOutstanding,
  getLoanStatus,
  getTotalLoansDisbursed,
  getTotalOutstandingLoans,
  getTotalRepayments,
  getTotalSavings,
  validateLoanDisbursement,
  validateRepayment,
} from '../utils/finance';
import { formatCurrency, getTodayISO } from '../utils/formatters';
import { useToast } from './ToastContext';

const SHGContext = createContext(null);

export function SHGProvider({ children }) {
  const { showToast } = useToast();

  const [members, setMembers] = useState(initialMembers);
  const [contributions, setContributions] = useState(initialContributions);
  const [loans, setLoans] = useState(initialLoans);
  const [repayments, setRepayments] = useState(initialRepayments);
  const [corrections, setCorrections] = useState(initialCorrections);
  const [settings, setSettings] = useState(initialSettings);
  const [notifications, setNotifications] = useState(initialNotifications);
  const [operationsVersion, setOperationsVersion] = useState(0);

  // Global Quick-Action Modal State
  const [activeQuickModal, setActiveQuickModal] = useState(null); // { type: 'contribution'|'loan'|'repayment'|'member', payload?: any }


  const openQuickModal = useCallback((type, payload = null) => {
    setActiveQuickModal({ type, payload });
  }, []);

  const closeQuickModal = useCallback(() => {
    setActiveQuickModal(null);
  }, []);

  const notifyOperationsChanged = useCallback(() => {
    setOperationsVersion((version) => version + 1);
  }, []);

  // Centralized Financial KPIs
  const kpis = useMemo(() => {
    const totalSavings = getTotalSavings(contributions, corrections);
    const totalOutstandingLoans = getTotalOutstandingLoans(loans, repayments, corrections);
    const availablePool = getAvailablePool(contributions, loans, repayments, corrections);
    const totalRepayments = getTotalRepayments(repayments, corrections);
    const totalDisbursed = getTotalLoansDisbursed(loans, corrections);

    const activeLoansList = loans.filter(
      (loan) => getLoanStatus(loan, repayments, corrections) === 'Active'
    );
    const repaidLoansList = loans.filter(
      (loan) => getLoanStatus(loan, repayments, corrections) === 'Repaid'
    );

    const today = getTodayISO();
    const currentMonth = today.slice(0, 7);

    const currentMonthRepayments = repayments
      .filter((r) => r.date.startsWith(currentMonth))
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);

    const todayRepayments = repayments
      .filter((r) => r.date === today)
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);

    const currentMonthContributions = contributions
      .filter((c) => c.date.startsWith(currentMonth))
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);

    return {
      totalSavings,
      totalOutstandingLoans,
      availablePool,
      totalRepayments,
      totalDisbursed,
      activeLoansCount: activeLoansList.length,
      repaidLoansCount: repaidLoansList.length,
      activeBorrowersCount: new Set(activeLoansList.map((l) => l.memberId)).size,
      totalMembersCount: members.length,
      activeMembersCount: members.filter((m) => m.status === 'Active').length,
      currentMonthRepayments,
      todayRepayments,
      currentMonthContributions,
    };
  }, [contributions, corrections, loans, members, repayments]);

  const ledger = useMemo(
    () =>
      buildUnifiedLedger({
        members,
        contributions,
        loans,
        repayments,
        corrections,
      }),
    [members, contributions, loans, repayments, corrections]
  );

  // Add Member
  const addMember = useCallback(
    (memberInput) => {
      const nextNum = members.length + 1;
      const id = `MEM-${String(nextNum).padStart(3, '0')}`;
      const newMember = {
        id,
        fullName: memberInput.fullName.trim(),
        phone: memberInput.phone.trim(),
        address: memberInput.address.trim(),
        joiningDate: memberInput.joiningDate || getTodayISO(),
        weeklyContributionAmount: Number(memberInput.weeklyContributionAmount) || settings.weeklyContributionAmount,
        status: 'Active',
        role: 'Member',
      };
      setMembers((prev) => [newMember, ...prev]);
      setNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          title: 'New Member Enrolled',
          description: `${newMember.fullName} (${newMember.id}) joined ${settings.groupName}.`,
          time: 'Just now',
          type: 'success',
          read: false,
        },
        ...prev,
      ]);
      showToast({
        type: 'success',
        title: 'Member Added',
        message: `${newMember.fullName} (${id}) has been registered successfully.`,
      });
      return newMember;
    },
    [members.length, settings.groupName, settings.weeklyContributionAmount, showToast]
  );

  // Update Member
  const updateMember = useCallback(
    (memberId, updates) => {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                ...updates,
                weeklyContributionAmount: Number(updates.weeklyContributionAmount ?? m.weeklyContributionAmount),
              }
            : m
        )
      );
      showToast({
        type: 'success',
        title: 'Member Updated',
        message: `Profile changes for ${updates.fullName || memberId} have been saved.`,
      });
    },
    [showToast]
  );

  // Toggle Member Status
  const toggleMemberStatus = useCallback(
    (memberId) => {
      let targetMember = null;
      setMembers((prev) =>
        prev.map((m) => {
          if (m.id !== memberId) return m;
          const nextStatus = m.status === 'Active' ? 'Inactive' : 'Active';
          targetMember = { ...m, status: nextStatus };
          return targetMember;
        })
      );
      if (targetMember) {
        showToast({
          type: 'info',
          title: 'Membership Status Updated',
          message: `${targetMember.fullName} is now ${targetMember.status}.`,
        });
      }
    },
    [showToast]
  );

  // Record Contribution
  const recordContribution = useCallback(
    ({ memberId, amount, date, paymentMethod, remarks }) => {
      const numericAmount = Number(amount);
      if (!memberId || !numericAmount || numericAmount <= 0) {
        showToast({
          type: 'error',
          title: 'Invalid Contribution',
          message: 'Please select a member and enter a valid positive amount.',
        });
        return { success: false };
      }
      const member = members.find((m) => m.id === memberId);
      const id = `CNT-2026-${String(contributions.length + 1).padStart(3, '0')}`;
      const newRecord = {
        id,
        memberId,
        amount: numericAmount,
        date: date || getTodayISO(),
        paymentMethod: paymentMethod || 'Cash',
        recordedBy: settings.leaderName,
        status: 'Completed',
        remarks: remarks?.trim() || 'Weekly savings contribution',
      };
      setContributions((prev) => [newRecord, ...prev]);
      setNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          title: 'Savings Contribution Recorded',
          description: `${member?.fullName || memberId} contributed ${formatCurrency(numericAmount)} via ${newRecord.paymentMethod}.`,
          time: 'Just now',
          type: 'success',
          read: false,
        },
        ...prev,
      ]);
      showToast({
        type: 'success',
        title: 'Contribution Recorded',
        message: `${formatCurrency(numericAmount)} recorded for ${member?.fullName || memberId} (${id}).`,
      });
      return { success: true, record: newRecord };
    },
    [contributions.length, members, settings.leaderName, showToast]
  );

  // Disburse Loan (strictly validated)
  const disburseLoan = useCallback(
    ({ memberId, amount, issueDate, interestRate, durationMonths, emiFrequency, purpose }) => {
      const validation = validateLoanDisbursement({
        memberId,
        amount,
        members,
        loans,
        repayments,
        contributions,
        corrections,
      });

      if (!validation.isValid) {
        const firstErr = Object.values(validation.errors)[0];
        showToast({
          type: 'error',
          title: 'Loan Disbursement Blocked',
          message: firstErr,
        });
        return { success: false, errors: validation.errors };
      }

      const numericAmount = Number(amount);
      const member = members.find((m) => m.id === memberId);
      const seq = String(loans.length + 1).padStart(3, '0');
      const id = `LN-2026-${seq}`;
      const newLoan = {
        id,
        txId: `TXN-LN-${seq}`,
        memberId,
        principalAmount: numericAmount,
        issueDate: issueDate || getTodayISO(),
        interestRate: interestRate === '' || interestRate === undefined ? 0 : Number(interestRate),
        durationMonths: Number(durationMonths) || 6,
        emiFrequency: emiFrequency || 'Monthly',
        purpose: purpose?.trim() || 'Micro-enterprise & household support',
        recordedBy: settings.leaderName,
        paymentMethod: 'Bank Transfer',
      };

      setLoans((prev) => [newLoan, ...prev]);
      setNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          title: 'Loan Disbursed',
          description: `${formatCurrency(numericAmount)} disbursed to ${member?.fullName || memberId} (${id}).`,
          time: 'Just now',
          type: 'info',
          read: false,
        },
        ...prev,
      ]);
      showToast({
        type: 'success',
        title: 'Loan Disbursed',
        message: `${formatCurrency(numericAmount)} disbursed to ${member?.fullName || memberId} (${id}).`,
      });
      return { success: true, record: newLoan };
    },
    [contributions, corrections, loans, members, repayments, settings.leaderName, showToast]
  );

  // Record Repayment (strictly validated)
  const recordRepayment = useCallback(
    ({ loanId, amount, date, paymentMethod, remarks }) => {
      const validation = validateRepayment({
        loanId,
        amount,
        loans,
        repayments,
        corrections,
      });

      if (!validation.isValid) {
        const firstErr = Object.values(validation.errors)[0];
        showToast({
          type: 'error',
          title: 'Repayment Rejected',
          message: firstErr,
        });
        return { success: false, errors: validation.errors };
      }

      const loan = loans.find((l) => l.id === loanId);
      const member = members.find((m) => m.id === loan.memberId);
      const numericAmount = Number(amount);
      const id = `REP-2026-${String(repayments.length + 1).padStart(3, '0')}`;
      const newRepayment = {
        id,
        loanId,
        memberId: loan.memberId,
        amount: numericAmount,
        date: date || getTodayISO(),
        paymentMethod: paymentMethod || 'Cash',
        recordedBy: settings.leaderName,
        status: 'Completed',
        remarks: remarks?.trim() || `Repayment towards ${loanId}`,
      };

      const remainingAfter = Math.max(0, getLoanOutstanding(loan, repayments, corrections) - numericAmount);

      setRepayments((prev) => [newRepayment, ...prev]);
      setNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}`,
          title: remainingAfter === 0 ? 'Loan Fully Repaid' : 'Repayment Recorded',
          description:
            remainingAfter === 0
              ? `${member?.fullName || loan.memberId} settled loan ${loanId} with ${formatCurrency(numericAmount)}.`
              : `${member?.fullName || loan.memberId} paid ${formatCurrency(numericAmount)} on ${loanId}. Remaining: ${formatCurrency(remainingAfter)}.`,
          time: 'Just now',
          type: 'success',
          read: false,
        },
        ...prev,
      ]);

      showToast({
        type: 'success',
        title: remainingAfter === 0 ? 'Loan Fully Repaid' : 'Repayment Recorded',
        message: `${formatCurrency(numericAmount)} credited to ${loanId}. Remaining balance: ${formatCurrency(remainingAfter)}.`,
      });
      return { success: true, record: newRepayment };
    },
    [corrections, loans, members, repayments, settings.leaderName, showToast]
  );

  // Record Correction Entry (immutable ledger policy - never permanently delete)
  const recordCorrection = useCallback(
    ({ originalTransactionId, memberId, loanId, affectsCategory, adjustmentAmount, date, reason }) => {
      const numericAdjustment = Number(adjustmentAmount);
      if (!originalTransactionId || !numericAdjustment || Number.isNaN(numericAdjustment)) {
        showToast({
          type: 'error',
          title: 'Invalid Correction Entry',
          message: 'Reference transaction ID and a non-zero adjustment amount are required.',
        });
        return { success: false };
      }

      const id = `COR-2026-${String(corrections.length + 1).padStart(3, '0')}`;
      const entry = {
        id,
        originalTransactionId: originalTransactionId.trim(),
        memberId: memberId || null,
        loanId: loanId || null,
        affectsCategory: affectsCategory || 'contribution',
        adjustmentAmount: numericAdjustment,
        date: date || getTodayISO(),
        recordedBy: settings.leaderName,
        reason: reason?.trim() || 'Ledger audit correction',
      };

      setCorrections((prev) => [entry, ...prev]);
      showToast({
        type: 'warning',
        title: 'Correction Entry Posted',
        message: `Audit adjustment ${id} (${formatCurrency(numericAdjustment)}) recorded against ${originalTransactionId}.`,
      });
      return { success: true, record: entry };
    },
    [corrections.length, settings.leaderName, showToast]
  );

  // Settings
  const updateSettings = useCallback(
    (updates) => {
      setSettings((prev) => ({
        ...prev,
        ...updates,
        notifications: updates.notifications
          ? { ...prev.notifications, ...updates.notifications }
          : prev.notifications,
      }));
      showToast({
        type: 'success',
        title: 'Settings Saved',
        message: 'Group configuration and preferences have been updated.',
      });
    },
    [showToast]
  );

  // Notifications
  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Reset Demo Data
  const resetDemoData = useCallback(() => {
    setMembers(initialMembers);
    setContributions(initialContributions);
    setLoans(initialLoans);
    setRepayments(initialRepayments);
    setCorrections(initialCorrections);
    setSettings(initialSettings);
    setNotifications(initialNotifications);
    showToast({
      type: 'info',
      title: 'Demo Data Restored',
      message: 'All SHG records have been reset to the initial verified dataset.',
    });
  }, [showToast]);

  const value = {
    members,
    contributions,
    loans,
    repayments,
    corrections,
    settings,
    notifications,
    kpis,
    ledger,
    activeQuickModal,
    operationsVersion,
    openQuickModal,
    closeQuickModal,
    notifyOperationsChanged,
    addMember,
    updateMember,
    toggleMemberStatus,
    recordContribution,
    disburseLoan,
    recordRepayment,
    recordCorrection,
    updateSettings,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <SHGContext.Provider value={value}>{children}</SHGContext.Provider>;
}

export function useSHG() {
  const ctx = useContext(SHGContext);
  if (!ctx) {
    throw new Error('useSHG must be used within an SHGProvider');
  }
  return ctx;
}

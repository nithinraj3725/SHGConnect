import { useSHG } from '../../context/SHGContext';
import { Modal } from '../ui/Modal';
import { ContributionForm } from '../forms/ContributionForm';
import { LoanDisbursementForm } from '../forms/LoanDisbursementForm';
import { RepaymentForm } from '../forms/RepaymentForm';
import { MemberForm } from '../forms/MemberForm';
import { CorrectionForm } from '../forms/CorrectionForm';

export function GlobalQuickModals() {
  const { activeQuickModal, closeQuickModal } = useSHG();

  if (!activeQuickModal) return null;

  const { type, payload } = activeQuickModal;

  const modalConfig = {
    contribution: {
      title: 'Record Savings Contribution',
      subtitle: 'Add a member savings deposit to the group ledger.',
      maxWidth: 'max-w-lg',
    },
    loan: {
      title: 'Disburse New Loan',
      subtitle: 'Validated against active borrower rules and available pool.',
      maxWidth: 'max-w-xl',
    },
    repayment: {
      title: 'Record Loan Repayment',
      subtitle: 'Credit an installment against an active member loan.',
      maxWidth: 'max-w-lg',
    },
    member: {
      title: payload?.member ? 'Edit Member Details' : 'Add New SHG Member',
      subtitle: payload?.member
        ? `Update profile for ${payload.member.fullName} (${payload.member.id})`
        : 'Register a new member into the self-help group.',
      maxWidth: 'max-w-lg',
    },
    correction: {
      title: 'Record Ledger Correction Entry',
      subtitle: 'Correction recording is unavailable; this will not change the ledger.',
      maxWidth: 'max-w-lg',
    },
  };

  const config = modalConfig[type] || { title: 'Action', maxWidth: 'max-w-lg' };

  return (
    <Modal
      isOpen={Boolean(activeQuickModal)}
      onClose={closeQuickModal}
      title={config.title}
      subtitle={config.subtitle}
      maxWidth={config.maxWidth}
    >
      {type === 'contribution' && (
        <ContributionForm
          defaultMemberId={payload?.memberId || ''}
          onSuccess={closeQuickModal}
          onCancel={closeQuickModal}
        />
      )}
      {type === 'loan' && (
        <LoanDisbursementForm
          defaultMemberId={payload?.memberId || ''}
          onSuccess={closeQuickModal}
          onCancel={closeQuickModal}
        />
      )}
      {type === 'repayment' && (
        <RepaymentForm
          defaultLoanId={payload?.loanId || ''}
          onSuccess={closeQuickModal}
          onCancel={closeQuickModal}
        />
      )}
      {type === 'member' && (
        <MemberForm
          existingMember={payload?.member || null}
          onSuccess={closeQuickModal}
          onCancel={closeQuickModal}
        />
      )}
      {type === 'correction' && (
        <CorrectionForm
          defaultRefId={payload?.refId || ''}
          onSuccess={closeQuickModal}
          onCancel={closeQuickModal}
        />
      )}
    </Modal>
  );
}

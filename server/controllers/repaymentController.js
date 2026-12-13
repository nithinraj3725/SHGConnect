import {
  createRepayment as createRepaymentRecord,
  getRepayment as getRepaymentRecord,
  listLoanRepayments as listLoanRepaymentRecords,
  listRepayments as listRepaymentRecords,
} from '../services/repaymentService.js';

export async function createRepayment(request, response) {
  const result = await createRepaymentRecord({
    groupId: request.user.groupId,
    recordedBy: request.user._id,
    recordedByName: request.user.name,
    idempotencyKey: request.idempotencyKey,
    repaymentInput: request.validatedRepayment,
  });
  if (result.replayed) response.set('Idempotency-Replayed', 'true');
  response.status(201).json({
    status: 'success',
    data: result.repayment,
  });
}

export async function listRepayments(request, response) {
  const result = await listRepaymentRecords({
    user: request.user,
    filters: request.validatedRepaymentList,
  });
  response.status(200).json({
    status: 'success',
    data: result.repayments,
    pagination: result.pagination,
  });
}

export async function getRepayment(request, response) {
  const repayment = await getRepaymentRecord({
    user: request.user,
    identifier: request.validatedRepaymentIdentifier,
  });
  response.status(200).json({ status: 'success', data: repayment });
}

export async function listLoanRepayments(request, response) {
  const result = await listLoanRepaymentRecords({
    user: request.user,
    identifier: request.validatedLoanIdentifier,
    filters: request.validatedLoanRepaymentsList,
  });
  response.status(200).json({
    status: 'success',
    data: result.repayments,
    pagination: result.pagination,
  });
}

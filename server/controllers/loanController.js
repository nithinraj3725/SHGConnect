import {
  createLoan as createLoanRecord,
  getLoan as getLoanRecord,
  listLoans as listLoanRecords,
  listMemberLoans as listMemberLoanRecords,
} from '../services/loanService.js';

export async function createLoan(request, response) {
  const result = await createLoanRecord({
    groupId: request.user.groupId,
    disbursedBy: request.user._id,
    disbursedByName: request.user.name,
    idempotencyKey: request.idempotencyKey,
    loanInput: request.validatedLoan,
  });
  if (result.replayed) response.set('Idempotency-Replayed', 'true');
  response.status(201).json({ status: 'success', data: result.loan });
}

export async function listLoans(request, response) {
  const result = await listLoanRecords({
    groupId: request.user.groupId,
    filters: request.validatedLoanList,
  });
  response.status(200).json({
    status: 'success',
    data: result.loans,
    pagination: result.pagination,
  });
}

export async function getLoan(request, response) {
  const loan = await getLoanRecord({
    groupId: request.user.groupId,
    identifier: request.validatedLoanIdentifier,
  });
  response.status(200).json({ status: 'success', data: loan });
}

export async function listMemberLoans(request, response) {
  const result = await listMemberLoanRecords({
    identifier: request.validatedMemberIdentifier,
    user: request.user,
    filters: request.validatedMemberLoansList,
  });
  response.status(200).json({
    status: 'success',
    data: result.loans,
    pagination: result.pagination,
  });
}

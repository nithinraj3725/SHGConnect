import { listGroupLedger as listGroupLedgerRecords } from '../services/ledgerService.js';

export async function listGroupLedger(request, response) {
  const result = await listGroupLedgerRecords({
    groupId: request.user.groupId,
    filters: request.validatedLedgerList,
  });
  response.status(200).json({
    status: 'success',
    data: result.entries,
    pagination: result.pagination,
    summary: result.summary,
  });
}

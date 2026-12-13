import {
  createContribution as createContributionRecord,
  getContribution as getContributionRecord,
  listContributions as listContributionRecords,
} from '../services/contributionService.js';

export async function createContribution(request, response) {
  const result = await createContributionRecord({
    groupId: request.user.groupId,
    recordedBy: request.user._id,
    recordedByName: request.user.name,
    idempotencyKey: request.idempotencyKey,
    contributionInput: request.validatedContribution,
  });
  if (result.replayed) {
    response.set('Idempotency-Replayed', 'true');
  }
  response.status(201).json({ status: 'success', data: result.contribution });
}

export async function listContributions(request, response) {
  const result = await listContributionRecords({
    groupId: request.user.groupId,
    filters: request.validatedContributionList,
  });
  response.status(200).json({
    status: 'success',
    data: result.contributions,
    pagination: result.pagination,
  });
}

export async function getContribution(request, response) {
  const contribution = await getContributionRecord({
    groupId: request.user.groupId,
    identifier: request.validatedContributionIdentifier,
  });
  response.status(200).json({ status: 'success', data: contribution });
}

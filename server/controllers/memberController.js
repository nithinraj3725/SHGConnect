import {
  createMember as createMemberRecord,
  getMember as getMemberRecord,
  getMemberStatement as getMemberStatementRecord,
  listMembers as listMemberRecords,
  updateMember as updateMemberRecord,
} from '../services/memberService.js';

export async function createMember(request, response) {
  const member = await createMemberRecord({
    groupId: request.user.groupId,
    memberInput: request.validatedMember,
  });
  response.status(201).json({ status: 'success', data: member });
}

export async function listMembers(request, response) {
  const result = await listMemberRecords({
    groupId: request.user.groupId,
    filters: request.validatedMemberList,
  });
  response.status(200).json({
    status: 'success',
    data: result.members,
    pagination: result.pagination,
  });
}

export async function getMember(request, response) {
  const member = await getMemberRecord({
    identifier: request.validatedMemberIdentifier,
    user: request.user,
  });
  response.status(200).json({ status: 'success', data: member });
}

export async function updateMember(request, response) {
  const member = await updateMemberRecord({
    identifier: request.validatedMemberIdentifier,
    groupId: request.user.groupId,
    update: request.validatedMemberUpdate,
  });
  response.status(200).json({ status: 'success', data: member });
}

export async function getMemberStatement(request, response) {
  const statement = await getMemberStatementRecord({
    identifier: request.validatedMemberIdentifier,
    user: request.user,
  });
  response.status(200).json({ status: 'success', data: statement });
}

export async function getMemberLedger(request, response) {
  const statement = await getMemberStatementRecord({
    identifier: request.validatedMemberIdentifier,
    user: request.user,
  });
  response.status(200).json({
    status: 'success',
    data: {
      member: statement.member,
      entries: statement.ledger,
      summary: statement.summary,
    },
  });
}

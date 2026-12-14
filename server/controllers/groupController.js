import { updateGroupRegistrationCode as updateGroupRegistrationCodeRecord } from '../services/groupService.js';

export async function updateGroupRegistrationCode(request, response) {
  const group = await updateGroupRegistrationCodeRecord({
    groupId: request.user.groupId,
    registrationCode: request.validatedRegistrationCode,
  });
  response.status(200).json({ status: 'success', data: group });
}

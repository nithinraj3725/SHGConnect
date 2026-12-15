import { aiService } from '../services/aiService.js';

export function createAiController(service = aiService) {
  return {
    async chatWithAi(request, response) {
      const data = await service.chat({
        user: request.user,
        message: request.validatedAiMessage,
      });
      response.status(200).json({ status: 'success', data });
    },

    async generateAiReport(request, response) {
      const data = await service.report({
        user: request.user,
        month: request.validatedAiReportMonth,
      });
      response.status(200).json({ status: 'success', data });
    },
  };
}

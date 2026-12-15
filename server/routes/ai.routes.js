import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createAiController } from '../controllers/aiController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateAiChat, validateAiReport } from '../validators/aiValidators.js';
import { aiService } from '../services/aiService.js';

const aiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (request) => String(request.user._id),
  handler(_request, response) {
    response.status(429).json({
      status: 'error',
      message: 'AI request limit reached. Please try again later.',
    });
  },
});

export function createAiRouter({ service = aiService } = {}) {
  const router = Router();
  const controller = createAiController(service);
  router.use(authenticate, aiRateLimit);
  router.post('/chat', validateAiChat, controller.chatWithAi);
  router.post('/report', validateAiReport, controller.generateAiReport);
  return router;
}

export default createAiRouter();

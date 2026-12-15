import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import contributionRoutes from './routes/contribution.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import ledgerRoutes from './routes/ledger.routes.js';
import loanRoutes from './routes/loan.routes.js';
import memberRoutes from './routes/member.routes.js';
import repaymentRoutes from './routes/repayment.routes.js';
import { csrfProtection } from './middleware/csrfProtection.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import healthRoutes from './routes/health.routes.js';
import groupRoutes from './routes/group.routes.js';
import aiRoutes from './routes/ai.routes.js';

const app = express();
const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.clientOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error('Origin is not allowed by the CORS policy.');
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.use('/api', csrfProtection);
app.use('/api', apiRateLimit);
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/contributions', contributionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/repayments', repaymentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', healthRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;

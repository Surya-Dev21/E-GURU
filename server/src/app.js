import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import apiRouter from './routes/api.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { ensureTemplateExists } from './services/createTemplate.js';

dotenv.config();

const app = express();

app.use(cors({
  origin: true,
  credentials: true,
}));

app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

// Ensure docx template exists
try {
  ensureTemplateExists();
} catch (e) {
  console.error('Warning: could not create template:', e);
}

// Routes
app.use('/api/v1', apiRouter);

// Root endpoint
app.get('/', (req, res) => {
  res.json({ message: 'E-GURU API Server running successfully.' });
});

// Error Handler
app.use(errorHandler);

export default app;

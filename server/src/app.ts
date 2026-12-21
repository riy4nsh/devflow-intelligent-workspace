import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import yaml from 'js-yaml';
import swaggerUi from 'swagger-ui-express';
import { pingDatabase } from './config/database.js';
import { getEnv, isAllowedOrigin } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { originCheckMiddleware } from './middleware/originCheck.js';
import { createGlobalRateLimiter } from './middleware/rateLimit.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { requestLoggerMiddleware } from './middleware/requestLogger.js';
import {
  createProjectActivityRouter,
  createWorkspaceActivityRouter,
} from './modules/activity/activityRoutes.js';
import {
  createProjectAnalyticsRouter,
  createWorkspaceAnalyticsRouter,
} from './modules/analytics/analyticsRoutes.js';
import { createAuthRouter } from './modules/auth/authRoutes.js';
import { createCommentsRouter } from './modules/comments/commentRoutes.js';
import { createProjectsRouter } from './modules/projects/projectRoutes.js';
import { createUsersRouter } from './modules/users/userRoutes.js';
import { createWorkItemsRouter } from './modules/workItems/workItemRoutes.js';
import { logger } from './utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadOpenApiSpec(): Record<string, unknown> | null {
  const candidatePaths = [
    path.resolve(__dirname, 'docs/openapi.yaml'),
    path.resolve(process.cwd(), 'src/docs/openapi.yaml'),
    path.resolve(process.cwd(), 'server/src/docs/openapi.yaml'),
  ];

  for (const specPath of candidatePaths) {
    if (fs.existsSync(specPath)) {
      const content = fs.readFileSync(specPath, 'utf8');
      return yaml.load(content) as Record<string, unknown>;
    }
  }
  return null;
}

function resolveClientDistDir(): string | null {
  const candidateDirs = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
  ];

  for (const dir of candidateDirs) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createApp(): Express {
  const app = express();
  const env = getEnv();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || isAllowedOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Request-Id'],
    }),
  );

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://www.frigga.cloud'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      message: 'DevFlow API is running',
    });
  });

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'devflow-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/ready', async (_req, res) => {
    const dbStatus = await pingDatabase();
    res.status(dbStatus.ready ? 200 : 503).json({
      status: dbStatus.ready ? 'ready' : 'not_ready',
      database: dbStatus.ready ? 'connected' : 'disconnected',
      ...(dbStatus.dbName ? { dbName: dbStatus.dbName } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  if (env.NODE_ENV !== 'production') {
    const openApiDoc = loadOpenApiSpec();
    if (openApiDoc) {
      app.get('/api/docs/openapi.json', (_req, res) => {
        res.status(200).json(openApiDoc);
      });
      app.use(
        '/api/docs',
        swaggerUi.serve,
        swaggerUi.setup(openApiDoc, {
          customSiteTitle: 'DevFlow API Documentation',
          swaggerOptions: {
            persistAuthorization: false,
            withCredentials: true,
          },
        }),
      );
    } else {
      logger.warn('OpenAPI specification file not found; Swagger UI disabled');
    }
  }

  app.use('/api/v1', originCheckMiddleware);
  app.use('/api/v1', createGlobalRateLimiter());

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/users', createUsersRouter());
  app.use('/api/v1/projects', createProjectsRouter());
  app.use('/api/v1/projects/:projectId/work-items', createWorkItemsRouter());
  app.use(
    '/api/v1/projects/:projectId/work-items/:workItemId/comments',
    createCommentsRouter(),
  );
  app.use('/api/v1/projects/:projectId/activity', createProjectActivityRouter());
  app.use('/api/v1/projects/:projectId/analytics', createProjectAnalyticsRouter());
  app.use('/api/v1/activity', createWorkspaceActivityRouter());
  app.use('/api/v1/analytics', createWorkspaceAnalyticsRouter());

  // Unknown API paths must always return JSON 404 rather than falling through to SPA HTML
  app.use('/api', notFoundHandler);

  const clientDistDir = env.NODE_ENV === 'production' ? resolveClientDistDir() : null;
  if (clientDistDir) {
    const indexHtmlPath = path.join(clientDistDir, 'index.html');
    app.use(
      express.static(clientDistDir, {
        index: false,
        maxAge: '1d',
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );

    // Production single-origin SPA fallback so React Router deep links work on reload
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).json({
        success: true,
        message: 'DevFlow API is running',
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

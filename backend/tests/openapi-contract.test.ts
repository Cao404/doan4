import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { swaggerDocument } from '../src/config/swagger.js';
import router from '../src/routes/index.js';

type RouteEntry = { method: string; path: string };

const toOpenApiPath = (expressPath: string) =>
  expressPath.replace(/:([a-zA-Z0-9_]+)/g, '{$1}');

const collectExpressRoutes = (): RouteEntry[] => {
  const entries: RouteEntry[] = [];
  const stack = (router as unknown as { stack?: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack ?? [];
  for (const layer of stack) {
    if (!layer.route) continue;
    const path = toOpenApiPath(layer.route.path);
    for (const [method, enabled] of Object.entries(layer.route.methods)) {
      if (enabled) entries.push({ method: method.toLowerCase(), path });
    }
  }
  return entries;
};

const collectSwaggerOperations = (): RouteEntry[] => {
  const entries: RouteEntry[] = [];
  for (const [path, methods] of Object.entries(swaggerDocument.paths)) {
    for (const method of Object.keys(methods)) {
      entries.push({ method: method.toLowerCase(), path });
    }
  }
  return entries;
};

const resolveComponentRef = (ref: string): unknown => {
  if (!ref.startsWith('#/components/')) return undefined;
  const parts = ref.replace('#/components/', '').split('/');
  let current: unknown = swaggerDocument.components;
  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
};

const collectRefs = (node: unknown, out: string[] = []): string[] => {
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, out);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string') out.push(value);
      else collectRefs(value, out);
    }
  }
  return out;
};

describe('OpenAPI 3.0 contract & Health endpoints', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('đối chiếu 100% tuyến trong routes/index.ts đều khớp với swaggerDocument', () => {
    expect(swaggerDocument.openapi).toBe('3.0.3');
    expect(swaggerDocument.components.securitySchemes.bearerAuth).toBeTruthy();

    const routeOps = collectExpressRoutes().map(r => `${r.method.toUpperCase()} ${r.path}`).sort();
    const swaggerOps = collectSwaggerOperations().map(r => `${r.method.toUpperCase()} ${r.path}`).sort();

    expect(routeOps.length).toBeGreaterThan(0);
    expect(swaggerOps).toEqual(routeOps);
  });

  it('mọi operation trong swaggerDocument đều có mô tả tiếng Việt, tham số đường dẫn và $ref hợp lệ', () => {
    const publicPaths = new Set(['/auth/register', '/auth/login', '/auth/refresh', '/auth/logout']);

    for (const [path, methods] of Object.entries(swaggerDocument.paths)) {
      for (const op of Object.values(methods)) {
        const operation = op as {
          tags?: string[];
          summary?: string;
          description?: string;
          security?: unknown[];
          parameters?: Array<{ in: string; name: string; required?: boolean }>;
          responses?: Record<string, unknown>;
        };

        expect(operation.tags?.length).toBeGreaterThan(0);
        expect(operation.summary?.trim().length).toBeGreaterThan(3);
        expect(operation.description?.trim().length).toBeGreaterThan(5);
        expect(operation.responses).toBeTruthy();

        if (path.includes('{id}')) {
          const idParam = operation.parameters?.find(p => p.in === 'path' && p.name === 'id');
          expect(idParam).toBeTruthy();
          expect(idParam?.required).toBe(true);
        }

        if (publicPaths.has(path)) {
          expect(operation.security).toEqual([]);
        } else {
          expect(operation.security).toEqual([{ bearerAuth: [] }]);
        }
      }
    }

    const refs = collectRefs(swaggerDocument.paths);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(resolveComponentRef(ref)).toBeDefined();
    }
  });

  it('khai báo đầy đủ query parameters cho các endpoint lọc và tra cứu', () => {
    const lookupParams = swaggerDocument.paths['/parking/vehicles/lookup']?.get?.parameters as Array<{ name: string; required?: boolean }>;
    expect(lookupParams.some(p => p.name === 'licensePlate' && p.required)).toBe(true);

    const revenueTrendParams = swaggerDocument.paths['/reports/revenue-trend']?.get?.parameters as Array<{ name: string }>;
    expect(revenueTrendParams.map(p => p.name)).toEqual(expect.arrayContaining(['from', 'to', 'vehicleType']));

    const ticketParams = swaggerDocument.paths['/tickets']?.get?.parameters as Array<{ name: string }>;
    expect(ticketParams.map(p => p.name)).toEqual(expect.arrayContaining(['status', 'areaId', 'expiringDays']));

    const auditParams = swaggerDocument.paths['/audit-logs']?.get?.parameters as Array<{ name: string }>;
    expect(auditParams.map(p => p.name)).toEqual(expect.arrayContaining(['entity', 'action', 'from', 'to']));
  });

  it('kiểm thử /health/live, /health và /api-docs', async () => {
    const live = await request(app).get('/health/live');
    expect(live.status).toBe(200);
    expect(live.body.success).toBe(true);
    expect(typeof live.body.data.time).toBe('string');

    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);
    expect(health.body.data.database).toBe('up');

    const docsRoot = await request(app).get('/api-docs');
    expect([200, 301]).toContain(docsRoot.status);

    const docsPage = await request(app).get('/api-docs/');
    expect(docsPage.status).toBe(200);
    expect(docsPage.text).toContain('Swagger UI');
  });
});

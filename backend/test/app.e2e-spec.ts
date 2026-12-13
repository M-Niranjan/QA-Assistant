import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

jest.setTimeout(25000);

describe('HardwareIQ API Integration (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health returns service status', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('hardwareiq-backend');
  });

  it('GET /api/hardware/overview returns verified/unavailable hardware structure', async () => {
    const res = await request(app.getHttpServer()).get('/api/hardware/overview').expect(200);
    expect(res.body.mode).toBe('live');
    expect(res.body.cpu).toBeDefined();
    expect(res.body.memory).toBeDefined();
    expect(res.body.storage).toBeDefined();
  });

  it('GET /api/tools/activity returns all 13 registered tools', async () => {
    const res = await request(app.getHttpServer()).get('/api/tools/activity').expect(200);
    expect(res.body.registeredTools).toHaveLength(13);
  });

  it('POST /api/chat blocks shell injection cleanly without calling Ollama', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/chat')
      .send({ message: 'List RAM; rm -rf /', stream: false })
      .expect(200);
    expect(res.body.blocked).toBe(true);
    expect(res.body.toolActivity[0].status).toBe('blocked');
  });

  it('POST /api/diagnostics returns a structured diagnostic report', async () => {
    const res = await request(app.getHttpServer()).post('/api/diagnostics').expect(201);
    expect(res.body.id).toBeDefined();
    expect(Array.isArray(res.body.checks)).toBe(true);
  });
});

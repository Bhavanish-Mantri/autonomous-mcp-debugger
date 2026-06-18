import { app } from '../sample-app/app.js';
import http from 'http';

describe('Sample App API Verification Tests', () => {
  let server;
  let port;

  beforeAll((done) => {
    // Listen on port 0 to bind to any random free port (prevents port collisions)
    server = http.createServer(app);
    server.listen(0, () => {
      port = server.address().port;
      done();
    });
  });

  afterAll((done) => {
    server.close(done);
  });

  test('GET /health should return 200 and ok status', async () => {
    const res = await fetch(`http://localhost:${port}/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
  });

  test('GET /user should return 200 with name (No TypeError)', async () => {
    const res = await fetch(`http://localhost:${port}/user`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('name');
    expect(typeof data.name).toBe('string');
  });

  test('GET /config should return 200 with config object (No ReferenceError)', async () => {
    const res = await fetch(`http://localhost:${port}/config`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('config');
    expect(data.config).toBeDefined();
  });
});

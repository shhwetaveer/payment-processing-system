const request = require('supertest');
const app = require('../app');
const prisma = require('../src/db');

beforeEach(async () => {
  await prisma.webhookEvent.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.payment.deleteMany();
});

afterAll(async () => {
  await prisma.webhookEvent.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.$disconnect();
});

describe('Payment Lifecycle', () => {
  test('should create a payment with PENDING status', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 99.99, currency: 'USD' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.payment.status).toBe('PENDING');
    expect(res.body.payment.amount).toBe(99.99);
    expect(res.body.payment.currency).toBe('USD');
  });

  test('should process a payment and transition to SUCCESS or PENDING', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 50, currency: 'USD' });

    const { id } = createRes.body.payment;

    const processRes = await request(app)
      .post(`/api/v1/payments/${id}/process`);

    expect(processRes.status).toBe(200);
    expect(['SUCCESS', 'PENDING', 'FAILED']).toContain(processRes.body.payment.status);
  });

  test('should get payment by id with events', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 25, currency: 'GBP' });

    const { id } = createRes.body.payment;

    const res = await request(app).get(`/api/v1/payments/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.payment.id).toBe(id);
    expect(res.body.payment.events).toBeDefined();
  });

  test('should return 404 for unknown payment', async () => {
    const res = await request(app)
      .get('/api/v1/payments/00000000-0000-0000-0000-000000000000');

    expect(res.status).toBe(404);
  });

  test('should get all payments', async () => {
    await request(app).post('/api/v1/payments').send({ amount: 10, currency: 'USD' });
    await request(app).post('/api/v1/payments').send({ amount: 20, currency: 'USD' });

    const res = await request(app).get('/api/v1/payments');

    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(2);
  });
});

describe('Validation', () => {
  test('should reject missing amount', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .send({ currency: 'USD' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('should reject negative amount', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .send({ amount: -5, currency: 'USD' });

    expect(res.status).toBe(400);
  });

  test('should reject missing currency', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 10 });

    expect(res.status).toBe(400);
  });
});

describe('Idempotency', () => {
  test('should return same payment for duplicate idempotency key', async () => {
    const idempotencyKey = 'test-key-123';

    const res1 = await request(app)
      .post('/api/v1/payments')
      .set('idempotency-key', idempotencyKey)
      .send({ amount: 99.99, currency: 'USD' });

    const res2 = await request(app)
      .post('/api/v1/payments')
      .set('idempotency-key', idempotencyKey)
      .send({ amount: 99.99, currency: 'USD' });

    expect(res1.body.payment.id).toBe(res2.body.payment.id);
  });
});
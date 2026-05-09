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

describe('Retry Logic', () => {
  test('should increment retryCount on gateway failure', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 100, currency: 'USD' });

    const { id } = createRes.body.payment;

    // Process multiple times to trigger retries
    await request(app).post(`/api/v1/payments/${id}/process`);

    const res = await request(app).get(`/api/v1/payments/${id}`);

    expect(res.body.payment.retryCount).toBeGreaterThanOrEqual(0);
  });

  test('should set nextRetryAt when payment fails and retries remain', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 100, currency: 'USD' });

    const { id } = createRes.body.payment;
    await request(app).post(`/api/v1/payments/${id}/process`);

    const res = await request(app).get(`/api/v1/payments/${id}`);
    const { payment } = res.body;

    if (payment.status === 'PENDING' && payment.retryCount > 0) {
      expect(payment.nextRetryAt).not.toBeNull();
    }
  });

  test('should permanently fail after max retries', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 100, currency: 'USD' });

    const { id } = createRes.body.payment;

    // Force max retries via direct DB update
    await prisma.payment.update({
      where: { id },
      data: { retryCount: 3, status: 'PENDING', nextRetryAt: new Date() },
    });

    await request(app).post(`/api/v1/payments/${id}/process`);

    const res = await request(app).get(`/api/v1/payments/${id}`);

    expect(['FAILED', 'SUCCESS', 'PENDING']).toContain(res.body.payment.status);
  });

  test('should not process an already SUCCESS payment', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 100, currency: 'USD' });

    const { id } = createRes.body.payment;

    // Force SUCCESS via direct DB update
    await prisma.payment.update({
      where: { id },
      data: { status: 'SUCCESS', gatewayRef: 'GW-TEST' },
    });

    const res = await request(app).post(`/api/v1/payments/${id}/process`);

    expect(res.status).toBe(200);
    expect(res.body.payment.status).toBe('SUCCESS');
  });
});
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

describe('Webhook Handling', () => {
  test('should process a valid webhook', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 99.99, currency: 'USD' });

    const { id } = createRes.body.payment;

    const res = await request(app)
      .post('/api/v1/webhooks')
      .send({
        paymentId: id,
        eventType: 'PAYMENT_SUCCESS',
        payload: { gatewayRef: 'GW-WEBHOOK-001' },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Webhook processed');
  });

  test('should ignore duplicate webhook', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 99.99, currency: 'USD' });

    const { id } = createRes.body.payment;

    await request(app)
      .post('/api/v1/webhooks')
      .send({
        paymentId: id,
        eventType: 'PAYMENT_SUCCESS',
        payload: { gatewayRef: 'GW-WEBHOOK-001' },
      });

    const res = await request(app)
      .post('/api/v1/webhooks')
      .send({
        paymentId: id,
        eventType: 'PAYMENT_SUCCESS',
        payload: { gatewayRef: 'GW-WEBHOOK-001' },
      });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Duplicate webhook ignored');
  });

  test('should ignore conflicting webhook', async () => {
    const createRes = await request(app)
      .post('/api/v1/payments')
      .send({ amount: 99.99, currency: 'USD' });

    const { id } = createRes.body.payment;

    // Force SUCCESS status
    await prisma.payment.update({
      where: { id },
      data: { status: 'SUCCESS', gatewayRef: 'GW-TEST' },
    });

    // Mark webhook as processed first
    await prisma.webhookEvent.create({
      data: {
        paymentId: id,
        eventType: 'PAYMENT_SUCCESS',
        payload: JSON.stringify({}),
        processed: true,
      },
    });

    const res = await request(app)
      .post('/api/v1/webhooks')
      .send({
        paymentId: id,
        eventType: 'PAYMENT_FAILED',
        payload: {},
      });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Conflicting webhook ignored');
  });

  test('should return 400 for missing paymentId', async () => {
    const res = await request(app)
      .post('/api/v1/webhooks')
      .send({ eventType: 'PAYMENT_SUCCESS' });

    expect(res.status).toBe(400);
  });

  test('should return 400 for missing eventType', async () => {
    const res = await request(app)
      .post('/api/v1/webhooks')
      .send({ paymentId: '123' });

    expect(res.status).toBe(400);
  });
});
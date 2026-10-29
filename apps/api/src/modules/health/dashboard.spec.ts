import 'reflect-metadata';
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Types } from 'mongoose';
import { HealthService } from './health.service.js';
import { HealthController } from './health.controller.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';

const pharmacyId = 'pharmacy-a';
const customerId = new Types.ObjectId().toString();
const secondCustomerId = new Types.ObjectId().toString();

function query(rows: unknown[]) {
  return {
    sort: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    lean: jest
      .fn<(...args: unknown[]) => Promise<unknown[]>>()
      .mockResolvedValue(rows),
  };
}

function setup() {
  const purchaseRows = [{ _id: 'purchase', memberId: customerId }];
  const memberRows = [{ _id: customerId, fullName: 'Customer' }];
  const purchases = query(purchaseRows);
  const enrollments = query(memberRows);
  const customers = query([
    ...memberRows,
    { _id: secondCustomerId, fullName: 'Second customer' },
  ]);
  const purchaseModel = {
    find: jest.fn().mockReturnValue(purchases),
    countDocuments: jest
      .fn<(...args: unknown[]) => Promise<number>>()
      .mockResolvedValue(1),
    distinct: jest
      .fn<(...args: unknown[]) => Promise<string[]>>()
      .mockResolvedValue([customerId]),
  };
  const memberModel = {
    find: jest.fn().mockReturnValueOnce(enrollments).mockReturnValue(customers),
    countDocuments: jest
      .fn<(...args: unknown[]) => Promise<number>>()
      .mockResolvedValue(1),
  };
  const medicalRecordModel = {
    distinct: jest
      .fn<(...args: unknown[]) => Promise<unknown[]>>()
      .mockResolvedValue([new Types.ObjectId(customerId), secondCustomerId]),
  };
  const service = Object.create(HealthService.prototype) as HealthService;
  Object.assign(service, {
    purchaseModel,
    memberModel,
    medicalRecordModel,
  });
  return {
    service,
    purchases,
    enrollments,
    customers,
    purchaseModel,
    memberModel,
    medicalRecordModel,
  };
}

afterEach(() => {
  jest.useRealTimers();
});

describe('pharmacist dashboard', () => {
  it('registers the missing activity route with staff authentication', () => {
    expect(
      Reflect.getMetadata(
        'path',
        HealthController.prototype.getDashboardActivity,
      ),
    ).toBe('dashboard/activity');
    expect(
      Reflect.getMetadata(
        '__guards__',
        HealthController.prototype.getDashboardActivity,
      ),
    ).toContain(StaffJwtGuard);
    const getDashboardActivity = jest.fn().mockReturnValue({ purchases: [] });
    const controller = new HealthController(
      undefined as never,
      undefined as never,
      { getDashboardActivity } as unknown as HealthService,
      undefined as never,
    );
    controller.getDashboardActivity({ user: { pharmacyId } } as never);
    expect(getDashboardActivity).toHaveBeenCalledWith(pharmacyId);
  });

  it.each([
    [
      '2026-10-25T18:14:59.999Z',
      '2026-10-24T18:15:00.000Z',
      '2026-10-25T18:15:00.000Z',
    ],
    [
      '2026-10-25T18:15:00.000Z',
      '2026-10-25T18:15:00.000Z',
      '2026-10-26T18:15:00.000Z',
    ],
  ])(
    'scopes activity and counts to the pharmacy and Nepal day at %s',
    async (now, start, end) => {
      jest.useFakeTimers().setSystemTime(new Date(now));
      const {
        service,
        purchaseModel,
        memberModel,
        medicalRecordModel,
        purchases,
        enrollments,
        customers,
      } = setup();
      const range = { $gte: new Date(start), $lt: new Date(end) };
      const activity = await service.getDashboardActivity(pharmacyId);
      expect(purchaseModel.find).toHaveBeenCalledWith({
        pharmacyId,
        purchasedAt: range,
      });
      expect(memberModel.find).toHaveBeenNthCalledWith(1, {
        enrollmentPharmacyId: pharmacyId,
        createdAt: range,
      });
      expect(medicalRecordModel.distinct).toHaveBeenCalledWith('memberId', {
        pharmacyId,
        type: 'health-check',
        recordDate: range,
      });
      expect(memberModel.find).toHaveBeenNthCalledWith(2, {
        _id: { $in: [customerId, secondCustomerId] },
      });
      expect(purchases.sort).toHaveBeenCalledWith({ purchasedAt: -1, _id: -1 });
      expect(enrollments.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
      expect(customers.select).toHaveBeenCalledWith(
        '_id fullName mayaId phone phone_number createdAt',
      );
      expect(purchases.select).toHaveBeenCalledWith(
        '_id memberId items.name items.quantity customerPaidAmount purchasedAt',
      );
      expect(await service.getDashboardStats(pharmacyId)).toEqual({
        purchasesToday: activity.purchases.length,
        newEnrollmentsToday: activity.enrollments.length,
        customersToday: activity.customers.length,
      });
      expect(purchaseModel.countDocuments).toHaveBeenCalledWith({
        pharmacyId,
        purchasedAt: range,
      });
      expect(memberModel.countDocuments).toHaveBeenCalledWith({
        enrollmentPharmacyId: pharmacyId,
        createdAt: range,
      });
      expect(purchaseModel.distinct).toHaveBeenCalledWith('memberId', {
        pharmacyId,
        purchasedAt: range,
      });
    },
  );

  it('returns empty arrays without looking up unrelated members on a quiet day', async () => {
    const { service, purchases, enrollments, memberModel, medicalRecordModel } =
      setup();
    purchases.lean.mockResolvedValue([]);
    enrollments.lean.mockResolvedValue([]);
    medicalRecordModel.distinct.mockResolvedValue([]);
    expect(await service.getDashboardActivity(pharmacyId)).toEqual({
      purchases: [],
      enrollments: [],
      customers: [],
    });
    expect(memberModel.find).toHaveBeenCalledTimes(1);
  });

  it('propagates a database failure rather than returning a misleading empty day', async () => {
    const { service, purchases } = setup();
    purchases.lean.mockRejectedValue(new Error('database unavailable'));
    await expect(service.getDashboardActivity(pharmacyId)).rejects.toThrow(
      'database unavailable',
    );
  });
});

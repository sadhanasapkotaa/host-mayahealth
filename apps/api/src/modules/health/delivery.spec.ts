import { describe, expect, it, jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import {
  DeliveryService,
  validateAddress,
  validateTransition,
} from './delivery.service.js';
const address = {
  label: 'Home',
  recipient: 'Test Customer',
  phone: '+9779800000000',
  street: 'Ward 1',
  city: 'Kathmandu',
  landmark: '',
  instructions: '',
};
const id = new Types.ObjectId().toString();
function setup() {
  const books = { findOne: jest.fn<any>(), updateOne: jest.fn<any>() };
  const orders = {
    findOne: jest.fn<any>(),
    findOneAndUpdate: jest.fn<any>(),
    create: jest.fn<any>(),
    find: jest.fn<any>(),
  };
  return {
    books,
    orders,
    service: new DeliveryService(books as any, orders as any),
  };
}
describe('delivery', () => {
  it('normalizes phones and rejects incomplete or oversized addresses', () => {
    expect(validateAddress(address).phone).toBe('9800000000');
    for (const invalid of [
      null,
      { ...address, street: ' ' },
      { ...address, phone: '123' },
      { ...address, instructions: 'a'.repeat(501) },
    ])
      expect(() => validateAddress(invalid)).toThrow(BadRequestException);
  });
  it('allows sequential progress and early cancellation; rejects skips and terminal changes', () => {
    expect(validateTransition('placed', 'confirmed')).toBe('confirmed');
    expect(validateTransition('preparing', 'cancelled')).toBe('cancelled');
    expect(() => validateTransition('placed', 'delivered')).toThrow(
      BadRequestException,
    );
    expect(() => validateTransition('delivered', undefined)).toThrow(
      BadRequestException,
    );
    expect(() => validateTransition('delivered', 'cancelled')).toThrow(
      BadRequestException,
    );
    expect(() => validateTransition('cancelled', 'confirmed')).toThrow(
      BadRequestException,
    );
    expect(() => validateTransition('out-for-delivery', 'cancelled')).toThrow(
      BadRequestException,
    );
  });
  it('cannot edit another member’s address', async () => {
    const { books, service } = setup();
    books.updateOne.mockImplementation(async () => ({ matchedCount: 0 }));
    await expect(
      service.saveAddress('customer-a', address, id),
    ).rejects.toThrow(NotFoundException);
    expect(books.updateOne.mock.calls[0][0]).toEqual({
      memberId: 'customer-a',
      'addresses._id': new Types.ObjectId(id),
    });
  });
  it('stores an independent address snapshot scoped to the acting pharmacy', async () => {
    const { books, orders, service } = setup();
    const saved = { ...address, _id: new Types.ObjectId(id) };
    books.findOne.mockReturnValue({
      lean: async () => ({ addresses: [saved] }),
    });
    orders.create.mockImplementation(async (input: any) => input);
    const order = await service.createOrder(
      { pharmacyId: 'pharmacy-a' },
      {
        memberId: 'customer-a',
        addressId: id,
        pharmacyName: 'Test Pharmacy',
        items: [{ name: 'Test item', quantity: 2 }],
      },
    );
    saved.street = 'Changed';
    expect(order.address.street).toBe('Ward 1');
    expect(order.pharmacyId).toBe('pharmacy-a');
    expect(order.history).toHaveLength(1);
  });
  it('rejects foreign pharmacy orders without modifying them', async () => {
    const { orders, service } = setup();
    orders.findOne.mockReturnValue({ lean: async () => null });
    await expect(
      service.updateOrder('pharmacy-b', id, { status: 'confirmed' }),
    ).rejects.toThrow(NotFoundException);
    expect(orders.findOne.mock.calls[0][0]).toEqual({
      _id: new Types.ObjectId(id),
      pharmacyId: 'pharmacy-b',
    });
    expect(orders.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it('guards conflicting updates with the previous status', async () => {
    const { orders, service } = setup();
    orders.findOne.mockReturnValue({
      lean: async () => ({ _id: new Types.ObjectId(id), status: 'placed' }),
    });
    orders.findOneAndUpdate.mockReturnValue({ lean: async () => null });
    await expect(
      service.updateOrder('pharmacy-a', id, {
        status: 'confirmed',
        note: 'Accepted',
      }),
    ).rejects.toThrow(ConflictException);
    expect(orders.findOneAndUpdate.mock.calls[0][0]).toEqual({
      _id: new Types.ObjectId(id),
      pharmacyId: 'pharmacy-a',
      status: 'placed',
    });
    expect(orders.findOneAndUpdate.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        $push: { history: expect.objectContaining({ status: 'confirmed' }) },
      }),
    );
  });
  it('rejects invalid estimates before writing status history', async () => {
    const { orders, service } = setup();
    orders.findOne.mockReturnValue({
      lean: async () => ({ _id: new Types.ObjectId(id), status: 'placed' }),
    });
    await expect(
      service.updateOrder('pharmacy-a', id, {
        status: 'confirmed',
        estimatedDelivery: 'invalid',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(orders.findOneAndUpdate).not.toHaveBeenCalled();
  });
});

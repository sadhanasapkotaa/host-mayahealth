import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { normalizePhone } from '../../common/phone.util.js';
import type {
  DeliveryAddressInput,
  DeliveryStatus,
} from '@mayahealth/types/customer';

export function validateAddress(body: unknown): DeliveryAddressInput {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new BadRequestException('Invalid address');
  const input = body as Record<string, unknown>;
  const result = {} as DeliveryAddressInput;
  for (const key of [
    'label',
    'recipient',
    'phone',
    'street',
    'city',
    'landmark',
    'instructions',
  ] as const) {
    const value = input[key] ?? '';
    if (
      typeof value !== 'string' ||
      value.trim().length > (key === 'instructions' ? 500 : 200)
    )
      throw new BadRequestException(`Invalid ${key}`);
    result[key] = value.trim();
    if (!result[key] && !['landmark', 'instructions'].includes(key))
      throw new BadRequestException(`${key} is required`);
  }
  const phone = normalizePhone(result.phone);
  if (!phone)
    throw new BadRequestException('Enter a valid Nepali mobile number');
  result.phone = phone;
  return result;
}
const nextStatus: Partial<Record<DeliveryStatus, DeliveryStatus>> = {
  placed: 'confirmed',
  confirmed: 'preparing',
  preparing: 'out-for-delivery',
  'out-for-delivery': 'delivered',
};
export function validateTransition(current: DeliveryStatus, next: unknown) {
  if (
    typeof next !== 'string' ||
    (next !== nextStatus[current] &&
      !(
        next === 'cancelled' &&
        ['placed', 'confirmed', 'preparing'].includes(current)
      ))
  ) {
    throw new BadRequestException('Invalid order status transition');
  }
  return next as DeliveryStatus;
}
function objectId(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid ID');
  return new Types.ObjectId(id);
}
@Injectable()
export class DeliveryService {
  constructor(
    @InjectModel('DeliveryBook') private readonly books: Model<any>,
    @InjectModel('DeliveryOrder') private readonly orders: Model<any>,
  ) {}
  async addresses(memberId: string) {
    return (
      (await this.books
        .findOne({ memberId })
        .select('addresses defaultAddressId -_id')
        .lean()) ?? { addresses: [], defaultAddressId: null }
    );
  }
  async saveAddress(memberId: string, body: unknown, id?: string) {
    const address = validateAddress(body);
    if (id) {
      const result = await this.books.updateOne(
        { memberId, 'addresses._id': objectId(id) },
        { $set: { 'addresses.$': { ...address, _id: objectId(id) } } },
      );
      if (!result.matchedCount)
        throw new NotFoundException('Address not found');
    } else {
      const _id = new Types.ObjectId();
      // A single document update keeps the first-address default atomic.
      await this.books.updateOne(
        { memberId },
        [
          {
            $set: {
              memberId: { $literal: memberId },
              addresses: {
                $concatArrays: [
                  { $ifNull: ['$addresses', []] },
                  { $literal: [{ ...address, _id }] },
                ],
              },
              defaultAddressId: {
                $ifNull: ['$defaultAddressId', _id.toString()],
              },
            },
          },
        ],
        { upsert: true, updatePipeline: true },
      );
    }
    return this.addresses(memberId);
  }
  async defaultAddress(memberId: string, id: string) {
    const result = await this.books.updateOne(
      { memberId, 'addresses._id': objectId(id) },
      { $set: { defaultAddressId: id } },
    );
    if (!result.matchedCount) throw new NotFoundException('Address not found');
    return this.addresses(memberId);
  }
  async deleteAddress(memberId: string, id: string) {
    const result = await this.books.updateOne(
      { memberId, 'addresses._id': objectId(id) },
      [
        {
          $set: {
            addresses: {
              $filter: {
                input: '$addresses',
                as: 'address',
                cond: { $ne: ['$$address._id', objectId(id)] },
              },
            },
          },
        },
        {
          $set: {
            defaultAddressId: {
              $cond: [
                { $eq: ['$defaultAddressId', id] },
                {
                  $ifNull: [
                    { $toString: { $arrayElemAt: ['$addresses._id', 0] } },
                    null,
                  ],
                },
                '$defaultAddressId',
              ],
            },
          },
        },
      ],
      { updatePipeline: true },
    );
    if (!result.matchedCount) throw new NotFoundException('Address not found');
    return this.addresses(memberId);
  }
  customerOrders(memberId: string) {
    return this.orders
      .find({ memberId })
      .select('-memberId -pharmacyId -__v')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
  }
  staffOrders(pharmacyId: string) {
    return this.orders
      .find({ pharmacyId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
  }
  async createOrder(
    actor: { pharmacyId: string },
    body: {
      memberId?: unknown;
      addressId?: unknown;
      pharmacyName?: unknown;
      items?: unknown;
    },
  ) {
    if (!body || typeof body !== 'object')
      throw new BadRequestException('Invalid order');
    if (
      typeof body.memberId !== 'string' ||
      typeof body.addressId !== 'string' ||
      typeof body.pharmacyName !== 'string' ||
      !body.pharmacyName.trim() ||
      body.pharmacyName.length > 200
    )
      throw new BadRequestException(
        'Member, address and pharmacy name are required',
      );
    if (
      !Array.isArray(body.items) ||
      !body.items.length ||
      body.items.length > 50
    )
      throw new BadRequestException('Add 1–50 order items');
    const items = body.items.map((item: unknown) => {
      const row = item as { name?: unknown; quantity?: unknown } | null;
      if (
        !row ||
        typeof row.name !== 'string' ||
        !row.name.trim() ||
        row.name.length > 200 ||
        typeof row.quantity !== 'number' ||
        !Number.isInteger(row.quantity) ||
        row.quantity < 1 ||
        row.quantity > 999
      )
        throw new BadRequestException('Invalid order item');
      return { name: row.name.trim(), quantity: row.quantity };
    });
    const book = await this.books
      .findOne({
        memberId: body.memberId,
        'addresses._id': objectId(body.addressId),
      })
      .lean();
    const saved = book?.addresses.find(
      (address: any) => String(address._id) === body.addressId,
    );
    if (!saved) throw new NotFoundException('Address not found');
    const address = validateAddress(saved);
    return this.orders.create({
      memberId: body.memberId,
      pharmacyId: actor.pharmacyId,
      pharmacyName: body.pharmacyName.trim(),
      items,
      address,
      status: 'placed',
      history: [{ status: 'placed', at: new Date(), note: '' }],
    });
  }
  async updateOrder(
    pharmacyId: string,
    id: string,
    body: { status?: unknown; note?: unknown; estimatedDelivery?: unknown },
  ) {
    if (!body || typeof body !== 'object')
      throw new BadRequestException('Invalid order update');
    const order = await this.orders
      .findOne({ _id: objectId(id), pharmacyId })
      .lean();
    if (!order) throw new NotFoundException('Order not found');
    const status = validateTransition(order.status, body.status);
    const note = body.note ?? '';
    if (typeof note !== 'string' || note.length > 500)
      throw new BadRequestException('Invalid tracking note');
    let estimatedDelivery: Date | undefined;
    if (body.estimatedDelivery !== undefined) {
      if (typeof body.estimatedDelivery !== 'string')
        throw new BadRequestException('Invalid delivery estimate');
      estimatedDelivery = new Date(body.estimatedDelivery);
      if (!Number.isFinite(estimatedDelivery.getTime()))
        throw new BadRequestException('Invalid delivery estimate');
    }
    const updated = await this.orders
      .findOneAndUpdate(
        { _id: order._id, pharmacyId, status: order.status },
        {
          $set: { status, ...(estimatedDelivery ? { estimatedDelivery } : {}) },
          $push: { history: { status, at: new Date(), note: note.trim() } },
        },
        { returnDocument: 'after' },
      )
      .lean();
    if (!updated)
      throw new ConflictException('Order changed; refresh and try again');
    return updated;
  }
}

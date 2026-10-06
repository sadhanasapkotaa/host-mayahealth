import { Schema } from 'mongoose';

const addressFields = {
  label: { type: String, required: true },
  recipient: { type: String, required: true },
  phone: { type: String, required: true },
  street: { type: String, required: true },
  city: { type: String, required: true },
  landmark: { type: String, default: '' },
  instructions: { type: String, default: '' },
};
const AddressSchema = new Schema(addressFields);
export const DeliveryBookSchema = new Schema(
  {
    memberId: { type: String, required: true, unique: true },
    addresses: { type: [AddressSchema], default: [] },
    defaultAddressId: { type: String, default: null },
  },
  { timestamps: true },
);
export const DeliveryOrderSchema = new Schema(
  {
    memberId: { type: String, required: true },
    pharmacyId: { type: String, required: true },
    pharmacyName: { type: String, required: true },
    items: {
      type: [new Schema({ name: String, quantity: Number }, { _id: false })],
      required: true,
    },
    address: {
      type: new Schema(addressFields, { _id: false }),
      required: true,
    },
    status: {
      type: String,
      enum: [
        'placed',
        'confirmed',
        'preparing',
        'out-for-delivery',
        'delivered',
        'cancelled',
      ],
      default: 'placed',
    },
    history: {
      type: [
        new Schema({ status: String, at: Date, note: String }, { _id: false }),
      ],
      default: [],
    },
    estimatedDelivery: Date,
  },
  { timestamps: true },
);
DeliveryOrderSchema.index({ memberId: 1, createdAt: -1 });
DeliveryOrderSchema.index({ pharmacyId: 1, createdAt: -1 });

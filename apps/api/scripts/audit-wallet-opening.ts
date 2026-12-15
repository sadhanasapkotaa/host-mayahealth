import mongoose from 'mongoose';
import { config } from 'dotenv';
import {
  walletUnits,
  WALLET_SCALE,
} from '../src/modules/rewards/wallet-events.js';
import type { Reward } from '../src/modules/rewards/reward.schema.js';

config();
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is required');
await mongoose.connect(uri);
try {
  const db = mongoose.connection.db!;
  const hello = await db.command({ hello: 1 });
  const counts = {
    credits: 0,
    invalid: 0,
    available: 0,
    pending: 0,
    expired: 0,
    spent: 0,
  };
  const now = new Date();
  for await (const row of db.collection<Reward>('rewards').find()) {
    counts.credits++;
    try {
      const original = walletUnits(row.points);
      const remaining =
        row.remainingUnits === undefined
          ? original
          : walletUnits(row.remainingUnits / 100);
      if (
        remaining > original ||
        (row.expiresAt && !Number.isFinite(row.expiresAt.getTime()))
      )
        throw new Error('Invalid credit metadata');
      if (row.state === 'redeemed') counts.spent += original;
      else {
        counts.spent += original - remaining;
        if (row.state === 'expired' || (row.expiresAt && row.expiresAt <= now))
          counts.expired += remaining;
        else if (row.state === 'pending') counts.pending += remaining;
        else counts.available += remaining;
      }
    } catch {
      counts.invalid++;
    }
  }
  const transactional = Boolean(hello.setName || hello.msg === 'isdbgrid');
  console.log(
    JSON.stringify({
      ...counts,
      available: counts.available / WALLET_SCALE,
      pending: counts.pending / WALLET_SCALE,
      expired: counts.expired / WALLET_SCALE,
      spent: counts.spent / WALLET_SCALE,
      transactional,
    }),
  );
  if (counts.invalid || !transactional) process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

import { Schema } from 'mongoose';
import type {
  CampaignInput,
  CampaignEditorRow,
} from '@mayahealth/types/campaign';
import type { Audience, nepalWindow } from './campaign-policy.js';

export interface Revision {
  input: CampaignInput;
  visibility: Audience;
  eligibility: Audience;
  revision: number;
  display: ReturnType<typeof nepalWindow>;
  earning: ReturnType<typeof nepalWindow>;
  publishedAt: Date;
  publishedBy: string;
}
export interface Campaign {
  version: number;
  status: CampaignEditorRow['status'];
  draft?: CampaignInput;
  live?: Revision;
  history: Revision[];
  editedBy: string;
  publishedVoucherCodes?: string[];
}
export const campaignSchema = new Schema<Campaign>(
  {
    version: { type: Number, required: true },
    status: {
      type: String,
      enum: ['draft', 'published', 'paused'],
      required: true,
    },
    draft: Schema.Types.Mixed,
    live: Schema.Types.Mixed,
    history: [Schema.Types.Mixed],
    editedBy: { type: String, required: true },
    publishedVoucherCodes: { type: [String], default: undefined },
  },
  { timestamps: true, collection: 'campaigns', minimize: false },
);
campaignSchema.index({ status: 1, 'live.display.end': 1 });
campaignSchema.index(
  { publishedVoucherCodes: 1 },
  { unique: true, sparse: true },
);

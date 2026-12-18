import { Schema } from 'mongoose';
import type {
  CampaignInput,
  CampaignDraftForm,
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
  draftForm?: CampaignDraftForm;
  live?: Revision;
  history: Revision[];
  createdAt?: Date;
  createdBy?: string;
  updatedAt?: Date;
  editedBy: string;
  pausedAt?: Date;
  pausedBy?: string;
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
    draftForm: Schema.Types.Mixed,
    live: Schema.Types.Mixed,
    history: [Schema.Types.Mixed],
    createdBy: String,
    editedBy: { type: String, required: true },
    pausedAt: Date,
    pausedBy: String,
    publishedVoucherCodes: { type: [String], default: undefined },
  },
  { timestamps: true, collection: 'campaigns', minimize: false },
);
campaignSchema.index({ status: 1, 'live.display.end': 1 });
campaignSchema.index(
  { publishedVoucherCodes: 1 },
  { unique: true, sparse: true },
);

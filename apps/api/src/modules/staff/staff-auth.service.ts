import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  Injectable,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';

import { JwtService } from '@nestjs/jwt';

import { ConfigService } from '@nestjs/config';
import { RewardsService } from '../rewards/rewards.service.js';

import { Model, Types } from 'mongoose';

import * as bcrypt from 'bcrypt';

import {
  randomBytes,
  randomUUID,
} from 'node:crypto';

import {
  Staff,
  StaffDocument,
  StaffRole,
} from './staff.schema.js';

import {
  StaffRefreshToken,
  StaffRefreshTokenDocument,
  STAFF_REFRESH_TOKEN_TTL_SECONDS,
  hashStaffRefreshToken,
} from './staff-refresh-token.schema.js';

import {
  AddStaffDto,
  ChangePasswordDto,
  CreateManagedStaffDto,
  UpdateManagedStaffDto,
  StaffLoginDto,
  StaffPreferencesDto,
} from './dto/staff-auth.dto.js';

import {
  Medicine,
  MedicineDocument,
} from '../health/medicine.schema.js';

export interface StaffAuthUser {
  staffId: string;
  pharmacyId: string;
  role: StaffRole;
}

@Injectable()
export class StaffAuthService {
  constructor(
    @InjectModel(Staff.name)
    private readonly staffModel: Model<StaffDocument>,

    @InjectModel(StaffRefreshToken.name)
    private readonly refreshTokenModel: Model<StaffRefreshTokenDocument>,

    @InjectModel(Medicine.name)
    private readonly medicineModel: Model<MedicineDocument>,

    private readonly jwtService: JwtService,

    private readonly config: ConfigService,
    @Optional() private readonly rewards?: RewardsService,
  ) {}

  async preferences(user: StaffAuthUser) {
    const staff = await this.staffModel.findOne({ staffId: user.staffId, isActive: true });
    if (!staff) throw new UnauthorizedException();
    return { preferredLanguage: staff.preferredLanguage ?? null };
  }

  async updatePreferences(user: StaffAuthUser, dto: StaffPreferencesDto) {
    const staff = await this.staffModel.findOneAndUpdate(
      { staffId: user.staffId, isActive: true },
      { $set: { preferredLanguage: dto.preferredLanguage } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!staff) throw new UnauthorizedException();
    return { preferredLanguage: staff.preferredLanguage };
  }

  async login(dto: StaffLoginDto) {
    const staff = await this.staffModel
      .findOne({
        staffId: dto.staffId,
      })
      .select('+passwordHash');

    if (
      !staff ||
      !staff.isActive ||
      !(await bcrypt.compare(
        dto.password,
        staff.passwordHash,
      ))
    ) {
      throw new UnauthorizedException(
        'Invalid staff credentials',
      );
    }

    return this.issueTokens(staff);
  }

  async addStaff(
    user: StaffAuthUser,
    dto: AddStaffDto,
  ) {
    this.requireAdmin(user);

    const pharmacy = await this.staffModel.findOne({
      pharmacyId: user.pharmacyId,
    });

    if (!pharmacy) {
      throw new UnauthorizedException(
        'Pharmacy not found',
      );
    }

    const staffId = `${user.pharmacyId}-staff-${randomUUID().slice(0, 8)}`;

    const temporaryPassword =
      this.generateTemporaryPassword();

    const staff = await this.staffModel.create({
      staffId,

      fullName: dto.fullName.trim(),

      passwordHash: await bcrypt.hash(
        temporaryPassword,
        12,
      ),

      pharmacyId: pharmacy.pharmacyId,

      pharmacyName: pharmacy.pharmacyName,

      role: 'pharmacist',

      isActive: true,

      mustChangePassword: true,
    } as any);

    return {
      staff: this.toStaffResponse(staff),

      credentials: {
        staffId,
        temporaryPassword,
      },
    };
  }

  async listStaff(user: StaffAuthUser) {
    this.requireAdmin(user);

    const staff = await this.staffModel
      .find({
        pharmacyId: user.pharmacyId,
      })
      .sort({
        createdAt: 1,
      });

    return {
      staff: staff.map((member) =>
        this.toStaffResponse(member),
      ),
    };
  }

  async listManagedStaff(user: StaffAuthUser) {
    this.requireSuperadmin(user);
    const staff = await this.staffModel
      .find({ role: { $in: ['admin', 'pharmacist'] } })
      .sort({ pharmacyName: 1, staffId: 1 });
    return staff.map((member) => this.toManagedStaffResponse(member));
  }

  async createManagedStaff(user: StaffAuthUser, dto: CreateManagedStaffDto) {
    this.requireSuperadmin(user);
    if (Buffer.byteLength(dto.password, 'utf8') > 72)
      throw new BadRequestException('Password must be at most 72 bytes');

    try {
      const staff = await this.staffModel.create({
        staffId: dto.staffId,
        fullName: dto.fullName.trim(),
        email: dto.email.toLowerCase(),
        pharmacyId: dto.pharmacyId,
        pharmacyName: dto.pharmacyName.trim(),
        role: dto.role,
        isActive: true,
        passwordHash: await bcrypt.hash(dto.password, 12),
      });
      return this.toManagedStaffResponse(staff);
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ConflictException('Staff ID or email is already in use');
      throw error;
    }
  }

  async updateManagedStaff(user: StaffAuthUser, staffId: string, dto: UpdateManagedStaffDto) {
    this.requireSuperadmin(user);
    const staff = await this.staffModel.findOneAndUpdate(
      { staffId, role: { $in: ['admin', 'pharmacist'] } },
      {
        $set: {
          pharmacyId: dto.pharmacyId,
          pharmacyName: dto.pharmacyName.trim(),
          role: dto.role,
          isActive: dto.isActive,
        },
        $inc: { accessVersion: 1 },
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!staff) throw new NotFoundException('Staff account not found');
    return this.toManagedStaffResponse(staff);
  }

  async updateCampaignPublisher(user: StaffAuthUser, staffId: string, enabled: boolean) {
    this.requireSuperadmin(user);
    const staff = await this.staffModel.findOneAndUpdate(
      { staffId, role: 'admin' },
      { $set: { campaignPublisher: enabled } },
      { returnDocument: 'after' },
    );
    if (!staff) throw new NotFoundException('Staff admin account not found');
    return this.toManagedStaffResponse(staff);
  }

  async canManageCampaigns(user: StaffAuthUser): Promise<boolean> {
    if (user.role === 'superadmin') return true;
    if (user.role !== 'admin') return false;
    const staff = await this.staffModel
      .findOne({ staffId: user.staffId, role: 'admin', isActive: true })
      .select('staffId campaignPublisher')
      .lean();
    return staff !== null && this.hasPublisherPermission(staff);
  }

  private hasPublisherPermission(staff: Pick<Staff, 'staffId' | 'campaignPublisher'>) {
    return staff.campaignPublisher ?? this.config
      .get<string>('CAMPAIGN_PUBLISHER_STAFF_IDS', '')
      .split(',')
      .some((id) => id.trim() === staff.staffId);
  }

  private toManagedStaffResponse(staff: StaffDocument) {
    return {
      ...this.toStaffResponse(staff),
      campaignPublisher: staff.role === 'admin' && this.hasPublisherPermission(staff),
    };
  }

  private requireSuperadmin(user: StaffAuthUser) {
    if (user.role !== 'superadmin')
      throw new ForbiddenException('Superadmin access required');
  }

  async changePassword(
    user: StaffAuthUser,
    dto: ChangePasswordDto,
  ) {
    const staff = await this.staffModel
      .findOne({
        staffId: user.staffId,
      })
      .select('+passwordHash');

    if (
      !staff ||
      !staff.isActive ||
      !(await bcrypt.compare(
        dto.currentPassword,
        staff.passwordHash,
      ))
    ) {
      throw new UnauthorizedException(
        'Current password is incorrect',
      );
    }

    staff.passwordHash = await bcrypt.hash(
      dto.newPassword,
      12,
    );

    staff.set(
      'mustChangePassword',
      false,
    );

    await staff.save();

    return {
      success: true,
      mustChangePassword: false,
    };
  }

  /**
   * Get active medicines belonging to a member.
   *
   * This endpoint is specifically used by the
   * pharmacist/staff application.
   */
 async getMemberMedications(memberId: string) {
  if (!Types.ObjectId.isValid(memberId)) {
    throw new UnauthorizedException('Invalid member ID');
  }

  const medications = await this.medicineModel
    .find({
      memberId: memberId,
      status: 'active',
    })
    .sort({ createdAt: -1 })
    .lean();

  return {
    medications,
    availablePoints: this.rewards
      ? await this.rewards.getTotalPoints(memberId)
      : undefined,
  };
}

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException(
        'Refresh token is required',
      );
    }

    let payload: {
      staffId: string;
      sessionId: string;
      accessVersion?: number;
    };

    try {
      payload =
        await this.jwtService.verifyAsync(
          refreshToken,
          {
            secret:
              this.config.getOrThrow<string>(
                'JWT_REFRESH_SECRET',
              ),
          },
        );
    } catch {
      throw new UnauthorizedException(
        'Invalid refresh token',
      );
    }

    const stored =
      await this.refreshTokenModel.findOne({
        tokenHash:
          hashStaffRefreshToken(refreshToken),

        revokedAt: null,
      });

    if (
      !stored ||
      stored.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException(
        'Refresh token revoked',
      );
    }

    const staff =
      await this.staffModel.findOne({
        staffId: payload.staffId,
        isActive: true,
      });

    if (!staff || (staff.accessVersion ?? 0) !== (payload.accessVersion ?? 0))
      throw new UnauthorizedException('Staff session expired');

    const tokens = await this.issueTokens(
      staff,
      payload.sessionId,
    );

    await this.refreshTokenModel.updateOne(
      {
        _id: stored._id,
      },
      {
        revokedAt: new Date(),
        replacedByTokenHash:
          hashStaffRefreshToken(
            tokens.refreshToken,
          ),
      },
    );

    return tokens;
  }

  async logout(refreshToken: string) {
    if (!refreshToken) {
      return {
        success: true,
      };
    }

    await this.refreshTokenModel.updateOne(
      {
        tokenHash:
          hashStaffRefreshToken(refreshToken),

        revokedAt: null,
      },
      {
        revokedAt: new Date(),
      },
    );

    return {
      success: true,
    };
  }

  private requireAdmin(
    user: StaffAuthUser,
  ) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Admin access required',
      );
    }
  }

  private generateTemporaryPassword() {
    return `Maya-${randomBytes(9).toString(
      'base64url',
    )}`;
  }

  private toStaffResponse(
    staff: StaffDocument,
  ) {
    return {
      staffId: staff.staffId,

      fullName: staff.fullName,

      pharmacyId: staff.pharmacyId,

      pharmacyName: staff.pharmacyName,

      role: staff.role,

      mustChangePassword: Boolean(
        staff.get('mustChangePassword'),
      ),

      isActive: staff.isActive,
      preferredLanguage: staff.preferredLanguage,
    };
  }

  private async issueTokens(
    staff: StaffDocument,
    sessionId: string = randomUUID(),
  ) {
    const payload = {
      sub: staff.staffId,

      staffId: staff.staffId,

      pharmacyId: staff.pharmacyId,

      role: staff.role,
      accessVersion: staff.accessVersion ?? 0,
      sessionId,
    };

    const accessToken =
      await this.jwtService.signAsync(
        payload,
        {
          secret:
            this.config.getOrThrow<string>(
              'JWT_ACCESS_SECRET',
            ),

          expiresIn: '15m',
        },
      );

    const refreshToken =
      await this.jwtService.signAsync(
        // `jti` guarantees every signed refresh token is distinct even when
        // payload + iat collide to the same second. Without it a refresh that
        // lands in the same second as the login re-signs a byte-identical JWT,
        // whose hash then trips the unique index in create() below (E11000).
        { ...payload, jti: randomUUID() },
        {
          secret:
            this.config.getOrThrow<string>(
              'JWT_REFRESH_SECRET',
            ),

          expiresIn: '7d',
        },
      );

    await this.refreshTokenModel.create({
      staffId: staff.staffId,

      sessionId,

      tokenHash:
        hashStaffRefreshToken(
          refreshToken,
        ),

      expiresAt: new Date(
        Date.now() +
          STAFF_REFRESH_TOKEN_TTL_SECONDS *
            1000,
      ),
    });

    return {
      accessToken,

      refreshToken,

      staff: {
        ...this.toStaffResponse(staff),
      },
    };
  }
}

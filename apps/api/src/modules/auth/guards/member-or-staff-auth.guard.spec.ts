import { jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';

import { MemberOrStaffAuthGuard } from './member-or-staff-auth.guard.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { StaffJwtGuard } from '../../staff/staff-jwt.guard.js';

// Never read while the inner guards' canActivate is mocked.
const context = {} as ExecutionContext;

describe('MemberOrStaffAuthGuard', () => {
  let guard: MemberOrStaffAuthGuard;
  let memberAttempt: ReturnType<typeof jest.spyOn>;
  let staffAttempt: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    guard = new MemberOrStaffAuthGuard();
    memberAttempt = jest.spyOn(JwtAuthGuard.prototype, 'canActivate');
    staffAttempt = jest.spyOn(StaffJwtGuard.prototype, 'canActivate');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('accepts a member token without consulting the staff strategy', async () => {
    memberAttempt.mockResolvedValue(true);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(staffAttempt).not.toHaveBeenCalled();
  });

  it('falls back to the staff strategy when the member strategy rejects', async () => {
    memberAttempt.mockRejectedValue(new UnauthorizedException());
    staffAttempt.mockResolvedValue(true);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(memberAttempt.mock.invocationCallOrder[0]).toBeLessThan(
      staffAttempt.mock.invocationCallOrder[0],
    );
  });

  it('rejects when neither a member nor a staff token is valid', async () => {
    memberAttempt.mockRejectedValue(new UnauthorizedException());
    staffAttempt.mockRejectedValue(
      new UnauthorizedException('Invalid staff token'),
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

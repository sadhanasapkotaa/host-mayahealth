import { Injectable, NotImplementedException } from '@nestjs/common';
import { StaffLoginDto, StaffRegisterDto } from './dto/staff-auth.dto.js';

/**
 * Backend boundary for pharmacist/admin authentication.
 *
 * TODO (Piece 2): inject Staff + refresh-token repositories, hash passwords with
 * bcrypt, issue short-lived staff JWTs, rotate refresh tokens, and audit login events.
 * This scaffold intentionally does not persist data because no database integration
 * or environment variables were approved for this piece.
 */
@Injectable()
export class StaffAuthService {
  register(_dto: StaffRegisterDto) {
    throw new NotImplementedException('Staff registration requires the configured database');
  }

  login(_dto: StaffLoginDto) {
    throw new NotImplementedException('Staff login requires the configured database');
  }

  refresh(_refreshToken: string) {
    throw new NotImplementedException('Staff token refresh requires the configured database');
  }

  logout(_refreshToken: string) {
    throw new NotImplementedException('Staff logout requires the configured database');
  }
}

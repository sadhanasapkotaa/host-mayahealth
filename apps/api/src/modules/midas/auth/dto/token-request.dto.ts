import {
  IsByteLength,
  IsNotEmpty,
  IsString,
  ValidateIf,
} from 'class-validator';
export class TokenRequestDto {
  @IsString() @IsNotEmpty() grant_type: string;
  @IsString() @IsNotEmpty() client_assertion_type: string;
  @IsString() @IsByteLength(1, 4096) client_assertion: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  client_id?: string;
}

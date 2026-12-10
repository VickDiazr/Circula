import { Equals, IsBoolean, IsEmail, IsEnum, IsNotEmpty, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { NormalizeEmail, Trim } from '../../common/transforms.js';
import { AccountType } from '../account-type.js';

export class RegisterDto {
  @IsEnum(AccountType)
  accountType: AccountType;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ValidateIf((dto: RegisterDto) => dto.accountType === AccountType.PERSON)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName?: string;

  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  policyVersion: string;

  @IsBoolean()
  @Equals(true)
  acceptsPolicy: boolean;

  @IsBoolean()
  @Equals(true)
  isAdult: boolean;
}

export class VerifyEmailDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Matches(/^\d{6}$/)
  code: string;
}

export class ResendCodeDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class LoginDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}

export class RefreshDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  refreshToken: string;
}

export class DeleteAccountDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;
}

export class UpdateProfileDto {
  @ValidateIf((dto: UpdateProfileDto) => dto.name !== undefined)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ValidateIf((dto: UpdateProfileDto) => dto.lastName !== undefined)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName?: string;
}

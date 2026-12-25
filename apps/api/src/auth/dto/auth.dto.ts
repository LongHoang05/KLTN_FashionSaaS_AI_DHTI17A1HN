import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class RegisterCustomerDto {
  @ApiProperty({ example: 'Trần Khách Hàng A' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: 'customer.new@urban-basic.local' })
  @IsEmail()
  @MaxLength(190)
  email!: string;

  @ApiProperty({ example: '0912345678' })
  @IsString()
  @Matches(/^[0-9+\-\s]{9,20}$/, { message: 'Số điện thoại không hợp lệ' })
  phone!: string;

  @ApiProperty({ example: 'MatKhau123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @MaxLength(128)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Mật khẩu phải bao gồm cả chữ cái và chữ số',
  })
  password!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'customer.a@urban-basic.local' })
  @IsEmail()
  @MaxLength(190)
  email!: string;

  @ApiProperty({ example: 'MatKhau123' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Trần Minh Anh' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ example: '0987654321' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/^[0-9+\-\s]{9,20}$/, { message: 'Số điện thoại không hợp lệ' })
  phone?: string;
}

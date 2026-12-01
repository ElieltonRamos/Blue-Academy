import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { ValidationMessages, trim } from '../../../core/utils/validation';

export class LoginDto {
  @ApiProperty({ example: 'admin@academiablue.com.br', description: 'Email do usuário' })
  @Transform(trim)
  @IsEmail({}, { message: ValidationMessages.IS_EMAIL() })
  email: string;

  @ApiProperty({ example: 'senha-segura', description: 'Senha do usuário' })
  @IsString({ message: ValidationMessages.IS_STRING('A senha') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_EMPTY('A senha') })
  password: string;
}

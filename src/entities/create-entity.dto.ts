import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

export class CreateEntityDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la entidad es requerido' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'El código de la entidad es requerido' })
  code: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  active?: boolean;
}

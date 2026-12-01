import {
  IsString, IsNotEmpty, IsNumber,
  IsBoolean, IsOptional, Min,
} from 'class-validator';

export class CreateRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'La entidad es requerida' })
  entityId!: string;

  @IsString()
  @IsNotEmpty({ message: 'El programa es requerido' })
  program!: string;

  @IsString()
  @IsNotEmpty({ message: 'El tipo de inversión es requerido' })
  investmentType!: string;

  @IsString()
  @IsNotEmpty({ message: 'La descripción es requerida' })
  description!: string;

  @IsNumber({}, { message: 'El monto debe ser un número' })
  @Min(0.01, { message: 'El monto debe ser mayor a 0' })
  amount!: number;

  @IsString()
  @IsNotEmpty({ message: 'El proveedor es requerido' })
  provider!: string;

  @IsString()
  @IsNotEmpty({ message: 'El destino es requerido' })
  destination!: string;

  @IsString()
  @IsNotEmpty({ message: 'La fundamentación es requerida' })
  justification!: string;

  @IsBoolean()
  @IsOptional()
  isReplacement?: boolean;

  @IsString()
  @IsOptional()
  providerOfferUrl?: string;
}

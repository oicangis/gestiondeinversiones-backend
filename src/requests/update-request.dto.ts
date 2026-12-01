import {
  IsString, IsNumber, IsBoolean,
  IsOptional, Min,
} from 'class-validator';

export class UpdateRequestDto {
  @IsString()
  @IsOptional()
  program?: string;

  @IsString()
  @IsOptional()
  investmentType?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsOptional()
  @Min(0.01)
  amount?: number;

  @IsString()
  @IsOptional()
  provider?: string;

  @IsString()
  @IsOptional()
  destination?: string;

  @IsString()
  @IsOptional()
  justification?: string;

  @IsBoolean()
  @IsOptional()
  isReplacement?: boolean;

  @IsString()
  @IsOptional()
  providerOfferUrl?: string;
}

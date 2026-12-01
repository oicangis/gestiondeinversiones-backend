import { IsString, IsNotEmpty } from 'class-validator';

export class RejectRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'El motivo de rechazo es requerido' })
  rejectionReason!: string;

  @IsString()
  @IsNotEmpty({ message: 'Las observaciones son requeridas' })
  rejectionObservations!: string;
}

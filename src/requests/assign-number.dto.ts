import { IsString, IsNotEmpty } from 'class-validator';

export class AssignNumberDto {
  @IsString()
  @IsNotEmpty({ message: 'El número de aprobación es requerido' })
  approvalNumber!: string;
}

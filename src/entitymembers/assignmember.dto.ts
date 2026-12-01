import { IsString, IsNotEmpty, IsArray, ArrayNotEmpty } from 'class-validator';

export class AssignMemberDto {
  @IsString()
  @IsNotEmpty({ message: 'El userId es requerido' })
  userId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'Debe asignar al menos un rol' })
  @IsString({ each: true })
  roleIds: string[];
}

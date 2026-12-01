import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const prisma = new PrismaClient();
const entities = [
  { code: '102', name: 'INMOBILIARIA CUBANA, S. A.', active: true },
  { code: '105', name: 'FINANCIERA CIMEX, S. A.', active: true },
  { code: '108', name: 'INVERSIONES CIMEX, S.A.', active: true },
  { code: '114', name: 'ZONA ESPECIALIZADA DE LOGISTICA Y COMERCIO, S.A. (ZELCOM)', active: true },
  { code: '115', name: 'CIMEX HOLDING', active: true },
  { code: '123', name: 'MELFI MARINE CORPORATION, S. A.', active: true },
  { code: '125', name: 'AUDITA S. A.', active: true },
  { code: '133', name: 'ECUSE S. A.', active: true },
  { code: '139', name: 'RESTAURANTES CENTRO HISTORICO S.A.', active: true },
  { code: '140', name: 'RESIDENCIAL TARARA, S.A.', active: true },
];
 
const roles = [
  {name:'SOLICITANTE', description:'Inicia el proceso de solicitud de inversión' },
  {name:'DIRECTOR_ECONOMICO', description:'Revisa y valida la correctitud de la solicitud' },
  {name:'JEFE_DE_ENTIDAD', description:'Aprueba la solicitud desde perspectiva estratégica' },
  {name:'ESPECIALISTA_INVERSIONES',description:'Presenta la solicitud ante el Comité de Inversiones' },
];
 
async function main() {
  console.log('🌱 Iniciando seed de la base de datos...\n');
 
  // Roles 
  console.log('Creando roles del sistema...');
  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
    console.log(`  ✓ Rol: ${role.name}`);
  }
 
  // Entidades
  console.log('\nCreando entidades de CIMEX Aster S.A....');
  for (const entity of entities) {
    await prisma.entity.upsert({
      where: { code: entity.code },
      update: { name: entity.name, active: entity.active },
      create: entity,
    });
    console.log(`  ✓ [${entity.code}] ${entity.name}`);
  }
 
  // Usuario administrador inicial
  console.log('\nCreando usuario administrador inicial...');
  const adminPassword = await bcrypt.hash('Admin1234!', 12);
  await prisma.user.upsert({
    where:  { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: adminPassword,
      firstName: 'Administrador',
      lastName: 'Sistema',
      email: 'admin@cimex.cu',
    },
  });
  console.log('  ✓ Usuario: admin / Admin1234!');
 
  console.log('\n✅ Seed completado exitosamente.');
}
 
main()
  .catch((e) => {
    console.error('❌ Error en el seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
 
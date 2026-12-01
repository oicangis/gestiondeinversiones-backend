import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { join } from 'path';
import * as fs from 'fs';

//POR FAVORRORORORORORORO NO PONERSE A TRASTEAR EL CODIGO=APEJGOKSLREAMGLKERMG 

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Prefijo global
  app.setGlobalPrefix('api');

  // CORS
  app.enableCors({
    origin: [
      'http://localhost:5173',
      'http://localhost:3000',
      'https://gestiondeinversiones-frontend.vercel.app',
    ],
    credentials: true,
  });

  // Servir PDFs generados como archivos estáticos
  const uploadsPath = join(process.cwd(), 'uploads', 'pdfs');
  if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
  }
  app.useStaticAssets(uploadsPath, { prefix: '/pdfs' });

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`🚀 Servidor corriendo en http://localhost:${port}/api`);
  console.log(`📄 PDFs disponibles en http://localhost:${port}/pdfs`);
}

bootstrap();

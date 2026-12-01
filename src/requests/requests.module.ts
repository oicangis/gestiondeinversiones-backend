import { Module } from '@nestjs/common';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { PdfModule } from '../pdf/pdf.module';
import { DocusealModule } from '../docuseal/docuseal.module';

@Module({
  imports: [PdfModule, DocusealModule],
  controllers: [RequestsController],
  providers: [RequestsService],
  exports: [RequestsService],
})
export class RequestsModule {}

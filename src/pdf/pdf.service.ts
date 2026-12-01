import { Injectable, Logger } from '@nestjs/common';
import { join } from 'path';
import * as fs from 'fs';
const PDFDocument = require('pdfkit');

export interface RequestPdfData {
  requestNumber:    string;
  createdAt:        Date;
  entity:           { name: string; code: string };
  creator:          { firstName: string; lastName: string };
  program:          string;
  investmentType:   string;
  description:      string;
  amount:           number;
  provider:         string;
  destination:      string;
  isReplacement:    boolean;
  justification:    string;
  providerOfferUrl?: string | null;
}

@Injectable()
export class PdfService {
  private readonly logger   = new Logger(PdfService.name);
  private readonly pdfDir   = join(process.cwd(), 'uploads', 'pdfs');

  constructor() {
    if (!fs.existsSync(this.pdfDir)) {
      fs.mkdirSync(this.pdfDir, { recursive: true });
    }
  }

  /**
    Genera el PDF, lo guarda en disco y retorna:
    buffer: para enviarlo a DocuSeal
    localUrl: URL pública para descargarlo directamente
   */
  async generateAndSave(data: RequestPdfData): Promise<{ buffer: Buffer; localUrl: string }> {
    const buffer   = await this.generateRequestPdf(data);
    const filename = `${data.requestNumber}.pdf`;
    const filepath = join(this.pdfDir, filename);

    fs.writeFileSync(filepath, buffer);
    this.logger.log(`PDF guardado: ${filepath}`);

    const localUrl = `http://localhost:3001/pdfs/${filename}`;
    return { buffer, localUrl };
  }

  generateRequestPdf(data: RequestPdfData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc    = new PDFDocument({ margin: 60, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data',  (chunk: Buffer) => chunks.push(chunk));
      doc.on('end',   () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const BLUE  = '#0a2d50';
      const LGRAY = '#f5f7fa';
      const DGRAY = '#444444';

      //  Encabezado 
      doc.rect(0, 0, doc.page.width, 90).fill(BLUE);
      doc.fillColor('white')
         .fontSize(18).font('Helvetica-Bold')
         .text('CIMEX Aster S.A.', 60, 20);
      doc.fontSize(11).font('Helvetica')
         .text('Solicitud de Inversión — Sistema de Gestión Digital', 60, 46);
      doc.fontSize(10)
         .text(`N° ${data.requestNumber}`, 60, 64)
         .text(
           `Fecha: ${new Date(data.createdAt).toLocaleDateString('es-CU')}`,
           doc.page.width - 200, 64,
         );

      //  Información General 
      let y = 110;
      this.sectionTitle(doc, 'Información General', y, BLUE);
      y += 28;

      const infoFields: [string, string][] = [
        ['Entidad Solicitante', `[${data.entity.code}] ${data.entity.name}`],
        ['Solicitante', `${data.creator.firstName} ${data.creator.lastName}`],
        ['Programa', data.program],
        ['Tipo de Inversión', data.investmentType],
        ['Destino', data.destination],
        ['Es Reposición', data.isReplacement ? 'Sí' : 'No'],
      ];
      for (const [label, value] of infoFields) {
        this.fieldRow(doc, label, value, y, LGRAY, DGRAY);
        y += 26;
      }

      //  Datos Financieros 
      y += 14;
      this.sectionTitle(doc, 'Datos Financieros', y, BLUE);
      y += 28;

      this.fieldRow(doc, 'Monto Solicitado',
        `$${data.amount.toLocaleString('es-CU')} USD`, y, LGRAY, DGRAY);
      y += 26;
      this.fieldRow(doc, 'Proveedor', data.provider, y, LGRAY, DGRAY);
      y += 26;
      this.fieldRow(doc, 'Descripción', data.description, y, LGRAY, DGRAY);
      y += 26;

      if (data.providerOfferUrl) {
        this.fieldRow(doc, 'Oferta del Proveedor', data.providerOfferUrl, y, LGRAY, DGRAY);
        y += 26;
      }

      //  Fundamentación
      y += 14;
      this.sectionTitle(doc, 'Fundamentación de la Solicitud', y, BLUE);
      y += 28;

      doc.fillColor(DGRAY).fontSize(10).font('Helvetica')
         .text(data.justification, 60, y, {
           width: doc.page.width - 120, align: 'justify', lineGap: 4,
         });

      y = doc.y + 30;

      // Firmas 
      if (y > doc.page.height - 260) { doc.addPage(); y = 60; }

      this.sectionTitle(doc, 'Aprobaciones y Firmas Digitales', y, BLUE);
      y += 28;

      const firmantes = [
        { rol: 'Solicitante',nombre: `${data.creator.firstName} ${data.creator.lastName}` },
        { rol: 'Director Económico', nombre: '________________________________' },
        { rol: 'Jefe de la Entidad',nombre: '________________________________' },
        { rol: 'Especialista de Inversiones', nombre: '________________________________' },
      ];

      for (const f of firmantes) {
        doc.rect(60, y, doc.page.width - 120, 48).fillAndStroke(LGRAY, '#dde1e8');
        doc.fillColor(BLUE).fontSize(9).font('Helvetica-Bold').text(f.rol.toUpperCase(), 74, y + 8);
        doc.fillColor(DGRAY).fontSize(10).font('Helvetica').text('Nombre: ' + f.nombre, 74, y + 22);
        doc.fillColor(DGRAY).fontSize(10)
           .text('Firma: ________________________________    Fecha: ___________', 74, y + 36);
        y += 58;
      }

      //  Pie de página 
      doc.rect(0, doc.page.height - 36, doc.page.width, 36).fill('#e8edf3');
      doc.fillColor('#888').fontSize(8).font('Helvetica')
         .text(
           `Documento generado por el Sistema de Gestión de Inversiones de CIMEX Aster S.A. | ${new Date().toLocaleString('es-CU')}`,
           60, doc.page.height - 22,
           { width: doc.page.width - 120, align: 'center' },
         );

      doc.end();
    });
  }

  private sectionTitle(doc: any, title: string, y: number, color: string) {
    doc.rect(60, y, doc.page.width - 120, 22).fill(color);
    doc.fillColor('white').fontSize(10).font('Helvetica-Bold').text(title, 68, y + 6);
  }

  private fieldRow(doc: any, label: string, value: string, y: number, bg: string, textColor: string) {
    doc.rect(60, y, doc.page.width - 120, 24).fillAndStroke(bg, '#dde1e8');
    doc.fillColor('#666').fontSize(9).font('Helvetica-Bold').text(label + ':', 68, y + 7, { width: 160 });
    doc.fillColor(textColor).fontSize(9).font('Helvetica').text(value, 234, y + 7, { width: doc.page.width - 300 });
  }
}

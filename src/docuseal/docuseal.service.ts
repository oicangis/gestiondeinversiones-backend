import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
const axios    = require('axios');
const FormData = require('form-data');

export interface SignatureRequest {
  requestId: string;
  requestNumber: string;
  signerName: string;
  signerEmail: string;
  pdfBuffer: Buffer;
}

export interface SignatureResult {
  submissionId: number;
  signingUrl: string;
}

@Injectable()
export class DocusealService {
  private readonly logger = new Logger(DocusealService.name);
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = config.get<string>('DOCUSEAL_URL') ?? 'http://localhost:3003';
    this.token = config.get<string>('DOCUSEAL_TOKEN') ?? '';
  }

  private get headers() {
    return { 'X-Auth-Token': this.token };
  }

  /**
    Sube el PDF ya generado como plantilla en DocuSeal
    Crea una submission para que el firmante pueda firmar
   */
  async createSignatureRequest(data: SignatureRequest): Promise<SignatureResult> {
    // 1. Subir PDF como plantilla
    const templateId = await this.uploadPdfAsTemplate(data.pdfBuffer, data.requestNumber);

    // 2. Crear submission con el firmante
    const result = await this.createSubmission(
      templateId,
      data.signerName,
      data.signerEmail,
      data.requestNumber,
    );

    return result;
  }

  /**
    Sube el PDF directamente como plantilla usando el endpoint gratuito.
    Este endpoint acepta un archivo PDF y lo convierte en plantilla firmable.
   */
  private async uploadPdfAsTemplate(pdfBuffer: Buffer, requestNumber: string): Promise<number> {
    const form = new FormData();
    form.append('documents[][file]', pdfBuffer, {
      filename:    `solicitud-${requestNumber}.pdf`,
      contentType: 'application/pdf',
    });
    form.append('name', `Solicitud de Inversión ${requestNumber}`);

    this.logger.log(`Subiendo PDF a DocuSeal: solicitud-${requestNumber}.pdf`);

    const response = await axios.post(
      `${this.baseUrl}/api/templates`,
      form,
      {
        headers: {
          ...this.headers,
          ...form.getHeaders(),
        },
        maxContentLength: Infinity,
        maxBodyLength:    Infinity,
      },
    );

    const templateId = response.data?.id;
    if (!templateId) {
      throw new Error(`DocuSeal no retornó ID de plantilla. Respuesta: ${JSON.stringify(response.data)}`);
    }

    this.logger.log(`Plantilla creada en DocuSeal con ID: ${templateId}`);
    return templateId;
  }

  /**
    Crea una submission (solicitud de firma) para un firmante.
   */
  private async createSubmission(
    templateId:    number,
    signerName:    string,
    signerEmail:   string,
    requestNumber: string,
  ): Promise<SignatureResult> {
    const payload = {
      template_id: templateId,
      send_email:  false,
      submitters: [
        {
          name:  signerName,
          email: signerEmail,
          role:  'First Party',  // rol por defecto en plantillas subidas directamente
        },
      ],
    };

    this.logger.log(`Creando submission para ${signerName} (${signerEmail})`);

    const response = await axios.post(
      `${this.baseUrl}/api/submissions`,
      payload,
      {
        headers: {
          ...this.headers,
          'Content-Type': 'application/json',
        },
      },
    );

    const submissions = response.data;
    const first       = Array.isArray(submissions) ? submissions[0] : submissions;

    // DocuSeal PUEDE retornar el slug en distintos lugares según la versión OKKKKK :))))))))))
    const slug =
      first?.slug ??
      first?.submitters?.[0]?.slug ??
      first?.submitter?.slug;

    if (!slug) {
      this.logger.error(`Respuesta de DocuSeal sin slug: ${JSON.stringify(first)}`);
      throw new Error('DocuSeal no retornó URL de firma');
    }

    const signingUrl = `${this.baseUrl}/s/${slug}`;
    this.logger.log(`Submission creada. URL de firma: ${signingUrl}`);

    return {
      submissionId: first.id as number,
      signingUrl,
    };
  }

  /**
    Consulta el estado de una submission existente.
   */
  async getSubmissionStatus(submissionId: number) {
    const response = await axios.get(
      `${this.baseUrl}/api/submissions/${submissionId}`,
      { headers: this.headers },
    );
    return response.data;
  }
}

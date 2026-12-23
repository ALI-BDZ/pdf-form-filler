import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { PdfService } from './pdf.service';

const PDF_MAGIC = '%PDF-';

@Controller('api')
export class PdfController {
  constructor(private readonly pdfService: PdfService) {}

  @Post('fields')
  @UseInterceptors(FileInterceptor('template'))
  async extractFields(@UploadedFile() file?: Express.Multer.File) {
    this.assertPdf(file);
    return this.pdfService.extractFields(file.buffer);
  }

  @Post('render')
  @UseInterceptors(FileInterceptor('template'))
  async renderPdf(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('data') dataJson: string | undefined,
    @Res() res: Response,
  ) {
    this.assertPdf(file);

    let parsed: unknown;
    try {
      parsed = JSON.parse(dataJson || '{}');
    } catch {
      throw new BadRequestException('data must be valid JSON');
    }

    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BadRequestException('data must be a JSON object');
    }

    let result: { buffer: Uint8Array; filename: string };
    try {
      result = await this.pdfService.fillPdf(file.buffer, parsed as Record<string, string | boolean>);
    } catch (err) {
      throw new BadRequestException(`Could not fill PDF: ${err.message}`);
    }

    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Content-Type', 'application/pdf');
    res.send(Buffer.from(result.buffer));
  }

  private assertPdf(file?: Express.Multer.File): asserts file is Express.Multer.File {
    if (!file) {
      throw new BadRequestException('No PDF uploaded');
    }
    if (file.buffer.subarray(0, PDF_MAGIC.length).toString('latin1') !== PDF_MAGIC) {
      throw new BadRequestException('Uploaded file is not a PDF');
    }
  }
}

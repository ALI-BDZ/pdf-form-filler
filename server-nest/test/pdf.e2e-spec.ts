import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from 'pdf-lib';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

async function makeFormPdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.getForm().createTextField('surname');
  return Buffer.from(await doc.save());
}

describe('PdfController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/fields rejects a non-PDF upload', async () => {
    await request(app.getHttpServer())
      .post('/api/fields')
      .attach('template', Buffer.from('hello'), { filename: 'note.txt', contentType: 'text/plain' })
      .expect(400);
  });

  it('POST /api/fields lists fields of a PDF form', async () => {
    const pdf = await makeFormPdf();
    const res = await request(app.getHttpServer())
      .post('/api/fields')
      .attach('template', pdf, { filename: 'form.pdf', contentType: 'application/pdf' })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.fields).toEqual([{ name: 'surname', type: 'Text' }]);
  });

  it('POST /api/render rejects invalid JSON', async () => {
    const pdf = await makeFormPdf();
    await request(app.getHttpServer())
      .post('/api/render')
      .field('data', '{not json')
      .attach('template', pdf, { filename: 'form.pdf', contentType: 'application/pdf' })
      .expect(400);
  });

  it('POST /api/render returns a filled PDF', async () => {
    const pdf = await makeFormPdf();
    const res = await request(app.getHttpServer())
      .post('/api/render')
      .field('data', JSON.stringify({ surname: 'Bouanane' }))
      .attach('template', pdf, { filename: 'form.pdf', contentType: 'application/pdf' })
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(201);

    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('filled_visa.pdf');
    expect(Buffer.from(res.body).subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });
});

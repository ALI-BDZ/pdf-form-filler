import { PDFDocument, StandardFonts } from 'pdf-lib';
import { PdfService } from './pdf.service';

async function makeFormPdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 400]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();

  const surname = form.createTextField('surname');
  surname.setText('');
  surname.addToPage(page, { x: 20, y: 340, width: 200, height: 20, font });

  const firstName = form.createTextField('first name');
  firstName.addToPage(page, { x: 20, y: 300, width: 200, height: 20, font });

  const city = form.createTextField('city');
  city.addToPage(page, { x: 20, y: 260, width: 200, height: 20, font });

  const agree = form.createCheckBox('agree');
  agree.addToPage(page, { x: 20, y: 220, width: 15, height: 15 });

  return Buffer.from(await doc.save());
}

describe('PdfService', () => {
  const service = new PdfService();

  it('lists form fields with their types', async () => {
    const pdf = await makeFormPdf();
    const result = await service.extractFields(pdf);

    expect(result.success).toBe(true);
    expect(result.fields).toEqual(
      expect.arrayContaining([
        { name: 'surname', type: 'Text' },
        { name: 'first name', type: 'Text' },
        { name: 'agree', type: 'CheckBox' },
      ]),
    );
  });

  it('returns a failure for a non-PDF buffer', async () => {
    const result = await service.extractFields(Buffer.from('not a pdf'));
    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('fills mapped fields and flattens the form', async () => {
    const pdf = await makeFormPdf();
    const { buffer, filename } = await service.fillPdf(pdf, {
      first_name: 'Ali',
      surname: 'Bouanane',
      city: 'Algiers',
      agree: true,
      unknown_field: 'ignored',
    });

    expect(filename).toBe('filled_visa.pdf');
    expect(Buffer.from(buffer).subarray(0, 5).toString('latin1')).toBe('%PDF-');

    const filled = await PDFDocument.load(buffer);
    expect(filled.getForm().getFields()).toHaveLength(0);
  });
});

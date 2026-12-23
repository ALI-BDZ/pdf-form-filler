import { Injectable } from '@nestjs/common';
import { PDFCheckBox, PDFDocument, PDFForm, PDFTextField } from 'pdf-lib';

export interface FieldInfo {
  name: string;
  type: string;
}

export type FillData = Record<string, string | boolean>;

const FIELD_MAPPINGS: Record<string, string[]> = {
  surname: ['surname of birth', 'family name', 'last name', 'surname of holder'],
  'first name': ['first name', 'given name', 'firstname', 'given names', 'forename'],
  first_name: ['first name', 'given name', 'firstname', 'given names', 'forename'],
  'last name': ['surname', 'surname of birth', 'family name'],
  last_name: ['surname', 'surname of birth', 'family name'],
  'date of birth': ['date of birth', 'dob', 'birth date', 'date of birth:'],
  date_of_birth: ['date of birth', 'dob', 'birth date', 'date of birth:'],
  'passport number': ['passport number', 'passport no', 'passport number:', 'passport no.'],
  passport_number: ['passport number', 'passport no', 'passport number:', 'passport no.'],
  nationality: ['nationality', 'citizenship', 'nationality:'],
  sex: ['sex', 'gender', 'sex:'],
  gender: ['sex', 'gender', 'gender:'],
  'place of birth': ['place of birth', 'birth place', 'place of birth:'],
  place_of_birth: ['place of birth', 'birth place', 'place of birth:'],
  address: ['address', 'address:', 'residential address'],
  city: ['city', 'town', 'city:'],
  country: ['country', 'country:', 'nationality'],
  phone: ['phone', 'telephone', 'phone number', 'mobile'],
  email: ['email', 'e-mail', 'email address', 'email:'],
  occupation: ['occupation', 'profession', 'occupation:'],
};

function fieldTypeName(field: { constructor: { name: string } }): string {
  return field.constructor.name.replace('PDF', '').replace('Field', '');
}

function findMatchingField(key: string, form: PDFForm) {
  const fields = form.getFields();
  const normalizedKey = key.toLowerCase().replace(/_/g, ' ').trim();

  const exact = fields.find((f) => f.getName() === key);
  if (exact) return exact;

  const ci = fields.find((f) => f.getName().toLowerCase() === key.toLowerCase());
  if (ci) return ci;

  const partial = fields.find((f) => {
    const pdfName = f.getName().toLowerCase();
    return pdfName.includes(normalizedKey) || normalizedKey.includes(pdfName);
  });
  if (partial) return partial;

  const mappedNames = FIELD_MAPPINGS[normalizedKey];
  if (mappedNames) {
    return fields.find((f) => mappedNames.includes(f.getName().toLowerCase()));
  }

  return undefined;
}

@Injectable()
export class PdfService {
  async extractFields(
    buffer: Buffer,
  ): Promise<{ success: boolean; fields?: FieldInfo[]; error?: string }> {
    try {
      const pdfDoc = await PDFDocument.load(buffer);
      const form = pdfDoc.getForm();
      const fields = form.getFields().map((f) => ({
        name: f.getName(),
        type: fieldTypeName(f),
      }));

      return { success: true, fields };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async fillPdf(buffer: Buffer, data: FillData): Promise<{ buffer: Uint8Array; filename: string }> {
    const pdfDoc = await PDFDocument.load(buffer);
    const form = pdfDoc.getForm();
    const results = { filled: [] as string[], errors: [] as { field: string; error: string }[] };

    for (const [fieldName, value] of Object.entries(data)) {
      try {
        const field = findMatchingField(fieldName, form);

        if (!field) {
          results.errors.push({ field: fieldName, error: 'No matching field found in PDF' });
          continue;
        }

        if (field instanceof PDFCheckBox) {
          if (value === true || value === 'true') {
            field.check();
          } else {
            field.uncheck();
          }
        } else if (field instanceof PDFTextField) {
          field.setText(value === undefined || value === null ? '' : String(value));
        } else {
          results.errors.push({ field: fieldName, error: `Unsupported field type: ${fieldTypeName(field)}` });
          continue;
        }

        results.filled.push(fieldName);
      } catch (e) {
        results.errors.push({ field: fieldName, error: e.message });
      }
    }

    form.flatten();
    const filledPdf = await pdfDoc.save();

    return { buffer: filledPdf, filename: 'filled_visa.pdf' };
  }
}

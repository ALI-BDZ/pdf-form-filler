# PDF Form Filler

A small NestJS API that lists the form fields in a PDF and fills text fields and checkboxes from a JSON object. It uses `pdf-lib` and returns the flattened PDF as a download.

The repository includes a blank Schengen visa application form as a sample. In the current sample, `POST /api/fields` returns four text fields: `surname`, `surname of birth`, `first name` and `date of birth`.

## API

The server listens on `http://localhost:3001` by default. Set `PORT` to change it.

### `POST /api/fields`

Multipart form data with a `template` field containing a PDF.

```bash
curl -X POST http://localhost:3001/api/fields \
  -F "template=@Visa Application Form.pdf"
```

Response:

```json
{
  "success": true,
  "fields": [
    { "name": "surname", "type": "Text" },
    { "name": "surname of birth", "type": "Text" },
    { "name": "first name", "type": "Text" },
    { "name": "date of birth", "type": "Text" }
  ]
}
```

If the upload starts with `%PDF-` but `pdf-lib` cannot parse the document, the endpoint returns HTTP 200 with `{ "success": false, "error": "..." }`. A missing upload or a file without the PDF header returns HTTP 400.

### `POST /api/render`

Multipart form data with `template` (the PDF) and `data` (a JSON object encoded as a string).

```bash
curl -X POST http://localhost:3001/api/render \
  -F "template=@Visa Application Form.pdf" \
  -F 'data={"surname":"Bouanane","first_name":"Ali","date_of_birth":"01/01/2000"}' \
  -o filled.pdf
```

Success returns `application/pdf` with `Content-Disposition: attachment; filename="filled_visa.pdf"`. A missing PDF, a non-PDF file, invalid JSON, a non-object JSON value or a PDF that cannot be parsed returns HTTP 400.

### Field matching

Keys in `data` are matched against form fields in this order:

1. Exact field name
2. Case-insensitive field name
3. Partial match in either direction
4. Alias table in `FIELD_MAPPINGS` in `src/pdf.service.ts`

The alias table covers names such as `first_name`, `last_name` / `surname`, `date_of_birth`, `passport_number`, `nationality`, `sex`, `place_of_birth`, `address`, `city`, `country`, `phone`, `email` and `occupation`.

Text fields receive `String(value)`. Checkboxes are checked for `true` or the string `"true"` and unchecked otherwise. Other field types, such as radio groups or dropdowns, are skipped. Unmatched keys and skipped fields are recorded internally and do not fail the request. The whole form is flattened before saving, so the output is no longer editable.

## Limits

- Uploads are held in memory and limited to 10 MB (`FileInterceptor` with Multer memory storage in `src/app.module.ts`).
- The API has no authentication, rate limiting or request logging. CORS is enabled for all origins in `src/main.ts`. Do not expose it publicly as-is.
- Uploaded PDFs and form values are not stored on disk by this code.
- The response filename is always `filled_visa.pdf`.

## Run locally

Requires Node.js 18 or newer.

```bash
cd server-nest
npm install
npm run start:dev
```

Other scripts:

```bash
npm run build
npm run start:prod
npm test
```

## Tests

`npm test` runs Jest with two suites:

- `src/pdf.service.spec.ts` builds a small PDF form in memory and tests field listing, non-PDF input and filling with aliases plus form flattening.
- `test/pdf.e2e-spec.ts` sends multipart requests to the Nest application and checks the 400 responses and the rendered PDF.

The GitHub Actions workflow in `.github/workflows/ci.yml` runs `npm ci`, `npm test` and `npm run build`.

## Project layout

```text
server-nest/
  src/main.ts             Bootstrap, PORT and CORS
  src/app.module.ts       Multer memory storage and 10 MB limit
  src/pdf.controller.ts   /api/fields and /api/render endpoints, upload and JSON validation
  src/pdf.service.ts      Field listing, alias matching, filling and flattening
  test/pdf.e2e-spec.ts    HTTP-level tests
Visa Application Form.pdf Sample blank form
```

## Notes

- The sample form is blank.
- An earlier Vite/React scaffold under `frontend/` contained only config files and no UI, so it was removed.

## License

MIT. See `LICENSE`.

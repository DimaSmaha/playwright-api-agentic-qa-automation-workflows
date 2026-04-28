import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

export function validateSchema(schema: object, data: unknown): void {
  const validate = ajv.compile(schema);
  if (!validate(data)) {
    throw new Error(
      `Schema validation failed:\n${ajv.errorsText(validate.errors, { separator: '\n' })}`
    );
  }
}

import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

const MESSAGES: Record<string, string> = {
  isEmail: 'Debe ser un correo válido.',
  isString: 'Debe ser un texto.',
  isNotEmpty: 'Es obligatorio.',
  isDefined: 'Es obligatorio.',
  isBoolean: 'Debe ser verdadero o falso.',
  isIn: 'Tiene un valor no permitido.',
  isEnum: 'Tiene un valor no permitido.',
  equals: 'Debe aceptarse para continuar.',
  matches: 'Tiene un formato no válido.',
  minLength: 'Es demasiado corto.',
  maxLength: 'Es demasiado largo.',
  isInt: 'Debe ser un número entero.',
  min: 'Es menor que el mínimo permitido.',
  max: 'Es mayor que el máximo permitido.',
  isUuid: 'Debe ser un UUID válido.',
  whitelistValidation: 'No es un campo permitido.',
};

const PRIORITY = ['isNotEmpty', 'isDefined', 'isString', 'isBoolean', 'isEnum', 'isIn', 'isInt', 'isEmail', 'equals', 'matches', 'minLength', 'maxLength', 'min', 'max'];

function flatten(errors: ValidationError[], prefix = ''): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const error of errors) {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    if (error.constraints) {
      const key = PRIORITY.find((name) => name in error.constraints!) ?? Object.keys(error.constraints)[0];
      fields[path] = [MESSAGES[key] ?? 'Valor no válido.'];
    }
    if (error.children?.length) Object.assign(fields, flatten(error.children, path));
  }
  return fields;
}

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException({ details: { fields: flatten(errors) } }),
  });
}

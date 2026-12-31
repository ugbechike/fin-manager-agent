import { applyDecorators, BadRequestException, Injectable, PipeTransform, UseInterceptors, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { ApiBody, ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod/v3';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { map } from 'rxjs';
function jsonSchema(schema: z.ZodTypeAny) {
  const convert = zodToJsonSchema as unknown as (input: z.ZodTypeAny, options: object) => object;
  return convert(schema, {target: 'openApi3', $refStrategy: 'none'});
}
@Injectable()
export class Validate implements PipeTransform {
  constructor(private schema: z.ZodTypeAny) {}
  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) throw new BadRequestException('Invalid request. Check required fields, dates and amounts.');
    return result.data;
  }
}
class ValidateResponse implements NestInterceptor {
  constructor(private schema: z.ZodTypeAny) {}
  intercept(_context: ExecutionContext, next: CallHandler) { return next.handle().pipe(map(value => this.schema.parse(value))); }
}
export function Contract(response: z.ZodTypeAny, request?: z.ZodTypeAny) {
  return applyDecorators(ApiOkResponse({schema: jsonSchema(response)}),
    ...(request ? [ApiBody({schema: jsonSchema(request)})] : []), UseInterceptors(new ValidateResponse(response)));
}

import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
@Catch()
export class SafeErrors implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const message = exception instanceof HttpException && status < 500 ? exception.message : 'Unable to complete the request. Try again or check server configuration.';
    host.switchToHttp().getResponse().status(status).json({statusCode: status, message});
  }
}

import { Controller, Get } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

// Process liveness only. Migrations verify database availability before deployment.
// Never load financial records or expose configuration through this public route.
@ApiExcludeController()
@Controller('health')
export class HealthController {
  @Get()
  check() { return {status: 'ok'}; }
}

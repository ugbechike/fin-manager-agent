import { Inject, Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod/v3';
import * as C from '@fin/api-contracts';
import { AuthGuard } from '../security/auth';
import { Contract, Validate } from '../shared/contract';
import { PlansService } from './plans.service';
@ApiTags('planning')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class PlansController {
  constructor(@Inject(PlansService) private readonly service: PlansService) {}
  @Post('plans') @ApiOperation({operationId:'proposePlan'}) @Contract(C.Plan,C.ProposalInput)
  propose(@Body(new Validate(C.ProposalInput)) input: z.infer<typeof C.ProposalInput>) { return this.service.propose(input); }
  @Post('plans/:id/approval') @ApiOperation({operationId:'approvePlan'}) @Contract(C.Plan,C.ApprovalInput)
  approve(@Param('id',new Validate(C.Id)) id: string, @Body(new Validate(C.ApprovalInput)) _input: z.infer<typeof C.ApprovalInput>) { return this.service.approve(id); }
  @Post('manager') @ApiOperation({operationId:'askManager'}) @Contract(C.Conversation,C.ConversationInput)
  manager(@Body(new Validate(C.ConversationInput)) input: z.infer<typeof C.ConversationInput>) { return this.service.converse(input); }
}

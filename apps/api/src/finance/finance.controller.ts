import { Inject, Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { z } from 'zod/v3';
import * as C from '@fin/api-contracts';
import { AuthGuard } from '../security/auth';
import { Contract, Validate } from '../shared/contract';
import { FinanceService } from './finance.service';
@ApiTags('finance')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class FinanceController {
  constructor(@Inject(FinanceService) private readonly service: FinanceService) {}
  @Get('overview') @ApiOperation({operationId:'getOverview'}) @Contract(C.Overview)
  overview() { return this.service.overview(); }
  @Get('dashboard') @ApiOperation({operationId:'getDashboard'}) @Contract(C.Dashboard)
  dashboard() { return this.service.dashboard(); }
  @Get('transactions') @ApiOperation({operationId:'getTransactions'}) @Contract(C.TransactionPage)
  @ApiQuery({name:'offset',required:false,type:Number}) @ApiQuery({name:'limit',required:false,type:Number})
  transactions(@Query('offset',new Validate(z.coerce.number().int().min(0).default(0))) offset: number,
    @Query('limit',new Validate(z.coerce.number().int().min(1).max(100).default(50))) limit: number) {
    return this.service.transactions(offset,limit);
  }
  @Post('accounts') @ApiOperation({operationId:'createAccount'}) @Contract(C.Account,C.AccountInput)
  account(@Body(new Validate(C.AccountInput)) input: z.infer<typeof C.AccountInput>) { return this.service.accounts(input); }
  @Put('accounts/:id') @ApiOperation({operationId:'updateAccount'}) @Contract(C.Account,C.AccountInput)
  updateAccount(@Param('id',new Validate(C.Id)) id: string, @Body(new Validate(C.AccountInput)) input: z.infer<typeof C.AccountInput>) { return this.service.accounts(input,id); }
  @Get('goals/assessments') @ApiOperation({operationId:'getGoalAssessments'}) @Contract(C.GoalAssessments)
  goalAssessments() { return this.service.goalAssessments(); }
  @Post('goals') @ApiOperation({operationId:'createGoal'}) @Contract(C.Goal,C.GoalInput)
  goal(@Body(new Validate(C.GoalInput)) input: z.infer<typeof C.GoalInput>) { return this.service.goal(input); }
  @Put('goals/:id') @ApiOperation({operationId:'updateGoal'}) @Contract(C.Goal,C.GoalInput)
  updateGoal(@Param('id',new Validate(C.Id)) id: string, @Body(new Validate(C.GoalInput)) input: z.infer<typeof C.GoalInput>) { return this.service.goal(input,id); }
  @Put('income') @ApiOperation({operationId:'setIncome'}) @Contract(C.IncomeInput,C.IncomeInput)
  income(@Body(new Validate(C.IncomeInput)) input: z.infer<typeof C.IncomeInput>) { return this.service.income(input); }
  @Post('obligations') @ApiOperation({operationId:'createObligation'}) @Contract(C.Obligation,C.ObligationInput)
  obligation(@Body(new Validate(C.ObligationInput)) input: z.infer<typeof C.ObligationInput>) { return this.service.obligation(input); }
  @Put('obligations/:id') @ApiOperation({operationId:'updateObligation'}) @Contract(C.Obligation,C.ObligationInput)
  updateObligation(@Param('id',new Validate(C.Id)) id: string, @Body(new Validate(C.ObligationInput)) input: z.infer<typeof C.ObligationInput>) { return this.service.obligation(input,id); }
  @Post('imports/verified') @ApiOperation({operationId:'saveVerifiedDocument'}) @Contract(C.ImportResult,C.ReviewedDocument)
  verified(@Body(new Validate(C.ReviewedDocument)) input:C.Reviewed){return this.service.verified(input);}
  @Post('imports') @ApiOperation({operationId:'importTransactions'}) @Contract(C.ImportResult,C.ImportInput)
  import(@Body(new Validate(C.ImportInput)) input: z.infer<typeof C.ImportInput>) { return this.service.import(input); }
  @Post('transactions') @ApiOperation({operationId:'logTransaction'}) @Contract(C.ImportResult,C.TransactionInput)
  manual(@Body(new Validate(C.TransactionInput)) input: z.infer<typeof C.TransactionInput>) { return this.service.manual(input); }
  @Post('baseline') @ApiOperation({operationId:'verifyBaseline'}) @Contract(C.Baseline,C.BaselineInput)
  baseline(@Body(new Validate(C.BaselineInput)) input: z.infer<typeof C.BaselineInput>) { return this.service.baseline(input); }
  @Post('facts') @ApiOperation({operationId:'confirmFact'}) @Contract(C.Fact,C.FactInput)
  fact(@Body(new Validate(C.FactInput)) input: z.infer<typeof C.FactInput>) { return this.service.fact(input); }
  @Get('progress') @ApiOperation({operationId:'getProgress'}) @Contract(C.Progress)
  progress() { return this.service.progress(); }
  @Get('conversations') @ApiOperation({operationId:'getConversations'}) @Contract(z.array(C.Conversation))
  conversations() { return this.service.conversations(); }
  @Delete('data') @ApiOperation({operationId:'deleteData'}) @Contract(C.Success,C.DeleteInput)
  deleteAll(@Body(new Validate(C.DeleteInput)) _input: z.infer<typeof C.DeleteInput>) { return this.service.deleteAll(); }
}

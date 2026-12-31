import OpenAI from 'openai';
async function main() {
  if (!process.env.OPENAI_API_KEY) throw new Error('Configure OPENAI_API_KEY');
  const model = process.env.OPENAI_MODEL ?? 'gpt-6.2-sol';
  const client = new OpenAI({apiKey:process.env.OPENAI_API_KEY,maxRetries:0,timeout:15000});
  await client.models.retrieve(model);
  process.stdout.write(`Configured model is available: ${model}\n`);
}
main().catch(()=>{process.stderr.write('Configured model could not be verified. Check API credentials and model access. No model was substituted.\n');process.exitCode=1;});

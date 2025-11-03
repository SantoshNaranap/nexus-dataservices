import Anthropic from '@anthropic-ai/sdk';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';

const envConfig = dotenv.parse(readFileSync('.env'));

const anthropic = new Anthropic({
  apiKey: envConfig.ANTHROPIC_API_KEY,
});

const models = [
  'claude-3-5-sonnet-20241022',
  'claude-3-5-sonnet-20240620',
  'claude-3-opus-20240229',
  'claude-3-sonnet-20240229',
  'claude-3-haiku-20240307',
];

console.log('Testing models with your API key...\n');

for (const model of models) {
  try {
    console.log(`Testing: ${model}`);
    const response = await anthropic.messages.create({
      model: model,
      max_tokens: 10,
      messages: [{ role: 'user', content: 'Hi' }],
    });
    console.log(`✅ ${model} - WORKS!\n`);
    break; // Stop at first working model
  } catch (error) {
    console.log(`❌ ${model} - Error: ${error.message}\n`);
  }
}

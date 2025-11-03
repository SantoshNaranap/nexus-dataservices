import Anthropic from '@anthropic-ai/sdk';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';

const envConfig = dotenv.parse(readFileSync('.env'));

const anthropic = new Anthropic({
  apiKey: envConfig.ANTHROPIC_API_KEY,
});

console.log('Testing Claude 3 Haiku (fastest model)...\n');

try {
  const response = await anthropic.messages.create({
    model: 'claude-3-haiku-20240307',
    max_tokens: 10,
    messages: [{ role: 'user', content: 'Hi' }],
  });
  console.log('✅ Claude 3 Haiku works! This is much faster than Opus.\n');
} catch (error) {
  console.log('❌ Haiku not available:', error.message);
  console.log('\nTrying Sonnet (medium speed)...');
  try {
    const response = await anthropic.messages.create({
      model: 'claude-3-sonnet-20240229',
      max_tokens: 10,
      messages: [{ role: 'user', content: 'Hi' }],
    });
    console.log('✅ Claude 3 Sonnet works! Faster than Opus but slower than Haiku.\n');
  } catch (error2) {
    console.log('❌ Sonnet not available:', error2.message);
  }
}

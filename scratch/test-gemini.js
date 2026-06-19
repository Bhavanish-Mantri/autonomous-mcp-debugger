import { OpenAI } from 'openai';
import dotenv from 'dotenv';
dotenv.config();

async function testLite() {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = 'https://generativelanguage.googleapis.com/v1beta/openai/';

  console.log('Testing gemini-2.5-flash-lite...');
  try {
    const openai = new OpenAI({
      apiKey: apiKey,
      baseURL: baseURL
    });

    const completion = await openai.chat.completions.create({
      model: 'gemini-2.5-flash-lite',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    console.log('Success! Response:', completion.choices[0].message.content);
  } catch (err) {
    console.error('Failed:', err.status, err.message);
  }
}

testLite();

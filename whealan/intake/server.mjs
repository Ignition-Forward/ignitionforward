import { createUruGemContext } from '@uru-intelligence/app';
import { receive } from './receive.mjs';

export async function fetch(request, env) {
  return receive(request, () => createUruGemContext(env));
}

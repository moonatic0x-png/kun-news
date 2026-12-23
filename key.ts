/** The key that joins a live story to its article: node --experimental-strip-types key.ts <the article's url> */
import { keyOf } from './schema.ts';
console.log(keyOf({ url: process.argv[2] ?? '' }));

// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

const noFirebase = process.argv.includes('--nofirebase');
if (noFirebase) {
  console.log('Running in NO-FIREBASE mode');
}

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: vercel(),

  vite: {
    define: {
      'import.meta.env.PUBLIC_NO_FIREBASE': JSON.stringify(noFirebase ? 'true' : 'false')
    }
  }
});

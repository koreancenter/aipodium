import assert from 'node:assert/strict';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { validateOllamaEndpoint } from '../ollamaEndpoint';

test('Ollama endpoint validation restricts protocols and hosts', () => {
  const original = process.env.ALLOWED_OLLAMA_HOSTS;
  process.env.ALLOWED_OLLAMA_HOSTS = ' Ollama.Internal, 192.168.1.10, 169.254.169.254, [fe80::1] ';
  try {
    for (const endpoint of [
      'http://localhost:11434',
      'http://127.0.0.1:11434',
      'http://[::1]:11434',
      'https://ollama.internal:11434',
      'http://192.168.1.10:11434'
    ]) {
      assert.ok(validateOllamaEndpoint(endpoint) instanceof URL);
    }
    for (const endpoint of [
      'http://169.254.169.254',
      'http://[fe80::1]',
      'http://[::ffff:169.254.169.254]',
      'http://192.168.1.11',
      'http://localhost.evil.example',
      'http://localhost@evil.example',
      'file:///etc/passwd',
      'not a URL'
    ]) {
      assert.throws(() => validateOllamaEndpoint(endpoint));
    }
  } finally {
    if (original === undefined) delete process.env.ALLOWED_OLLAMA_HOSTS;
    else process.env.ALLOWED_OLLAMA_HOSTS = original;
  }
});

describe('Ollama proxy and API rate limiting', () => {
  let upstream: Server;
  let server: ChildProcessWithoutNullStreams;
  let baseUrl: string;
  let upstreamUrl: string;
  let redirectedRequests = 0;

  before(async () => {
    upstream = createServer((req, res) => {
      if (req.url === '/redirect/api/tags' || req.url === '/redirect/api/generate') {
        res.writeHead(302, { Location: `${upstreamUrl}/redirected` }).end();
      } else if (req.url === '/redirected') {
        redirectedRequests++;
        res.writeHead(200).end();
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ path: req.url, method: req.method }));
      }
    });
    upstream.listen(0, '127.0.0.1');
    await once(upstream, 'listening');
    const address = upstream.address();
    assert.ok(address && typeof address !== 'string');
    upstreamUrl = `http://127.0.0.1:${address.port}`;

    server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: 'production', PORT: '0', ALLOWED_OLLAMA_HOSTS: '' },
      stdio: 'pipe'
    });
    const port = await new Promise<string>((resolve, reject) => {
      let output = '';
      const timeout = setTimeout(() => reject(new Error('Server did not start')), 15000);
      server.stdout.on('data', (chunk: Buffer) => {
        output += chunk.toString();
        const match = output.match(/Server running on http:\/\/localhost:(\d+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      server.once('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      server.once('exit', (code) => {
        clearTimeout(timeout);
        reject(new Error(`Server exited before starting: ${code}`));
      });
    });
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server && server.exitCode === null) {
      const exited = once(server, 'exit');
      server.kill('SIGTERM');
      await exited;
    }
    if (upstream?.listening) {
      await new Promise<void>((resolve, reject) => upstream.close((err) => err ? reject(err) : resolve()));
    }
  });

  test('both routes reject unsafe endpoints and forward local Ollama requests', async () => {
    for (const endpoint of ['http://169.254.169.254', 'file:///etc/passwd', 'http://192.168.1.1']) {
      const tags = await fetch(`${baseUrl}/api/tags?endpoint=${encodeURIComponent(endpoint)}`);
      const generate = await fetch(`${baseUrl}/api/ollama/proxy-generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint })
      });
      assert.equal(tags.status, 403);
      assert.equal(generate.status, 403);
    }
    const tags = await fetch(`${baseUrl}/api/tags?endpoint=${encodeURIComponent(upstreamUrl)}`);
    assert.deepEqual(await tags.json(), { path: '/api/tags', method: 'GET' });
    const generate = await fetch(`${baseUrl}/api/ollama/proxy-generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: upstreamUrl })
    });
    assert.deepEqual(await generate.json(), { path: '/api/generate', method: 'POST' });
  });

  test('neither proxy follows redirects', async () => {
    const endpoint = `${upstreamUrl}/redirect`;
    const tags = await fetch(`${baseUrl}/api/tags?endpoint=${encodeURIComponent(endpoint)}`, { redirect: 'manual' });
    const generate = await fetch(`${baseUrl}/api/ollama/proxy-generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
      redirect: 'manual'
    });
    assert.equal(tags.status, 302);
    assert.equal(generate.status, 302);
    assert.equal(redirectedRequests, 0);
  });

  test('all three routes share a rate limit and ignore spoofed leftmost forwarded IPs', async () => {
    const routes = [
      { path: '/api/models', method: 'POST', body: '{}' },
      { path: '/api/ollama/proxy-generate', method: 'POST', body: '{"endpoint":"file:///etc/passwd"}' },
      { path: '/api/tags?endpoint=file%3A%2F%2F%2Fetc%2Fpasswd', method: 'GET' }
    ];
    for (let i = 0; i < 63; i++) {
      const route = routes[i % routes.length];
      const response = await fetch(`${baseUrl}${route.path}`, {
        method: route.method,
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': `198.51.100.${i + 1}, 203.0.113.1`
        },
        body: route.body
      });
      assert.equal(response.status, i >= 60 ? 429 : route.method === 'GET' || i % 3 === 1 ? 403 : 200);
    }
  });
});

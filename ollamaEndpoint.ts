import { BlockList, isIP } from 'node:net';

const linkLocalAddresses = new BlockList();
linkLocalAddresses.addSubnet('169.254.0.0', 16, 'ipv4');
linkLocalAddresses.addSubnet('fe80::', 10, 'ipv6');

export function validateOllamaEndpoint(rawEndpoint: string): URL {
  let endpoint: URL;
  try {
    endpoint = new URL(rawEndpoint.trim());
  } catch {
    throw new Error('Invalid Ollama endpoint');
  }

  const hostname = endpoint.hostname.toLowerCase();
  const ip = hostname.startsWith('[') ? hostname.slice(1, -1) : hostname;
  const ipVersion = isIP(ip);
  const allowedHosts = (process.env.ALLOWED_OLLAMA_HOSTS || '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

  if (
    !['http:', 'https:'].includes(endpoint.protocol) ||
    endpoint.username || endpoint.password ||
    (ipVersion !== 0 && linkLocalAddresses.check(ip, ipVersion === 4 ? 'ipv4' : 'ipv6')) ||
    !(['localhost', '127.0.0.1', '[::1]'].includes(hostname) || allowedHosts.includes(hostname))
  ) {
    throw new Error('Ollama endpoint is not allowed');
  }

  return endpoint;
}

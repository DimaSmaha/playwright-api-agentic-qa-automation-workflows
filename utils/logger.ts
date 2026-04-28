const RESET = '\x1b[0m';
const DIM = '\x1b[2m';
const BOLD = '\x1b[1m';
const CYAN = '\x1b[36m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED = '\x1b[31m';

const MAX_BODY_LENGTH = 500;

function truncate(text: string): string {
  return text.length > MAX_BODY_LENGTH ? `${text.slice(0, MAX_BODY_LENGTH)}…` : text;
}

function statusColor(status: number): string {
  if (status < 300) return GREEN;
  if (status < 500) return YELLOW;
  return RED;
}

export const logger = {
  request(method: string, url: string, data?: unknown): void {
    const bodyLine =
      data !== undefined ? `\n  ${DIM}body: ${truncate(JSON.stringify(data))}${RESET}` : '';
    console.log(`\n${CYAN}${BOLD}→ ${method} ${url}${RESET}${bodyLine}`);
  },

  response(method: string, url: string, status: number, elapsed: number, body?: string): void {
    const color = statusColor(status);
    const bodyLine = body ? `\n  ${DIM}body: ${truncate(body)}${RESET}` : '';
    console.log(
      `${color}${BOLD}← ${status}${RESET} ${DIM}${method} ${url} · ${elapsed}ms${RESET}${bodyLine}`
    );
  },
};

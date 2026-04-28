import { expect } from "@playwright/test";

export function assertResponseTime(elapsed: number, limitMs = 2000): void {
  expect
    .soft(
      elapsed,
      `Response took ${elapsed}ms — exceeded limit of ${limitMs}ms`,
    )
    .toBeLessThan(limitMs);
}

export function mountOrbit(
  host: HTMLElement,
  motion: boolean,
  onFailure: () => void,
): { setSpin(on: boolean): void; destroy(): void } | undefined;

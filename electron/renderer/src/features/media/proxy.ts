import type { ProxyOptions } from '../project/types';

export const describeProxyOptions = (options: ProxyOptions = {}): string =>
  `H.264 preview proxy at ${options.width ?? 1280}px wide${options.videoBitrate ? `, ${options.videoBitrate}` : ''}`;

export default {
  devIndicators: false,
  logging: { browserToTerminal: false },
  poweredByHeader: false,
  async redirects() {
    return [
      { source: '/config/global', destination: '/config', permanent: true },
      { source: '/config/:path+', destination: '/matches/:path+', permanent: true },
      ...[['tab', 'tampilan|reaction|data'], ['new', '1'], ['match', undefined]].map(([key, value]) => ({
        source: '/config', has: [{ type: 'query', key, value }], destination: '/matches', permanent: false,
      })),
    ];
  },
  // Covers responses that carry no HTML metadata too: JSON for vMix, artwork, robots.txt.
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }];
  },
};

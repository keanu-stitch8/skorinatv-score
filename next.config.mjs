export default {
  devIndicators: false,
  logging: { browserToTerminal: false },
  poweredByHeader: false,
  // Covers responses that carry no HTML metadata too: JSON for vMix, artwork, robots.txt.
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }];
  },
};

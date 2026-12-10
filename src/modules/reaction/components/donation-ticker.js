'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatDonation } from '../lib/donations';
import { donations as layout, fonts } from '../lib/reaction-layout';

const scroll = '@keyframes reaction-donations-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}';

function DonationTrack({ entries }) {
  const sequence = useRef(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = sequence.current;
    // Measure in canvas pixels, including the trailing gap between sequences.
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width + layout.gap));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const repeats = width ? Math.ceil(layout.width / width) : 1;
  const duration = width * repeats / layout.speed;
  const items = entries.map((entry, index) => (
    <Fragment key={index}>
      <span>{entry}</span>
      <span aria-hidden="true">•</span>
    </Fragment>
  ));

  return (
    <div
      className="absolute flex items-center overflow-hidden whitespace-pre leading-none text-white"
      style={{
        left: layout.x,
        top: layout.y,
        width: layout.width,
        height: layout.height,
        fontFamily: fonts[layout.font],
        fontWeight: layout.weight,
        fontSize: layout.size,
        letterSpacing: layout.faux,
        WebkitTextStroke: `${layout.faux}px white`,
      }}
    >
      <style>{scroll}</style>
      <div className="flex w-max shrink-0" style={{ animation: duration ? `reaction-donations-scroll ${duration}s linear infinite` : undefined }}>
        {[0, 1].map((copy) => (
          <div className="flex shrink-0" key={copy} aria-hidden={copy === 1 || undefined}>
            {Array.from({ length: repeats }, (_, i) => (
              <div
                className="flex shrink-0"
                key={i}
                ref={copy === 0 && i === 0 ? sequence : undefined}
                style={{ gap: layout.gap, paddingRight: layout.gap }}
                aria-hidden={i > 0 || undefined}
              >
                {items}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** @param {{initial: import('../lib/donations.js').DonationFeed}} props */
export default function DonationTicker({ initial }) {
  const [feed, setFeed] = useState(initial);

  useEffect(() => {
    const controller = new AbortController();
    let polling = false;
    const interval = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const response = await fetch('/api/reaction/donations', { cache: 'no-store', signal: controller.signal });
        if (response.ok) {
          const info = await response.json();
          if (!controller.signal.aborted && Array.isArray(info?.donations) &&
              Array.isArray(info.texts) && typeof info.noAmount === 'boolean') {
            setFeed(info);
          }
        }
      } catch {
        // Keep the current ticker during a connection failure.
      } finally {
        polling = false;
      }
    }, 30_000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  const { donations, texts, noAmount } = feed;
  if (!donations.length && !texts.length) return null;
  const entries = [...donations.map((donation) => formatDonation(donation, { noAmount })), ...texts];
  return <DonationTrack key={JSON.stringify([donations, texts, noAmount])} entries={entries} />;
}

import { useEffect, useState } from 'react';

/**
 * Handpose hook using a provided <video> element.
 * Returns simple hand state: haveHand, pinch, open, indexTip (normalized 0..1), angleRad.
 */
export function useHandpose(videoRef) {
  const [hand, setHand] = useState({
    haveHand: false,
    pinch: false,
    open: false,
    indexTip: null,
    angleRad: 0,
  });

  useEffect(() => {
    let stream = null;
    let model = null;
    let mounted = true;

    (async () => {
      try {
        // Use the <video> from your component (pass via ref)
        const video = videoRef.current || document.createElement('video');
        video.setAttribute('playsinline', '');
        video.muted = true;
        video.autoplay = true;
        video.width = 640;
        video.height = 480;

        // Start camera
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 640, height: 480 },
          audio: false,
        });
        video.srcObject = stream;
        await new Promise((res) => (video.onloadedmetadata = res));
        await video.play().catch((err) =>
          console.error('video.play() failed:', err)
        );

        // Load ml5 handpose (from global via CDN)
        model = window.ml5.handpose(video, () => {
          console.log('handpose ready');
        });

        // Optional: quick debounce for pinch jitter
        const pinchBuf = [];
        const bufLen = 5;
        const majority = (arr) => arr.filter(Boolean).length >= 3;

        model.on('predict', (results) => {
          // console.log('results', results); // uncomment to inspect
          if (!mounted) return;

          if (!results || !results.length) {
            setHand((h) => ({
              ...h,
              haveHand: false,
              pinch: false,
              open: false,
              indexTip: null,
            }));
            return;
          }

          // Normalize landmarks to 0..1
          const lm = results[0].landmarks.map(([x, y, z]) => ({
            x: x / video.width,
            y: y / video.height,
            z,
          }));

          const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

          const pinchNow = dist(lm[4], lm[8]) < 0.05; // thumb tip ↔ index tip
          pinchBuf.push(pinchNow);
          if (pinchBuf.length > bufLen) pinchBuf.shift();
          const pinch = majority(pinchBuf);

          const open = dist(lm[0], lm[12]) > 0.22; // wrist ↔ middle tip
          const angleRad = Math.atan2(lm[5].y - lm[0].y, lm[5].x - lm[0].x);

          setHand({
            haveHand: true,
            pinch,
            open,
            indexTip: { x: lm[8].x, y: lm[8].y },
            angleRad,
          });
        });
      } catch (e) {
        console.error('useHandpose error:', e);
      }
    })();

    return () => {
      mounted = false;
      if (stream) stream.getTracks().forEach((t) => t.stop());
      // ml5 model has no explicit dispose; GC will clean it up when video stops
    };
  }, [videoRef]);

  return hand;
}
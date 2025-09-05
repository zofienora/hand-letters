import { useEffect, useState } from 'react';

export function useHandpose() {
  const [hand, setHand] = useState({
    haveHand: false,
    pinch: false,
    open: false,
    indexTip: null,
    angleRad: 0,
  });

  useEffect(() => {
    let model;
    let video;
    let stream;
    let mounted = true;

    (async () => {
      video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.width = 640; video.height = 480;
      stream = await navigator.mediaDevices.getUserMedia({ video: true });
      video.srcObject = stream;
      await new Promise(res => (video.onloadedmetadata = res));
      video.play();

      // 👇 use global ml5
      model = window.ml5.handpose(video, () => {
        console.log('handpose ready');
      });

      model.on('predict', results => {
        if (!mounted) return;
        if (!results.length) {
          setHand(h => ({ ...h, haveHand: false, pinch: false, open: false, indexTip: null }));
          return;
        }
        const lm = results[0].landmarks.map(([x,y,z]) => ({
          x: x / video.width, y: y / video.height, z
        }));
        const d = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
        const pinch = d(lm[4], lm[8]) < 0.05;
        const open = d(lm[0], lm[12]) > 0.22;
        const angleRad = Math.atan2(lm[5].y - lm[0].y, lm[5].x - lm[0].x);

        setHand({
          haveHand: true,
          pinch,
          open,
          indexTip: { x: lm[8].x, y: lm[8].y },
          angleRad,
        });
      });
    })();

    return () => {
      mounted = false;
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []);

  return hand;
}
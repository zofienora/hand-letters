import { useEffect, useRef } from 'react';
import p5 from 'p5';
import { useHandpose } from './hooks/useHandpose';

/**
 * Camera feed is drawn onto the p5 canvas (mirrored),
 * then letters are rendered on top. Pinch to grab and drag a letter.
 */
export default function TypoSketch() {
  const containerRef = useRef(null);
  const videoRef = useRef(null); // hidden/offscreen video source
  const hand = useHandpose(videoRef);

  const lettersRef = useRef([]);
  const wordRef = useRef('ELEGANCE');
  const fontSizeRef = useRef(96);

  // Layout helper: center the word as separate letter objects
  function layoutWord(p, word = 'ELEGANCE', size = 96) {
    const gap = size * 0.2;
    const total = word.length * size + (word.length - 1) * gap;
    const startX = (p.width - total) / 2;
    const y = p.height / 2;

    return word.split('').map((ch, i) => ({
      id: `${i}-${ch}-${Math.random().toString(36).slice(2, 7)}`,
      char: ch,
      x: startX + i * (size + gap),
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      grabbed: false,
      size,
    }));
  }

  useEffect(() => {
    let inst;

    const sketch = (p) => {
      p.setup = () => {
        const cnv = p.createCanvas(p.windowWidth, p.windowHeight);
        cnv.parent(containerRef.current);
        p.pixelDensity(1);
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(fontSizeRef.current);
        p.noStroke();

        lettersRef.current = layoutWord(p, wordRef.current, fontSizeRef.current);
      };

      p.windowResized = () => {
        p.resizeCanvas(p.windowWidth, p.windowHeight);
        lettersRef.current = layoutWord(
          p,
          wordRef.current,
          fontSizeRef.current
        );
      };

      p.draw = () => {
        // 1) Always paint a background first
        p.background(15);

        // 2) Draw the camera frame onto the canvas (mirrored selfie view)
        const vid = videoRef.current;
        if (vid && vid.readyState >= 2 && !vid.paused) {
          p.push();
          p.translate(p.width, 0);
          p.scale(-1, 1);
          p.image(vid, 0, 0, p.width, p.height);
          p.pop();
        }

        // 3) Map hand → canvas coords (mirror X to match mirrored video)
        let finger = null;
        if (hand.haveHand && hand.indexTip) {
          const rawX = hand.indexTip.x * p.width;
          const y = hand.indexTip.y * p.height;
          const x = p.width - rawX; // mirror X
          finger = { x, y };
        }

        // 4) Pinch-to-grab logic
        const letters = lettersRef.current;
        const grabRadius = 36;

        if (finger) {
          if (hand.pinch) {
            // Keep the same letter while pinched
            let target = letters.find((l) => l.grabbed);
            if (!target) {
              // Otherwise select nearest within radius
              let best = null,
                bestD = Infinity;
              for (const l of letters) {
                const d = p.dist(l.x, l.y, finger.x, finger.y);
                if (d < bestD) {
                  best = l;
                  bestD = d;
                }
              }
              if (best && bestD < grabRadius) best.grabbed = true;
            }
          } else {
            // release when pinch ends
            letters.forEach((l) => (l.grabbed = false));
          }
        } else {
          // no finger → release
          letters.forEach((l) => (l.grabbed = false));
        }

        // 5) Update physics & draw letters on top of video
        for (const l of letters) {
          if (l.grabbed && finger) {
            // smooth follow with basic springy motion
            l.vx = (finger.x - l.x) * 0.35;
            l.vy = (finger.y - l.y) * 0.35;
            l.x += l.vx;
            l.y += l.vy;
            l.angle = hand.angleRad || 0;
          } else {
            // inertia + damping
            l.x += l.vx;
            l.y += l.vy;
            l.vx *= 0.9;
            l.vy *= 0.9;
          }

          // subtle outline for visibility on bright frames
          p.push();
          p.translate(l.x, l.y);
          p.rotate(l.angle);
          p.fill(0, 190);
          p.text(l.char, 1.5, 1.5);
          p.fill(255);
          p.text(l.char, 0, 0);
          p.pop();
        }

        // 6) Optional fingertip cursor
        if (finger) {
          p.noStroke();
          p.fill(167, 139, 250, 180);
          p.circle(finger.x, finger.y, 14);
        }

        // 7) Tiny debug text
        p.fill(255);
        p.textSize(14);
        p.textAlign(p.LEFT, p.TOP);
        const vidReady = !!vid && vid.readyState >= 2 && !vid.paused;
        p.text(
          `video ready: ${vidReady}
w: ${vid?.videoWidth || 0} h: ${vid?.videoHeight || 0}
hand: ${hand.haveHand ? 'yes' : 'no'} pinch: ${hand.pinch ? 'yes' : 'no'}`,
          10,
          10
        );
      };
    };

    inst = new p5(sketch);
    return () => inst?.remove();
  }, [hand]);

  return (
    <>
      {/* Offscreen video used as a texture source. 
          Don't use display:none; some browsers won't let p5 read frames. */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ position: 'fixed', left: '-9999px', top: '-9999px' }}
      />
      {/* Canvas container */}
      <div ref={containerRef} style={{ width: '100%', height: '100vh' }} />
    </>
  );
}
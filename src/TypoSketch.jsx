import { useEffect, useRef } from 'react';
import p5 from 'p5';
import { useHandpose } from './hooks/useHandpose';

export default function TypoSketch() {
  const containerRef = useRef(null);
  const videoRef = useRef(null);         // hidden source for both ml5 + p5
  const hand = useHandpose(videoRef);

  const lettersRef = useRef([]);
  const wordRef = useRef('ELEGANCE');

  function layoutWord(p, word = 'ELEGANCE', size = 96) {
    const gap = size * 0.2;
    const total = word.length * size + (word.length - 1) * gap;
    const startX = (p.width - total) / 2;
    const y = p.height / 2;
    return word.split('').map((ch, i) => ({
      id: `${i}-${ch}`,
      char: ch,
      x: startX + i * (size + gap),
      y,
      vx: 0, vy: 0,
      angle: 0,
      grabbed: false,
      size,
    }));
  }

  useEffect(() => {
    const sketch = (p) => {
      p.setup = () => {
        const cnv = p.createCanvas(p.windowWidth, p.windowHeight);
        cnv.parent(containerRef.current);
        p.pixelDensity(1);
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(96);
        p.noStroke();
        lettersRef.current = layoutWord(p, wordRef.current, 96);
      };

      p.windowResized = () => {
        p.resizeCanvas(p.windowWidth, p.windowHeight);
        // re-layout on resize to keep centered
        lettersRef.current = layoutWord(p, wordRef.current, 96);
      };

      p.draw = () => {
        // 1) draw the camera frame onto the canvas (mirrored like a selfie)
        p.push();
        p.translate(p.width, 0);
        p.scale(-1, 1);
        if (videoRef.current && videoRef.current.readyState >= 2) {
          p.image(videoRef.current, 0, 0, p.width, p.height);
        } else {
          p.background(15); // fallback before camera ready
        }
        p.pop();

        // 2) map hand → canvas coords (mirror X to match the mirrored video)
        let finger = null;
        if (hand.haveHand && hand.indexTip) {
          const rawX = hand.indexTip.x * p.width;
          const y = hand.indexTip.y * p.height;
          const x = p.width - rawX; // mirror to align with mirrored video
          finger = { x, y };
        }

        // 3) pinch-to-grab logic
        const letters = lettersRef.current;
        const grabRadius = 36;

        if (finger) {
          if (hand.pinch) {
            let target = letters.find(l => l.grabbed);
            if (!target) {
              let best = null, bestD = Infinity;
              for (const l of letters) {
                const d = p.dist(l.x, l.y, finger.x, finger.y);
                if (d < bestD) { best = l; bestD = d; }
              }
              if (best && bestD < grabRadius) best.grabbed = true;
            }
          } else {
            letters.forEach(l => (l.grabbed = false));
          }
        } else {
          letters.forEach(l => (l.grabbed = false));
        }

        // 4) update + draw letters on top of video
        for (const l of letters) {
          if (l.grabbed && finger) {
            l.vx = (finger.x - l.x) * 0.35;
            l.vy = (finger.y - l.y) * 0.35;
            l.x += l.vx; l.y += l.vy;
            l.angle = hand.angleRad || 0;
          } else {
            l.x += l.vx; l.y += l.vy;
            l.vx *= 0.9; l.vy *= 0.9;
          }

          p.push();
          p.translate(l.x, l.y);
          p.rotate(l.angle);
          // subtle outline for visibility on bright backgrounds
          p.fill(0, 180); p.text(l.char, 1.5, 1.5);
          p.fill(255);    p.text(l.char, 0, 0);
          p.pop();
        }

        // optional fingertip cursor
        if (finger) {
          p.noStroke();
          p.fill(167,139,250, 180);
          p.circle(finger.x, finger.y, 14);
        }
      };
    };

    const inst = new p5(sketch);
    return () => inst.remove();
  }, [hand]);

  // Hidden <video> used as a texture source for ml5 + p5.image()
  return (
    <>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
            position: 'fixed',
            right: 16,
            bottom: 16,
            width: 240,
            borderRadius: 12,
            border: '1px solid #1f2937',
            transform: 'scaleX(-1)', // mirror
            // IMPORTANT: do NOT use display:none while debugging
        }}
        />
      <div ref={containerRef} style={{ width: '100%', height: '100vh' }} />
    </>
  );
}
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';

// The lines are drawn once and never repainted. Their motion is a slow drift of
// the whole SVG (CSS transform, see .paths-drift in index.css), which the GPU
// moves without touching the main thread. The old per-path framer-motion loop
// (pathLength/pathOffset on 72 paths) repainted every frame and was measured
// to make scrolling stutter: 34 of 75 idle frames late at 4x CPU throttle.
export function FloatingPaths({ position }: { position: number }) {
  const paths = Array.from({ length: 36 }, (_, i) => ({
    id: i,
    d: `M-${380 - i * 5 * position} -${189 + i * 6}C-${380 - i * 5 * position} -${189 + i * 6} -${312 - i * 5 * position} ${216 - i * 6} ${152 - i * 5 * position} ${343 - i * 6}C${616 - i * 5 * position} ${470 - i * 6} ${684 - i * 5 * position} ${875 - i * 6} ${684 - i * 5 * position} ${875 - i * 6}`,
    color: `rgba(15,23,42,${0.1 + i * 0.03})`,
    width: 0.5 + i * 0.03,
  }));

  return (
    <div className="absolute inset-0 pointer-events-none">
      <svg
        className={`paths-drift ${position < 0 ? 'paths-drift-rev' : ''} w-full h-full text-slate-950 dark:text-white`}
        viewBox="0 0 696 316"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        {paths.map((path) => (
          <path
            key={path.id}
            d={path.d}
            stroke="currentColor"
            strokeWidth={path.width}
            strokeOpacity={0.1 + path.id * 0.03}
            opacity={0.45}
          />
        ))}
      </svg>
    </div>
  );
}

export function BackgroundPaths({
  title = 'Background Paths',
}: {
  title?: string;
}) {
  const words = title.split(' ');

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-white dark:bg-neutral-950">
      <div className="absolute inset-0">
        <FloatingPaths position={1} />
        <FloatingPaths position={-1} />
      </div>

      <div className="relative z-10 container mx-auto px-4 md:px-6 text-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 2 }}
          className="max-w-4xl mx-auto"
        >
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-bold mb-8 tracking-tighter">
            {words.map((word, wordIndex) => (
              <span key={wordIndex} className="inline-block mr-4 last:mr-0">
                {word.split('').map((letter, letterIndex) => (
                  <motion.span
                    key={letterIndex}
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{
                      delay: wordIndex * 0.1 + letterIndex * 0.03,
                      type: 'spring',
                      stiffness: 150,
                      damping: 25,
                    }}
                    className="inline-block text-transparent bg-clip-text bg-gradient-to-r from-neutral-900 to-neutral-700/80 dark:from-white dark:to-white/80"
                  >
                    {letter}
                  </motion.span>
                ))}
              </span>
            ))}
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.8 }}
          >
            <Button
              variant="ghost"
              className="rounded-full px-8 py-6 text-base font-semibold backdrop-blur-sm bg-white/10 hover:bg-white/20 dark:bg-white/5 dark:hover:bg-white/10 text-white border border-white/10 hover:border-white/20 transition-all duration-300"
            >
              <span className="opacity-90 group-hover:opacity-100 transition-opacity">
                Get Started
              </span>
              <span className="ml-3 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300">
                →
              </span>
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

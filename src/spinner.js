// Little pulsing-dot loader with a timer. Draws on stderr, only in a real terminal.
// Same-width star shapes: the star blooms from its center, so nothing slides sideways.
const DOTS = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'];
const SHADES = [30, 37, 73, 80, 87, 87, 80, 73, 37, 30]; // teal, dim -> bright

export async function busy(label, work) {
  if (!process.stderr.isTTY) return work();
  const start = Date.now();
  let i = 0;
  const draw = () => {
    const secs = Math.floor((Date.now() - start) / 1000);
    const d = DOTS[i % DOTS.length], c = SHADES[i % SHADES.length];
    process.stderr.write(`\r\x1b[38;5;${c}m${d}\x1b[0m \x1b[2m${label}… ${secs}s\x1b[0m `);
    i++;
  };
  process.stderr.write('\x1b[?25l'); // hide cursor
  const showCursor = () => process.stderr.write('\x1b[?25h');
  process.once('exit', showCursor);
  const onSigint = () => { process.stderr.write('\r\x1b[K'); showCursor(); process.exit(130); }; // Ctrl+C mid-spin
  process.once('SIGINT', onSigint);
  draw();
  const timer = setInterval(draw, 150);
  try {
    return await work();
  } finally {
    clearInterval(timer);
    process.off('exit', showCursor);
    process.off('SIGINT', onSigint);
    process.stderr.write('\r\x1b[K');
    showCursor();
  }
}

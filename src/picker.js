// Tiny arrow-key menu. No dependencies.
import readline from 'node:readline';

export function pick(title, options) {
  return new Promise((resolve) => {
    const out = process.stderr;
    let i = 0;
    const draw = (first) => {
      if (!first) out.write(`\x1b[${options.length + 1}A`);
      out.write(`\x1b[2K${title}  (↑/↓ move, enter select, q quit)\n`);
      options.forEach((o, n) => out.write(`\x1b[2K${n === i ? '\x1b[36m❯ ' + o + '\x1b[0m' : '  ' + o}\n`));
    };
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    draw(true);
    const done = (val) => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.off('keypress', onKey);
      resolve(val);
    };
    const onKey = (_s, k) => {
      if (!k) return;
      if (k.name === 'up') i = (i - 1 + options.length) % options.length;
      else if (k.name === 'down') i = (i + 1) % options.length;
      else if (k.name === 'return') return done(i);
      else if (k.name === 'q' || k.name === 'escape' || (k.ctrl && k.name === 'c')) return done(-1);
      draw(false);
    };
    process.stdin.on('keypress', onKey);
  });
}

// Tiny arrow-key menu. No dependencies.
import readline from 'node:readline';

export function pick(title, options) {
  return new Promise((resolve) => {
    const out = process.stderr;
    let i = 0;
    const draw = (first) => {
      // A line longer than the terminal wraps, so count real screen rows, not lines.
      const cols = out.columns || 80;
      const head = `${title}  (↑/↓ move, enter select, q quit)`;
      const rows = (t) => Math.max(1, Math.ceil(t.length / cols));
      const total = rows(head) + options.reduce((n, o) => n + rows('  ' + o), 0);
      if (!first) out.write(`\x1b[${total}A\x1b[J`);
      out.write(`${head}\n`);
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

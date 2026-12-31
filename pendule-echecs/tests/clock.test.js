const test = require('node:test');
const eq = require('node:assert').strictEqual;
const C = require('../clock.js');
const make = (mode, base = 60000, bonus = 3000) => {
  const s = C.create({ base: [base, base], bonus, mode });
  C.start(s, 0);
  return s;
};

test('Fischer : le bonus est ajouté après le coup', () => {
  const s = make('fischer');
  C.press(s, 0, 10000);
  eq(s.time[0], 53000); eq(s.turn, 1); eq(C.remaining(s, 1, 15000), 55000);
});
test('Délai : le temps ne descend qu’après le délai', () => {
  const s = make('delay');
  eq(C.remaining(s, 0, 2000), 60000); eq(C.delayLeft(s, 2000), 1000);
  C.press(s, 0, 5000);
  eq(s.time[0], 58000);
});
test('Bronstein : on ne récupère jamais plus que le temps utilisé', () => {
  const s = make('bronstein');
  C.press(s, 0, 2000); eq(s.time[0], 60000);
  C.press(s, 1, 12000); eq(s.time[1], 53000);
});
test('Le joueur qui n’a pas le trait ne peut pas appuyer', () => {
  const s = make('fischer');
  eq(C.press(s, 1, 1000), false); eq(s.turn, 0);
});
test('La pause fige le temps', () => {
  const s = make('fischer');
  C.pause(s, 4000); eq(C.remaining(s, 0, 99000), 56000);
  C.start(s, 100000); eq(C.remaining(s, 0, 101000), 55000);
});
test('Le drapeau tombe, même si l’appui arrive trop tard', () => {
  const s = make('fischer');
  eq(C.press(s, 0, 60001), false); eq(s.phase, 'over'); eq(C.remaining(s, 0, 70000), 0);
});
test('Annuler rend le trait et le temps', () => {
  const s = make('fischer');
  C.press(s, 0, 10000); C.undo(s);
  eq(s.turn, 0); eq(s.phase, 'paused'); eq(s.moves[0], 0); eq(C.remaining(s, 0, 50000), 50000);
});
test('La correction modifie le temps restant, avec un plancher', () => {
  const s = make('fischer');
  C.pause(s, 10000);
  C.adjust(s, 0, 60000, 0); eq(C.remaining(s, 0, 0), 110000);
  C.adjust(s, 0, -999000, 0); eq(C.remaining(s, 0, 0), 1000);
});
test('Affichage', () => {
  eq(C.format(300000), '5:00'); eq(C.format(299001), '5:00'); eq(C.format(5400000), '1:30:00');
  eq(C.format(20000), '0:20'); eq(C.format(19950), '0:20'); eq(C.format(19900), '19,9'); eq(C.format(0), '0,0');
});

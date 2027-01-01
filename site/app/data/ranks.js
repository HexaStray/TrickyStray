export const RANKS = [
  ['brilliant', 'Brilliant', 'A sacrifice that works.'],
  ['miracle', 'Miracle', 'The one move that saves or wins it.'],
  ['great', 'Great', 'Much better than anything else on the board.'],
  ['best', 'Best', 'The engine would play this too.'],
  ['book', 'Book', 'Known opening theory.'],
  ['excellent', 'Excellent', 'As good as best, near enough.'],
  ['good', 'Good', 'Keeps things under control.'],
  ['tricky', 'Tricky', 'Not quite best, but hard to answer.'],
  ['gambit', 'Gambit', 'Gives up a pawn for speed in the opening.'],
  ['forced', 'Forced', 'The only legal move.'],
  ['okay', 'Okay', 'Playable, a little slow.'],
  ['inaccuracy', 'Inaccuracy', 'A small slip.'],
  ['mistake', 'Mistake', 'Gives away a real chunk of your chances.'],
  ['miss', 'Miss', 'They slipped and you let them off.'],
  ['blunder', 'Blunder', 'Throws away the game or a piece.'],
  ['catastrophe', 'Catastrophe', 'Walks into mate, or loses a won game in one go.']
].map(([id, name, about]) => ({ id, name, about, art: `assets/moveRanks/${id}.svg` }));
export const RANK = Object.fromEntries(RANKS.map(r => [r.id, r]));
export const SLIPS = ['inaccuracy', 'mistake', 'miss', 'blunder', 'catastrophe'];

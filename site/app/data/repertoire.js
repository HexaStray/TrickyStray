// Ready-made lines for the trainer: [name, your colour, moves, the idea]
export const STARTERS = [
  ['Italian Game', 'w', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', 'Bishop aims at f7, pawns build slowly towards d4.'],
  ['Ruy Lopez', 'w', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', 'Pressure on the knight that guards e5.'],
  ['Scotch Game', 'w', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5', 'Open the middle before anyone is ready.'],
  ['London System', 'w', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3', 'The same solid set-up against almost anything.'],
  ["Queen's Gambit", 'w', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3', 'Offer a side pawn to pull theirs out of the middle.'],
  ["King's Gambit", 'w', 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6', 'A pawn for an open file and a lot of noise.'],
  ['Vienna Gambit', 'w', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Qf3', 'Like the King\'s Gambit, with a knight helping out.'],
  ['Alapin Sicilian', 'w', 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6', 'Skip the heavy Sicilian theory.'],
  ['Caro-Kann', 'b', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7', 'Solid pawns, and the bishop gets out before you close the door.'],
  ['French Defence', 'b', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7', 'Let them have space, then knock it down with c5.'],
  ['Sicilian Dragon', 'b', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O', 'The bishop on g7 breathes fire down the long diagonal.'],
  ['Two Knights', 'b', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6', 'Give a pawn back, take over the game.'],
  ['Scandinavian', 'b', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6', 'Easy to learn, hard to punish.'],
  ["King's Indian", 'b', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', 'Let White build a big centre, then attack it.'],
  ['Slav Defence', 'b', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5', 'Hold d5 without locking the bishop in.'],
  ['Dutch Defence', 'b', 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O', 'Grab the e4 square and aim at the king.']
].map(([name, side, sans, idea]) => ({ name, side, sans: sans.split(' '), idea }));

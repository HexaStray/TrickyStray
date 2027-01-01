// Step kinds:
//   collect: move one piece around to pick up every fish
//   show:    just a position and some words
//   move:    find one of the `ok` moves; `then` is said afterwards, `reply` is played back
//   theme:   a few easy puzzles with that motif
// Run tools/check-lessons.mjs after editing. It asks Stockfish whether the answers are right.
const collect = (piece, from, fish, say) => ({ kind: 'collect', piece, from, fish: fish.split(' '), say });
const show = (fen, say, marks) => ({ kind: 'show', fen, say, ...marks });
const move = (fen, say, ok, then, reply) => ({ kind: 'move', fen, say, ok: ok.split(' '), then, reply });
const theme = (id, n = 4) => ({ kind: 'theme', theme: id, n });

export const CHAPTERS = [
  { name: 'The pieces', lessons: [
    { id: 'rook', name: 'The rook', steps: [collect('R', 'a1', 'a6 f6', 'Rooks go in straight lines, as far as they like. Pick up both fish.'), collect('R', 'd4', 'd8 h8 h1', 'Three fish this time.'), collect('R', 'c3', 'c7 f7 f2 a2', 'Four fish. Plan the route before you start.')] },
    { id: 'bishop', name: 'The bishop', steps: [collect('B', 'c1', 'g5 d8', 'Bishops slide diagonally and never leave their colour.'), collect('B', 'f1', 'b5 e8 h5', 'Look for the corner where two diagonals meet.'), collect('B', 'a1', 'e5 h2 g1 c5', 'Four of them, all on dark squares.')] },
    { id: 'queen', name: 'The queen', steps: [collect('Q', 'd1', 'd7 h3', 'The queen is a rook and a bishop in one.'), collect('Q', 'a1', 'a8 h1 h7', 'Use whichever line is shorter.'), collect('Q', 'e4', 'b7 g7 c3 e1', 'Four fish, as few moves as you can.')] },
    { id: 'knight', name: 'The knight', steps: [collect('N', 'b1', 'c3', 'Two squares one way, one square to the side. It jumps over anything.'), collect('N', 'g1', 'f3 e5', 'Every jump lands on the other colour.'), collect('N', 'd4', 'e6 f4 h5', 'It takes some getting used to. Try it.')] },
    { id: 'king', name: 'The king', steps: [collect('K', 'e1', 'e2 f3', 'One step in any direction. Slow, but you cannot lose him.'), collect('K', 'c4', 'd5 e5 f4', 'In the endgame he becomes a fighter.')] },
    { id: 'pawn', name: 'The pawn', steps: [
      move('4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', 'Pawns walk straight ahead. From their first square they may take two steps. Push the one in front of your king two squares.', 'e2e4', 'Only from the starting square. After that it is one at a time.'),
      move('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'They move forwards but they capture diagonally. Take the black pawn.', 'e4d5', 'That is the only time a pawn leaves its file.'),
      move('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'Reach the far side and it becomes any piece you like. Go for it.', 'a7a8q', 'A new queen. This is why pawns matter.')] }
  ] },
  { name: 'The rules that decide games', lessons: [
    { id: 'check', name: 'Check, and how to get out', steps: [
      move('4k3/8/8/8/8/8/4q3/4K3 w - - 0 1', 'Check means the king is under attack. First way out: take the attacker.', 'e1e2', 'She was not protected, so the king could take her.'),
      move('4r1k1/8/8/8/8/8/3R1PPP/4K3 w - - 0 1', 'Second way out: put something in between.', 'd2e2', 'The rook blocks the line.'),
      move('6k1/8/8/8/1b6/8/5PPP/4K2R w - - 0 1', 'Third way out: walk away. Pick a square the bishop does not see.', 'e1f1 e1d1 e1e2', 'Safe. Note that you cannot castle while in check.')] },
    { id: 'mate', name: 'Checkmate', steps: [
      move('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'Check with no way out is checkmate, and the game is over. Their own pawns are blocking the exits. Finish it.', 'a1a8', 'No block, no capture, no escape.'),
      move('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'The queen needs the king to guard her here. Give mate right in front of the black king.', 'g1g7', 'If the king had not been on f6, black would just take her.'),
      move('k7/8/1K6/8/8/8/8/7R w - - 0 1', 'Your king covers the escape squares. Where does the rook go?', 'h1h8', 'King and rook is enough to win on its own.')] },
    { id: 'stalemate', name: 'Stalemate, the trap', steps: [
      show('7k/5Q2/8/8/8/8/8/K7 b - - 0 1', 'Black is not in check but has no legal move at all. That is stalemate, and it is a draw. Imagine being a queen up and drawing.'),
      move('7k/8/5K2/8/8/8/8/5Q2 w - - 0 1', 'Same material, one step earlier. Find the move that mates instead of stalemating.', 'f1h1 f1h3', 'Check first, ask questions later. If you are miles ahead, always look for what they can still move.')] },
    { id: 'castle', name: 'Castling', steps: [
      move('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'King two squares towards the rook, rook hops over. Once a game, if neither has moved and nothing attacks the squares in between. Castle now.', 'e1g1', 'King tucked away, rook ready to work.'),
      show('r3k2r/pppq1ppp/2n5/8/8/5b2/PPPP1PPP/R3K2R w KQkq - 0 1', 'The king may not start in check, land in check, or cross a square that is attacked. The bishop on f3 hits d1, so castling long is off. Castling short is still fine.', { glow: ['d1'] })] },
    { id: 'passant', name: 'En passant', steps: [
      move('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 'The black pawn just jumped two squares to sneak past yours. For one move only, you may take it as if it had gone one. Do it.', 'e5d6', 'Strange but real. It only works straight away.')] },
    { id: 'values', name: 'What things are worth', steps: [
      show('4k3/8/8/8/8/8/8/QRBNPK2 w - - 0 1', 'Rough prices: queen 9, rook 5, bishop 3, knight 3, pawn 1. The king has no price.'),
      move('3rk3/8/8/8/6B1/8/8/3RK3 w - - 0 1', 'Before you trade, count. What is free here?', 'd1d8', 'A whole rook. After the king takes back you have swapped rook for rook, and you still have the extra bishop.', 'e8d8'),
      move('4k3/5p2/4p3/3n4/8/8/8/3RK1B1 w - - 0 1', 'The knight is protected by a pawn. Taking it with the rook loses 5 to win 3. Leave it alone and make a sensible move with the bishop.', 'g1c5 g1a7 g1f2 g1h2', 'Patience. Protected things are not free.')] }
  ] },
  { name: 'Tricks', lessons: [
    { id: 'hanging', name: 'Free food', steps: [show('r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', 'The habit that wins the most games below 1400: every move, ask what is undefended. Yours and theirs.'), theme('hangingPiece')] },
    { id: 'fork', name: 'Forks', steps: [move('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'One piece, two targets. Find the knight jump that hits the king and the rook.', 'b5c7', 'The king has to move, and the rook is yours.', 'e8d7'), theme('fork')] },
    { id: 'pin', name: 'Pins', steps: [move('4k3/8/2n5/8/8/8/8/3BK3 w - - 0 1', 'Freeze the knight: line your bishop up with it and the king behind.', 'd1a4', 'The knight cannot move, because that would expose the king.'), theme('pin')] },
    { id: 'skewer', name: 'Skewers', steps: [move('3q4/8/8/3k4/8/8/8/K6R w - - 0 1', 'A pin backwards: the big piece is in front. Check the king so that it has to step off the line.', 'h1d1', 'The king steps aside and the queen falls.'), theme('skewer')] },
    { id: 'discover', name: 'Discovered attacks', steps: [show('4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1', 'The knight is standing in front of its own rook. Wherever it goes, black is in check, so it can go anywhere it likes for free.'), theme('discoveredAttack')] },
    { id: 'defender', name: 'Removing the guard', steps: [show('6k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'If something is defended once, get rid of the defender. Take it, chase it, or lure it away.'), theme('capturingDefender', 3), theme('deflection', 2)] },
    { id: 'sacrifice', name: 'Giving things up', steps: [show('6k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'A sacrifice is just a loan. Work out exactly how you get paid back before you sign.'), theme('sacrifice')] }
  ] },
  { name: 'Ways to finish', lessons: [
    { id: 'ladder', name: 'The ladder', steps: [
      move('4k3/8/8/8/8/8/R7/1R2K3 w - - 0 1', 'Two rooks push a king to the edge like climbing a ladder. Cut off the row in front of him.', 'a2a7', 'He cannot step forward any more.', 'e8d8'),
      move('3k4/R7/8/8/8/8/8/1R2K3 w - - 0 1', 'Now the other rook.', 'b1b8', 'Mate. This works every time.')] },
    { id: 'backrank', name: 'Back-rank mate', steps: [show('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'A castled king behind three pawns has no window. Push one pawn a square when you get a quiet moment and it never happens to you.'), theme('backRankMate')] },
    { id: 'smothered', name: 'Smothered mate', steps: [move('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', 'The king is boxed in by his own side. Only a knight can reach him.', 'g5f7', 'The best-looking mate in chess.'), theme('smotheredMate', 3)] },
    { id: 'two', name: 'Mate in two', steps: [show('6k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'Look at checks first. For each one, list every legal answer. There are usually only one or two.'), theme('mateIn2', 5)] }
  ] },
  { name: 'Plans', lessons: [
    { id: 'opening', name: 'The first ten moves', steps: [
      move('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Three jobs: take the middle, get your pieces out, hide the king. Start with the middle.', 'e2e4 d2d4', 'Two pieces just got a way out, too.', 'e7e5'),
      move('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Bring out a knight, and attack something while you are at it.', 'g1f3', 'Developing with a threat. Black has to answer.', 'b8c6'),
      move('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'Now a bishop, somewhere it does something.', 'f1b5 f1c4', 'One more move and you can castle.')] },
    { id: 'passed', name: 'Passed pawns', steps: [
      show('8/5k2/8/3P4/8/8/5K2/8 w - - 0 1', 'No black pawn can ever stop this one, so a piece has to babysit it. Passed pawns tie the enemy down.', { glow: ['d5'] }),
      move('8/5ppp/8/PPP5/8/8/5PPP/k5K1 w - - 0 1', 'The black king is far behind. Which pawns are winning?', 'a5a6 c5c6 b5b6', 'Just run.')] },
    { id: 'files', name: 'Rooks and open roads', steps: [
      move('r5k1/pp3ppp/2p5/8/8/2P5/PP3PPP/5RK1 w - - 0 1', 'Rooks are useless behind their own pawns. Put yours where there are none.', 'f1d1 f1e1', 'Next stop is the seventh row, where the pawns are.')] },
    { id: 'trade', name: 'When to trade', steps: [
      show('3qr1k1/5ppp/8/8/8/8/3Q1PPP/3RR1K1 w - - 0 1', 'Ahead in pieces? Trade pieces, keep pawns. Behind? Trade pawns, keep pieces. That one rule is worth a hundred points.'),
      move('3qr1k1/5ppp/8/8/8/8/3Q1PPP/3RR1K1 w - - 0 1', 'White is a rook up. Simplify.', 'd2d8', 'Queens off, and mate on the back row is next.')] }
  ] },
  { name: 'Endgames', lessons: [
    { id: 'square', name: 'The square', steps: [
      show('8/8/8/8/P6k/8/8/K7 w - - 0 1', 'Can the king catch the pawn? Draw a square from the pawn to the far side. If the king can step into it, he catches it. Here the corners are a4, a8, e8 and e4.', { glow: ['a4', 'a8', 'e8', 'e4'] }),
      move('8/8/8/8/P6k/8/8/K7 w - - 0 1', 'He is on h4, well outside. Your move.', 'a4a5', 'He will be a step short.')] },
    { id: 'opposition', name: 'The opposition', steps: [
      show('4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', 'Kings facing each other with one square between: whoever has to move loses ground. Black has to give way here, and the pawn goes through.'),
      move('4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', 'Get your king in front of the pawn and take the opposition.', 'e5e6', 'Now black has to step aside.', 'e8d8'),
      move('3k4/8/4K3/8/4P3/8/8/8 w - - 0 1', 'He went left. Walk around him.', 'e6f7', 'The king escorts the pawn all the way home.')] },
    { id: 'lucena', name: 'Building a bridge', steps: [
      show('1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', 'The most important win in rook endgames. Your king is stuck in front of his pawn, and as soon as he steps out the checks start. The answer is a bridge.'),
      move('1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', 'First push the black king one file further away.', 'c1d1', 'Now the king can come out.', 'd8e7'),
      move('1K6/1P2k3/8/8/8/8/r7/3R4 w - - 0 1', 'Lift the rook to the fourth row. It will block the checks later.', 'd1d4', 'That is the bridge. Try the drill to play the rest.')] }
  ] }
];
export const LESSONS = CHAPTERS.flatMap(c => c.lessons);

// Played out against Stockfish. hold: draw it for that many moves.
export const DRILLS = [
  ['ladder', 'Two rooks', '4k3/8/8/8/8/8/8/RR2K3 w - - 0 1', 'Push him to the edge and mate.'],
  ['queen', 'Queen against king', '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', 'Box him in, bring your king, and mind the stalemate.'],
  ['rook', 'Rook against king', '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'The one everybody has to know.'],
  ['bishops', 'Two bishops', '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', 'Side by side, they build a wall.'],
  ['pawn', 'King and pawn', '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', 'Use the opposition to promote.'],
  ['hold', 'Hold the draw', '8/8/8/3k4/3P4/3K4/8/8 b - - 0 1', 'You are a pawn down. Do not let it through.', 30],
  ['bridge', 'The bridge', '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', 'You learned it. Now do it.'],
  ['philidor', 'The third row', '4k3/8/r7/3KP3/8/8/8/7R b - - 0 1', 'Keep the rook on its row until the pawn moves, then check from behind.', 30],
  ['qpawn', 'Queen against pawn', '8/8/8/8/8/1Q6/3pk3/6K1 w - - 0 1', 'One step from promoting. Stop it, then bring your king.'],
  ['passers', 'Two connected runners', '8/8/3PP3/8/8/6K1/r7/7k w - - 0 1', 'Two pawns this far up beat a rook. Push the right one first.'],
  ['rookpawn', 'Rook against pawn', '8/8/8/8/5K2/2pk4/8/7R w - - 0 1', 'Get your king back in time, or at least stop the pawn.', 12],
  ['knight', 'Bishop and knight', '8/8/8/4k3/8/8/8/2B1K1N1 w - - 0 1', 'The hardest basic mate. The corner has to match the bishop.']
].map(([id, name, fen, about, hold]) => ({ id, name, fen, about, hold }));

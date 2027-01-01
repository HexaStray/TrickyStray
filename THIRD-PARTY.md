# Other people's work

These parts are not covered by the TrickyStray licence. Each one has its own.

| What | Where | Licence |
|---|---|---|
| [Stockfish](https://stockfishchess.org) 19, through [stockfish.js](https://github.com/nmrugg/stockfish.js) | `site/engines/stockfish-19-*` | GPL-3.0 |
| Stockfish 10 with variants, through [stockfish.js](https://github.com/niklasf/stockfish.js) | `site/engines/stockfish-10.*` | GPL-3.0 |
| [Ethereal](https://github.com/AndyGrant/Ethereal), by Andrew Grant and others | `site/engines/ethereal.wasm` | GPL-3.0 |
| [Weiss](https://github.com/TerjeKir/weiss), by Terje Kirstihagen | `site/engines/weiss.wasm` | GPL-3.0 |
| [tomitankChess](https://github.com/tomitank/tomitankChess) 7.0, by Tamas Kuzmics | `site/engines/tomitankchess.js` | GPL-3.0 |
| [Lozza](https://github.com/op12no2/lozza) 12, by Colin Jenkins | `site/engines/lozza.js` | Free to use, in `licences/lozza.txt` |
| [4ku](https://github.com/kz04px/4ku), by kz04px | `site/engines/4ku.wasm` | MIT, in `licences/4ku.txt` |
| [GarboChess JS](https://github.com/glinscott/Garbochess-JS), by Gary Linscott | `site/engines/garbochess.js` | BSD, in `licences/garbochess.txt` |
| [Betafish](https://github.com/Strryke/betafish), by Gavin Ong | `site/engines/betafish.js` | MIT, in `licences/betafish.txt` |
| [js-chess-engine](https://github.com/josefjadrny/js-chess-engine), by Josef Jadrny | `site/engines/js-chess-engine.js` | MIT, in `licences/js-chess-engine.txt` |
| [Shallow Pink](https://github.com/Chessticulate/shallow-pink), by Brian and Kyle Glaws | `site/engines/shallowpink.js` | ISC, below |
| [P4wn](https://github.com/douglasbagnall/p4wn), by Douglas Bagnall and others | `site/engines/p4wn.js` | Public domain |
| [supabase-js](https://github.com/supabase/supabase-js) | `site/app/vendor` | MIT, in the same folder |
| Puzzles and opening names from [Lichess](https://database.lichess.org) | `site/app/data` | CC0 |
| Bricolage Grotesque and Figtree | `site/assets/fonts` | SIL Open Font License, in the same folder |
| The Classic piece shapes, by Colin M.L. Burnett | `site/app/lib/pieces.js` | BSD, below |

The licence files are in `site/engines/licences`. Stockfish 19, Stockfish 10, Ethereal, Weiss and tomitankChess all use the one called `GPL-3.0.txt`.

Ethereal, Weiss and 4ku were built for the browser with `tools/engines/build.sh`, which names the exact version of each and holds every change made to them. The name of the wasm file inside `stockfish-10.js` was changed. Shallow Pink was packed into one file. The rest are as their authors made them.

HorizonXYZ, in `site/engines/horizonxyz.wasm`, is ours and has its own licence, in `licences/horizonxyz.txt`.

## Shallow Pink

Copyright (c) Brian and Kyle Glaws

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Classic pieces

Copyright (c) Colin M.L. Burnett. All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

- Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
- Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
- Neither the name of the author nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

<p align="center"><img src="site/assets/icon.svg" width="96" alt=""></p>
<h1 align="center">TrickyStray</h1>
<p align="center">A chess site run by cats.<br><a href="https://trickystray.whiskersvrreal.workers.dev"><b>Play it here</b></a></p>

![The Play page](docs/images/home.png)

Play a cat, a friend or a stranger. Solve puzzles until a cat is proud of you. Then find out which of your moves was the catastrophe. It's free, has no ads, and you don't need an account to start.

## Things to do

**Play.** Eleven cats, from Pip (250, moves whatever wiggles) to The Baron (2300, terrible manners), plus 13 chess engines if you want to lose. Eight of them, our own [HorizonXYZ](https://github.com/HexaStray/HorizonXYZ) included, come with a slider, so you can pick how badly. Real people online, with ratings, rematches, and as many premoves as you can queue. Eight variants, including Fog of War and Horde.

**Get reviewed.** Every move gets one of 16 ranks, from Brilliant down to Catastrophe, and your coach explains what went wrong.

![A review of the Opera Game, where the queen sacrifice is brilliant](docs/images/review.png)

**Climb.** Puzzles come in ten ranks, from Wood to Obsidian. There's also a daily, rush, survival and a pile of second chances for the ones you missed.

![Puzzle ranks](docs/images/puzzles.png)

**Learn.** Thirty lessons, twelve endgames to play out, 3,865 named openings, and a trainer that brings your lines back just before you forget them.

**Make it yours.** Sixteen themes, 24 boards and eight piece styles, one of which is cats. None of them right? Build your own in the Workshop and send a friend the code.

![Making a piece set in the Workshop](docs/images/workshop.png)

**Stick around.** Friends, clubs, a weekly arena, news, badges, 65 achievements (a few of them secret), and trust ranks that unlock more the longer you behave.

<img src="docs/images/phone.png" alt="A game on a phone" width="260" align="right">

It also works on a phone, installs like an app, and keeps going without internet. Only online games need a connection.

## Keeping it fair

StrayCheck looks over rated online games and files a report when something is off: moves that match the engine too well, the same thinking time on every move, leaving the tab in the middle of a turn. It never bans anyone. A person reads the report and decides.

There is no free typing between players in a game, only set phrases. You have to be 13 or older to make an account.

## How it's made

Plain JavaScript. No framework, no build step, nothing to install. Accounts, online games and everything with a rule attached run on [Supabase](https://supabase.com).

| Folder | What's in it |
|---|---|
| `site` | the website, and the only folder that gets published |
| `site/app/core` | the rules of chess and the rating maths, shared with the server |
| `site/app/lib` | board, engine, review, accounts and everything else pages share |
| `site/app/pages` | one file for each page |
| `site/app/data` | lessons, coaches, bots, openings, puzzles |
| `tools` | `list-files.mjs` updates the offline file list, `check-lessons.mjs` asks Stockfish whether the lessons are right, `engines` builds the C engines for the browser |

<br clear="right">

## Having a look around

Serve the `site` folder and open it. Everything but accounts and online play works straight away.

    cd site
    python3 -m http.server

The server side, with accounts, online games and StrayCheck's rules, isn't in here. Telling cheaters how they get caught seemed unwise.

Changed or added a file? Run `node tools/list-files.mjs`, so people who are offline get it too.

## Using the code

Read it and learn from it as much as you like. If you want to use some of it in a project of your own, ask first by opening an issue. The details are in [LICENSE](LICENSE).

## Thanks

To Lichess for the puzzles and opening names, the Stockfish team and stockfish.js, the authors of Ethereal, Weiss, Lozza, tomitankChess, 4ku, GarboChess, Betafish, Shallow Pink, js-chess-engine and P4wn, Colin M.L. Burnett for the Classic pieces, supabase-js, and the people behind Bricolage Grotesque and Figtree. Who made what, and under which licence, is in [THIRD-PARTY.md](THIRD-PARTY.md).

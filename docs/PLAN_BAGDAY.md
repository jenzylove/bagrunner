# Bagday plan

Goal: raise Usefulness from 5 to 8 without spoiling the game. BAGRUNNER becomes a daily wallet companion: your bag's real yesterday is the run, a plain digest says what moved it, a Today card takes your call, and tomorrow grades it.

Deadline: Dec 15 2026 23:59 UTC. Phases run in order. A phase is done only when its check passes on the live site.

Rules that hold through every phase:
- Every fact line is real data with a time and a source. If we cannot prove it, we do not show it.
- Nothing auto trades and we never hold money. The Jupiter link is a small link, never a lane outcome (keeps us in Consumer, not Trading).
- The approved look stays. New screens use the same type, colours and glass cards.
- Commit and push after every change. Deploy only with deploy.sh.

---

## Phase 1. Ground the data (spike)

Prove, against the real APIs, every number Bagday will show.

- Read a real wallet's holdings with CoinGecko wallet balances (`/onchain/wallets/{address}/balances?networks=solana`): each holding comes back priced, with its 24h change and pool depth. Confirmed working Dec 10 on a real wallet (25 holdings, $570). The Solana RPC is only for sending and confirming memo transactions.
- Find each held token's main pool for minute history.
- Rebuild yesterday's starting bag: today's holdings minus yesterday's trades (CoinGecko wallet trades).
- Check minute price history exists for each held token over the last 24 hours.
- List which moment types are provable today (price swings, your own trades) and which need our recorder (large sells, liquidity pulls).

Check: `docs/spikes/bagday-data.md` with real outputs for 3 wallets (one busy trader, one small holder, one fresh wallet). Any number we cannot back is cut from the design here.

## Phase 2. Recorder live (starts the clock)

CoinGecko returns only the last 300 trades of a pool and no liquidity history, so we record our own.

- `/api/cron/record`: every 5 minutes, for each watched token (held, practice, daily wallet), save pool liquidity, price and new large trades to the store.
- A scheduled GitHub Action calls it every 5 minutes with the cron secret (our host runs its own jobs only once a day).
- Watched list grows when a wallet connects or a practice bag is made.

Check: snapshots arriving every 5 to 10 minutes for 1 hour, gaps visible and reported honestly.

## Phase 3. Bag engine (pure, tested)

- Bag day builder: the starting bag, the value path of the whole bag minute by minute, the moments that moved it most (own trades, biggest swings, recorded large sells and liquidity pulls only where snapshots exist).
- The right lane at each moment, judged on what the bag could do (the rule shipped Dec 10).
- Digest: three plain lines, each with time and source, ranked by dollars moved.
- Game you against real you, in dollars.

Check: unit tests for value path, no future data in any moment, digest totals add up to the bag change, and the server replays a Bagday run to the same bag.

## Phase 4. Practice bag (fresh wallets and no wallet)

- "Start your first bag": pick from tokens trending now (CoinGecko), put in $100 of pretend money. Nothing is bought.
- Stored per wallet (or per device before connecting).
- From the next morning it runs through the same engine as a real bag.
- Buying for real later moves you onto your real bag with nothing new to learn.

Check: a fresh wallet makes a practice bag, and the next day's run, digest and Today card exist for it.

## Phase 5. Screens

- Front door: today's daily wallet run stays one tap away. Two new doors under it: "Try it with a real wallet's yesterday" (the demo wallet, no connect) and "Connect your wallet".
- Connected: your yesterday run (or "Start your first bag" if the wallet is fresh).
- Finish: the digest and game you against real you.
- Today card: each token you hold, one fact line about right now, three lanes.
- Record: your real calls against holding, day by day.

Check: every screen played in Chromium on phone (412x880) and desktop (1440x900), screenshots reviewed for the look, no clipped text, no raw errors.

## Phase 6. Calls and grading

- HOLD, SELL or BUY MORE on the Today card is logged as a free Solana memo (the server pays the fee).
- Small "do it in your wallet" link opens Jupiter.
- A daily job grades yesterday's calls against simply holding: RIGHT CALL or WRONG CALL, same rules as the game.
- Record: "your real calls beat holding X of Y times".

Check: a real memo call on mainnet, graded by the next run of the job, shown in the record.

## Phase 7. Share

- "Beat my real Tuesday": an opt in link and a Blink that lets anyone play your actual day.
- Share card image with your bag change and your call record.

Check: the link opens your day for a logged out visitor; the Blink resolves in a Blink client.

## Phase 8. The judge's minute

- Demo wallet: a real busy wallet, followed by the recorder from Phase 2, with its run, digest, Today card and graded calls filled in by real days. The calls on it are the owner's real calls, labelled as such.
- Front screen number: real traders' moves were right 24 of 61 times; only 4 of 12 beat simply holding (recomputed live from the curated days, misses published).

Check: a logged out visitor reaches a full Bagday story in under 30 seconds without connecting anything.

## Phase 9. Prove it

- Full test suite and lint clean.
- Scripted Chromium runs of every path: daily run, demo wallet, fresh wallet practice bag, holder wallet, call, grading, share.
- Release readiness audit, fix every real finding.
- One fresh outside judge on the new commit (Usefulness must reach 8, nothing else may drop).
- README, proof page and claims table synced to what is live.

Check: judge report saved, every finding closed or listed in Scope and limits.

## Phase 10. Submit (the old step 7)

- Wipe test scores and stats.
- Repo public, history scanned for secrets again.
- Demo video in the owner's voice, under 3 minutes.
- Submit on Superteam Earn, Consumer track.
- X post tagging the sponsors.

---

## Who does what

Claude: every phase above, plus checking each one live before ticking it.

Owner:
- Phase 2: approve setting the cron secret as a GitHub Action secret.
- Phase 5 and 6: one real test on your phone with Phantom (connect, call, sign).
- Phase 8: make a real call on the demo wallet each day from Phase 6 on.
- Phase 10: record the video in your voice, submit, post.

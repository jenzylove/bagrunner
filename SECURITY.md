# Security

BAGRUNNER never holds money, never asks for a private key and never moves funds. The only transaction a player signs is an optional memo that puts their score on Solana.

## What protects what

| Part | How it is protected |
|---|---|
| API keys and secrets | The CoinGecko key, the Blob token, the cron secret, the demo key and the fee payer key live only in the host's environment settings. `.env*` files and keypairs are ignored by git, and the full history was scanned for keys before the repo went public. |
| Scores | The browser sends only its lane and jump timeline. The server replays that timeline on the same pack with the same rules (`app/src/game/run.ts`) and stores the bag it computes, not the number the browser claims. A claim that does not match is rejected. |
| Hints | Each hint is built only from CoinGecko data stamped before its moment, so a run cannot see the future. `/proof` lists every cutoff. |
| Rate limits | Score submits and wallet builds are limited per IP (`app/src/data/limits.ts`). |
| Profiles | A profile key is a random device id made in the browser. The score route accepts only a device id there, so nobody can write runs into a wallet's profile by naming it. |
| Fee payer | The server pays the fee only for memo transactions it builds itself, and holds a small balance (about 0.02 SOL). |

## Known limits

- A wallet address sent with a score is not proven to belong to the sender until that score is signed on Solana. Only signed scores rank first on the board.
- Profiles and the weekly tally are written with a read then write, so two runs finishing in the same instant can drop one record. Fine at hackathon scale.

## Reporting a problem

Open a GitHub issue without exploit details, or message [@dollar782](https://x.com/dollar782) on X, and I will reply with a private channel.

# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/advier842963/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/advier842963/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar ranks the DeFi protocols that record no token yet by the implied value of the token they might one day issue — derived from a sealed DefiLlama snapshot (TVL, seven-day growth, track record, chain breadth), with a farm plan for every protocol and a static dashboard to browse the board.

## How it ranks (model radar-3)

Implied value = TVL × multiple × growth × seasoning × breadth. The multiple is the median market-cap-to-TVL ratio of live-token protocols in the same category, shrunk toward the global median ((n × category median + 4 × global median) / (n + 4)), so a thin category cannot set the multiple from one wild sample. Each row also carries a plausible range from its category's 25th–75th percentile multiples, and a "why this rank" breakdown against the board's medians. The dashboard adds a side-by-side compare view and a costed farm plan per protocol. Nothing names a protocol: the same function scores every row.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t5yp0nq7&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

---

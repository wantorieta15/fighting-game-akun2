# Duel Dapur Panas

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/wantorieta15/fighting-game-akun2/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/wantorieta15/fighting-game-akun2/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Dua koki. Satu warung. Wajan terakhir yang berbicara. **Duel Dapur Panas** adalah game fighting 2 pemain di keyboard yang sama: **Bimo, Raja Wajan** melawan **Sari, Ratu Sambal** di sebuah warung pasar malam. Sodok spatula, ayun wajan, dan jurus spesial Cabe Rawit Terbang — best-of-3 ronde, 60 detik per ronde, health bar, meter jurus, blok, lompat, dan KO.

## Run it

```sh
node serve.ts
# buka http://localhost:8080
```

Tidak perlu build, tidak perlu install apa pun: game ini file statis murni (HTML + canvas + ES modules, tanpa library, tanpa request jaringan). Node 22 untuk `main.ts` dan `serve.ts`.

## Cara main

| | Pemain 1 (Bimo) | Pemain 2 (Sari) |
|---|---|---|
| Gerak | A / D | ← / → |
| Lompat | W | ↑ |
| Blok | S | ↓ |
| Sodok Spatula | F | , |
| Ayun Wajan | G | . |
| Jurus Spesial | H | / |

Mode: `1` = 2 pemain, `2` = lawan CPU, `3` = demo CPU vs CPU. `Enter` mulai, `R` tanding ulang, `M` kembali ke menu, `P` jeda. Jurus spesial butuh meter penuh 50 — meter terisi saat memukul dan saat terkena pukulan. Setiap pukulan yang masuk memberi hitstop (pertarungan membeku sepersekian detik supaya pukulan terasa "nempel") dan membangun kombo — kombo x2 ke atas tampil di bawah health bar, dan putus kalau 1,25 detik tidak ada pukulan masuk.

## Determinisme

Simulasi memakai fixed timestep 1/60 detik dan RNG ber-seed tetap (`game/src/rng.js`): tidak ada `Math.random()` atau `Date.now()` di jalur simulasi. Seed + input yang sama selalu menghasilkan pertarungan yang sama (diuji: 3 seed, ribuan tick, hash state identik tiap tick). Hitstop dan kombo adalah counter di dalam sim, bukan jam dinding. Mode screenshot (`?shot=start|play|end&seed=N`) memajukan simulasi sejumlah tick tetap sebelum frame pertama, lalu membekukan frame itu — jadi setiap tangkapan layar dari URL yang sama identik piksel demi piksel.

## Struktur

- `game/index.html` + `game/src/` — game lengkap (simulasi, AI CPU, renderer canvas, efek suara synth)
- `screenshots/` — 4 tangkapan layar asli dari kode game ini
- `main.ts` — program entri: menyalin `game/` + `screenshots/` ke output dan menulis `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — library make.fun, disalin dari kit tanpa perubahan
- `serve.ts` — server statis kecil untuk main lokal

---

<sub>Entered on [make.fun](https://make.fun/?ref=wantorieta15&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>

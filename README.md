# SOLVER — sUSD (Robinhood Chain)

USD Solv adalah token dolar di **Robinhood Chain mainnet** (chain ID `4663`, gas ETH).
Pengguna menyetor **USDG** dan mendapat **sUSD 1:1**, lalu bisa menukarnya kembali ke USDG kapan saja.

- Kontrak: [`contracts/USDSolv.sol`](contracts/USDSolv.sol)
- Web: React + Vite + Tailwind (`src/`)
- USDG resmi di Robinhood Chain: `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` (6 desimal)
  (sumber: https://docs.robinhood.com/chain/contracts)

## Cara kerja kontrak

| Fungsi | Siapa | Efek |
| --- | --- | --- |
| `deposit(amount)` | siapa saja | tarik USDG (perlu `approve` dulu), cetak sUSD dengan jumlah sama |
| `redeem(amount)` | siapa saja | bakar sUSD, kirim USDG dengan jumlah sama. **Tidak bisa di-pause** |
| `transfer` / `approve` / `transferFrom` | siapa saja | ERC-20 standar |
| `setDepositsPaused(bool)` | owner | hentikan/buka **setoran baru** saja |
| `sweep(token, to)` | owner | ambil token salah kirim; untuk USDG **hanya kelebihan di atas totalSupply** |
| `transferOwnership` / `acceptOwnership` / `renounceOwnership` | owner | pindah/lepas kepemilikan (2 langkah) |

Owner **tidak bisa** mencetak sUSD dan **tidak bisa** mengambil USDG milik pengguna.
Kontrak ini tidak memberi yield. Belum diaudit — audit independen sangat disarankan sebelum menampung dana besar.

## 1. Deploy kontrak (lewat Remix, dari wallet kamu)

1. Siapkan wallet (MetaMask/Rabby) di jaringan **Robinhood Chain**:
   - RPC `https://rpc.mainnet.chain.robinhood.com`, chain ID `4663`, simbol `ETH`, explorer `https://robinhoodchain.blockscout.com`
   - Isi sedikit **ETH** untuk gas (bridge dari Ethereum, lihat https://docs.robinhood.com/chain/bridging/).
2. Buka https://remix.ethereum.org, buat file `USDSolv.sol`, tempel isi `contracts/USDSolv.sol`.
3. Tab **Solidity Compiler**: versi `0.8.24`, centang **Optimization** (200 runs), klik **Compile**.
4. Tab **Deploy & Run**: Environment = **Injected Provider**. Pastikan wallet di chain 4663.
5. Di kolom constructor `usdc` isi `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` (USDG), klik **Deploy**, konfirmasi di wallet.
6. Salin alamat kontrak yang muncul di "Deployed Contracts".
7. (Disarankan) Verifikasi kode di explorer Robinhood Chain (Blockscout): buka alamat kontrak → **Verify & Publish** →
   Solidity single file, compiler `v0.8.24`, optimization 200, constructor argument = alamat USDG di atas.
8. Uji dengan nominal kecil dulu (mis. setor 1 USDG, lalu redeem).

> Kalau deploy gagal karena opcode, di Remix ubah **EVM version** ke `shanghai` lalu compile & deploy ulang.

Disarankan setelah deploy: pindahkan owner ke multisig **Safe** di Robinhood Chain (`transferOwnership` lalu `acceptOwnership` dari Safe).

## 2. Sambungkan web ke kontrak

Di Vercel → Project → **Settings → Environment Variables**:

| Nama | Nilai |
| --- | --- |
| `VITE_USD_SOLV_CONTRACT` | alamat kontrak hasil deploy |
| `VITE_SOLV_STAKING_CONTRACT` | alamat kontrak staking (opsional) |
| `VITE_WALLETCONNECT_PROJECT_ID` | opsional, Project ID gratis dari cloud.reown.com untuk tombol WalletConnect |
| `VITE_SOLV_DEPLOY_BLOCK` / `VITE_STAKING_DEPLOY_BLOCK` | opsional, nomor blok deploy kontrak (mempercepat riwayat) |
| `VITE_WALLETCONNECT_PROJECT_ID` | opsional, Project ID gratis dari cloud.reown.com untuk tombol WalletConnect |
| `VITE_SOLV_DEPLOY_BLOCK` / `VITE_STAKING_DEPLOY_BLOCK` | opsional, nomor blok deploy kontrak (mempercepat riwayat) |
| `VITE_ELYSIUM_RPC_URL` | opsional, RPC privat (mis. Alchemy). Default: RPC publik Robinhood Chain |

Lalu **Redeploy**. Sebelum variabel ini diisi, web menampilkan "Deposits open soon" dan tombol setor nonaktif.

## 3. Staking sUSD (APR tetap)

Kontrak: [`contracts/SolvStaking.sol`](contracts/SolvStaking.sol)

| Masa kunci | APR tetap (dibayar USDG) |
| --- | --- |
| 30 hari | 5,6% |
| 90 hari | 12,6% |
| 180 hari | 19,3% |
| 360 hari | 26,2% |

- Hadiah satu stake = jumlah × APR × masa kunci / 365 hari, **dipatok saat stake**, dan mengalir tiap detik sampai unlock.
- Setiap stake **dibiayai penuh di muka**: stake hanya diterima kalau pool hadiah USDG masih cukup untuk membayar
  seluruh hadiahnya. Jadi semua APR yang dijanjikan selalu ada USDG-nya di kontrak.
- Hadiah bisa **diklaim kapan saja**. sUSD bisa **ditarik setelah unlock**; sisa hadiah ikut dibayar saat itu.
- Owner: mengisi pool (`fundRewards`), menghentikan **stake baru** (`setStakingPaused`), menarik USDG yang
  **belum dicadangkan** (`withdrawUnreserved`). Owner **tidak bisa** menyentuh sUSD yang di-stake atau USDG yang sudah
  dicadangkan untuk staker. Klaim dan withdraw tidak bisa di-pause.
- Kebutuhan pool, contoh 100 USDG cukup untuk ±21.700 sUSD (30 hari), ±3.200 sUSD (90 hari), ±1.050 sUSD (180 hari), atau ±387 sUSD (360 hari).

Langkah (di `https://<domain>/deploy.html`, ditandatangani wallet owner):
1. Connect → Compile.
2. Isi alamat sUSD yang sudah di-deploy → **Deploy staking**.
3. **Fund USDG reward pool**: isi jumlah USDG → approve → fund. Isi ulang kapan saja kalau pool menipis.
4. Vercel: `VITE_SOLV_STAKING_CONTRACT` = alamat staking → Redeploy.

## Tes kontrak

Tes Foundry ada di `test/` (vault, staking, fuzz untuk solvensi). GitHub Actions menjalankannya otomatis setiap kali
`contracts/` atau `test/` berubah (tab **Actions** di GitHub). Lokal:

```bash
git clone --depth 1 https://github.com/foundry-rs/forge-std lib/forge-std
forge test -vvv
```

## Halaman

| URL | Isi |
| --- | --- |
| `/` | Landing page |
| `/app` | Deposit / Redeem / Send, panduan masuk Robinhood Chain, tombol Add sUSD to wallet |
| `/stake` | Stake sUSD (APR tetap), tab SLVR (coming soon) |
| `/stats` | Statistik on-chain: USDG terkunci, supply, rasio jaminan, stake, pool hadiah |
| `/owner` | Dashboard owner: pause setoran / stake baru, isi pool, tarik USDG yang belum dicadangkan |
| `/how-it-works`, `/commerce` | Penjelasan produk dan integrasi |
| `/deploy.html` | Compile & deploy kontrak dari wallet owner |

## Jalankan lokal

```bash
npm install
cp .env.example .env.local   # isi VITE_USD_SOLV_CONTRACT
npm run dev
```

Build produksi: `npm run build` → folder `dist`.

---
'@xchainjs/xchain-utxo-providers': minor
'@xchainjs/xchain-zcash': minor
---

Add `ZecblockProvider`, a keyless Zcash data provider for mainnet and testnet, and use it in the default Zcash client after nownodes and the optional Blockbook fallback. It reports confirmed data only, does not supply the consensus branch ID, and cannot broadcast from web pages.
